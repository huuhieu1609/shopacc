import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { formatUser, getClientIp, requireAuth } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { safeDecrypt } from '@/lib/crypto';
import { formatCodeTimestamp, jsonError, jsonOk, parseJsonBody, toInt, toNumber } from '@/lib/helpers';
import { checkRateLimit, rateLimitError } from '@/lib/rateLimit';

function shuffleIdsCrypto(ids: number[]): number[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export async function handleMuaNgay(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const ip = getClientIp(req);
  const rlUser = checkRateLimit(`buy-u:${auth.user.id_nguoi_dung}`, 10, 60_000);
  if (!rlUser.allowed) return rateLimitError(rlUser.retryAfterSec);
  const rlIp = checkRateLimit(`buy-ip:${ip}`, 20, 60_000);
  if (!rlIp.allowed) return rateLimitError(rlIp.retryAfterSec);

  const body = await parseJsonBody(req);
  const idSanPham = toInt(body.id_san_pham);
  const qty = toInt(body.so_luong);

  if (!idSanPham) return jsonError('Vui lòng chọn sản phẩm hợp lệ', 422);
  if (!qty || qty < 1 || qty > 50) return jsonError('Số lượng mua phải từ 1 đến 50', 422);

  const sanPham = await prisma.sanPham.findUnique({
    where: { id_san_pham: idSanPham },
  });

  if (!sanPham || sanPham.trang_thai !== 'dang_ban') {
    return jsonError('Sản phẩm hiện không khả dụng', 422);
  }

  const giaBan = toNumber(sanPham.gia_ban);
  if (!Number.isFinite(giaBan) || giaBan <= 0) {
    return jsonError('Giá sản phẩm không hợp lệ', 422);
  }
  const tongTien = giaBan * qty;

  try {
    const result = await prisma.$transaction(async (tx) => {
      let vi = await tx.viTien.findUnique({
        where: { id_nguoi_dung: auth.user.id_nguoi_dung },
      });

      if (!vi) {
        vi = await tx.viTien.create({
          data: {
            id_nguoi_dung: auth.user.id_nguoi_dung,
            so_du: 0,
            trang_thai: 'hoat_dong',
          },
        });
      }

      if (vi.trang_thai !== 'hoat_dong') {
        throw new Error('Ví tiền của bạn đang tạm khóa.');
      }

      // Atomically debit balance first inside DB row lock to block concurrent double-spend race conditions
      const debited = await tx.viTien.updateMany({
        where: {
          id_vi_tien: vi.id_vi_tien,
          trang_thai: 'hoat_dong',
          so_du: { gte: tongTien },
        },
        data: {
          so_du: { decrement: tongTien },
        },
      });
      if (debited.count !== 1) {
        throw new Error('Số dư ví không đủ để thanh toán. Vui lòng nạp thêm tiền!');
      }

      const updatedVi = await tx.viTien.findUniqueOrThrow({
        where: { id_vi_tien: vi.id_vi_tien },
      });
      const soDuSau = toNumber(updatedVi.so_du);
      const soDuTruoc = soDuSau + tongTien;

      const candidateRows = await tx.taiKhoanGame.findMany({
        where: {
          id_san_pham: sanPham.id_san_pham,
          trang_thai: 'trong_kho',
        },
        select: {
          id_tai_khoan_game: true,
          ten_dang_nhap_ma_hoa: true,
          mat_khau_ma_hoa: true,
          ghi_chu: true,
        },
      });
      const candidateMap = new Map(candidateRows.map((r) => [r.id_tai_khoan_game, r]));

      if (candidateRows.length < qty) {
        throw new Error(`Số lượng tài khoản trong kho hiện chỉ còn ${candidateRows.length} acc.`);
      }

      // Trộn ngẫu nhiên danh sách acc trong kho bằng CSPRNG (crypto.randomInt)
      // để khách mua nhận acc hoàn toàn ngẫu nhiên thay vì lấy tuần tự từ trên xuống
      const shuffledIds = shuffleIdsCrypto(candidateRows.map((r) => r.id_tai_khoan_game));
      const pickedIds: number[] = [];

      for (const accId of shuffledIds) {
        if (pickedIds.length >= qty) break;
        const claimed = await tx.taiKhoanGame.updateMany({
          where: {
            id_tai_khoan_game: accId,
            trang_thai: 'trong_kho',
          },
          data: { trang_thai: 'da_ban' },
        });
        if (claimed.count === 1) {
          pickedIds.push(accId);
        }
      }

      if (pickedIds.length < qty) {
        throw new Error(`Số lượng tài khoản trong kho hiện chỉ còn ${pickedIds.length} acc.`);
      }

      const now = new Date();
      const maDon = `DH${formatCodeTimestamp(now)}${crypto.randomInt(10, 100)}`;

      await tx.giaoDichVi.create({
        data: {
          id_vi_tien: vi.id_vi_tien,
          loai_giao_dich: 'thanh_toan',
          so_tien: tongTien,
          so_du_truoc: soDuTruoc,
          so_du_sau: soDuSau,
          ma_tham_chieu: maDon,
          mo_ta: `Thanh toán đơn hàng ${maDon}`,
          trang_thai: 'thanh_cong',
          ngay_tao: now,
        },
      });

      const donHang = await tx.donHang.create({
        data: {
          id_nguoi_dung: auth.user.id_nguoi_dung,
          ma_don_hang: maDon,
          tong_tien: tongTien,
          tien_giam: 0,
          tien_phai_tra: tongTien,
          phuong_thuc_thanh_toan: 'vi_noi_bo',
          trang_thai: 'hoan_thanh',
          ghi_chu: 'Giao tài khoản tự động qua hệ thống',
          ngay_tao: now,
        },
      });

      const chiTiet = await tx.chiTietDonHang.create({
        data: {
          id_don_hang: donHang.id_don_hang,
          id_san_pham: sanPham.id_san_pham,
          ten_san_pham_snapshot: sanPham.ten_san_pham,
          mo_ta_snapshot: sanPham.mo_ta,
          so_luong: qty,
          don_gia: giaBan,
          thanh_tien: tongTien,
          ngay_tao: now,
        },
      });

      const giaoHang = await tx.giaoHang.create({
        data: {
          id_don_hang: donHang.id_don_hang,
          trang_thai: 'da_giao',
          noi_dung_giao_hang: `Đã bàn giao tự động ${qty} tài khoản cho khách hàng.`,
          ngay_giao: now,
          ngay_tao: now,
        },
      });

      for (const accId of pickedIds) {
        const pickedAcc = candidateMap.get(accId);
        const tkdh = await tx.taiKhoanDonHang.create({
          data: {
            id_chi_tiet_don_hang: chiTiet.id_chi_tiet_don_hang,
            id_tai_khoan_game: accId,
            ten_dang_nhap_ma_hoa: pickedAcc?.ten_dang_nhap_ma_hoa ?? null,
            mat_khau_ma_hoa: pickedAcc?.mat_khau_ma_hoa ?? null,
            ghi_chu: pickedAcc?.ghi_chu ?? null,
            gia_ban: giaBan,
            ngay_tao: now,
          },
        });

        await tx.chiTietGiaoHang.create({
          data: {
            id_giao_hang: giaoHang.id_giao_hang,
            id_tai_khoan_don_hang: tkdh.id_tai_khoan_don_hang,
            noi_dung_giao: `Đã giao ngẫu nhiên tài khoản #${accId}`,
            ngay_tao: now,
          },
        });
      }

      const remainingStock = await tx.taiKhoanGame.count({
        where: {
          id_san_pham: sanPham.id_san_pham,
          trang_thai: 'trong_kho',
        },
      });

      await tx.sanPham.update({
        where: { id_san_pham: sanPham.id_san_pham },
        data: {
          so_luong_ton: remainingStock,
          ...(remainingStock <= 0 ? { trang_thai: 'an' } : {}),
        },
      });

      await tx.lichSuDonHang.create({
        data: {
          id_don_hang: donHang.id_don_hang,
          id_nguoi_dung: auth.user.id_nguoi_dung,
          trang_thai_cu: 'cho_thanh_toan',
          trang_thai_moi: 'hoan_thanh',
          noi_dung: 'Thanh toán bằng Ví ShopAcc và giao acc tự động thành công',
          ngay_tao: now,
        },
      });

      return {
        id_don_hang: donHang.id_don_hang,
        ma_don_hang: donHang.ma_don_hang,
        so_du_moi: soDuSau,
      };
    }, { maxWait: 10000, timeout: 30000 });

    forgetCache(HOME_CACHE_KEY);
    return jsonOk(result, 'Mua tài khoản thành công!', 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Mua tài khoản thất bại', 422);
  }
}

export async function handleDonHangCuaToi(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const orders = await prisma.donHang.findMany({
    where: { id_nguoi_dung: auth.user.id_nguoi_dung },
    include: {
      chi_tiet_don_hang: {
        include: {
          tai_khoan_don_hang: true,
        },
      },
    },
    orderBy: { id_don_hang: 'desc' },
  });

  return jsonOk(orders, 'Lấy lịch sử đơn hàng thành công');
}

export async function handleChiTietDonHangCuaToi(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const url = new URL(req.url);
  const body = req.method === 'GET' ? {} : await parseJsonBody(req);
  const idDonHang = toInt(body.id_don_hang ?? url.searchParams.get('id_don_hang'));

  if (!idDonHang) {
    return jsonError('Vui lòng truyền id_don_hang', 422);
  }

  const order = await prisma.donHang.findUnique({
    where: { id_don_hang: idDonHang },
    include: {
      nguoi_dung: { include: { ho_so: true } },
      chi_tiet_don_hang: {
        include: {
          san_pham: true,
          tai_khoan_don_hang: {
            include: {
              tai_khoan_game: true,
            },
          },
        },
      },
      giao_hang: true,
    },
  });

  if (!order) {
    return jsonError('Không tìm thấy đơn hàng', 404);
  }

  const formattedUser = formatUser(auth.user, auth.isAdminVerified);
  if (!formattedUser.is_admin && order.id_nguoi_dung !== auth.user.id_nguoi_dung) {
    return jsonError('Bạn không có quyền xem đơn hàng này', 403);
  }

  const danhSachTaiKhoan = [];
  for (const ct of order.chi_tiet_don_hang) {
    for (const tkdh of ct.tai_khoan_don_hang) {
      const acc = tkdh.tai_khoan_game;
      const encUser = acc?.ten_dang_nhap_ma_hoa ?? tkdh.ten_dang_nhap_ma_hoa ?? '';
      const encPass = acc?.mat_khau_ma_hoa ?? tkdh.mat_khau_ma_hoa ?? '';
      const ghiChu = acc?.ghi_chu ?? tkdh.ghi_chu ?? null;
      if (!encUser && !encPass) continue;

      const u = safeDecrypt(encUser);
      const p = safeDecrypt(encPass);
      const rawLine = p !== '' ? `${u}|${p}` : u;
      const parts = rawLine.split('|').map((s) => s.trim());

      danhSachTaiKhoan.push({
        id_tai_khoan_don_hang: tkdh.id_tai_khoan_don_hang,
        id_tai_khoan_game: acc?.id_tai_khoan_game ?? tkdh.id_tai_khoan_game ?? null,
        ten_san_pham: ct.ten_san_pham_snapshot,
        gia_ban: toNumber(tkdh.gia_ban),
        raw: rawLine,
        tai_khoan: parts[0] || '',
        mat_khau: parts[1] || '',
        gmail: parts[2] || '',
        mat_khau_gmail: parts[3] || '',
        thong_tin_khac: parts.length > 4 ? parts.slice(4).join(' | ') : '',
        ghi_chu: ghiChu,
      });
    }
  }

  return jsonOk(
    {
      id_don_hang: order.id_don_hang,
      ma_don_hang: order.ma_don_hang,
      tong_tien: toNumber(order.tong_tien),
      tien_giam: toNumber(order.tien_giam),
      tien_phai_tra: toNumber(order.tien_phai_tra),
      phuong_thuc_thanh_toan: order.phuong_thuc_thanh_toan,
      trang_thai: order.trang_thai,
      ngay_tao: order.ngay_tao,
      khach_hang: {
        ho_ten: order.nguoi_dung?.ho_so?.ho_ten || order.nguoi_dung?.ten_dang_nhap || '',
        ten_dang_nhap: order.nguoi_dung?.ten_dang_nhap || '',
        email: order.nguoi_dung?.email || '',
      },
      tai_khoan_da_mua: danhSachTaiKhoan,
    },
    'Lấy chi tiết tài khoản đơn hàng thành công',
  );
}
