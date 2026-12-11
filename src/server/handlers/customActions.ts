import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdminAuth, requireAuth } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { encryptString } from '@/lib/crypto';
import { formatCodeTimestamp, jsonError, jsonOk, parseJsonBody, slugify, toInt, toNumber } from '@/lib/helpers';
import { syncSanPhamStockAndStatus } from './stockSync';

export async function handleTaiKhoanGameBulk(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const rawList = String(body.danh_sach_tai_khoan || '').trim();
  const lines = rawList.split(/\r\n|\r|\n/);

  const validAccounts: [string, string][] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || !line.includes('|')) continue;
    const idx = line.indexOf('|');
    const username = line.slice(0, idx).trim();
    const password = line.slice(idx + 1).trim();
    if (username && password) {
      validAccounts.push([username, password]);
    }
  }

  if (validAccounts.length === 0) {
    return jsonError(
      'Danh sách tài khoản không hợp lệ. Vui lòng nhập mỗi dòng theo định dạng taikhoan|matkhau',
      422,
    );
  }

  let productId = toInt(body.id_san_pham);
  const tenSanPham = String(body.ten_san_pham || '').trim();
  const idTroChoi = toInt(body.id_tro_choi);
  const idDanhMuc = toInt(body.id_danh_muc);
  const giaBan = toNumber(body.gia_ban, 0);
  const giaGoc = body.gia_goc !== undefined && body.gia_goc !== '' ? toNumber(body.gia_goc, giaBan) : giaBan;
  const giaNhap = toNumber(body.gia_nhap, 0);
  const ghiChu = body.ghi_chu ? String(body.ghi_chu) : null;
  const trangThai = String(body.trang_thai || 'trong_kho');
  const noiDungThongTin = String(body.noi_dung_thong_tin || '').trim();
  const hinhAnh = Array.isArray(body.hinh_anh)
    ? body.hinh_anh.map((u) => String(u || '').trim()).filter(Boolean)
    : [];

  if (!productId && (!tenSanPham || !idTroChoi || !idDanhMuc)) {
    return jsonError('Vui lòng chọn sản phẩm có sẵn hoặc nhập tên sản phẩm, trò chơi và danh mục mới', 422);
  }

  const created = await prisma.$transaction(
    async (tx) => {
      const addSpecs = async (spId: number) => {
        if (!noiDungThongTin) return;
        const specLines = noiDungThongTin.split(/\r\n|\r|\n/);
        for (const sLine of specLines) {
          const trimmed = sLine.trim();
          if (!trimmed) continue;
          let attrName = trimmed;
          let attrVal = '';
          if (trimmed.includes(':')) {
            const colonIdx = trimmed.indexOf(':');
            attrName = trimmed.slice(0, colonIdx).trim();
            attrVal = trimmed.slice(colonIdx + 1).trim();
          }
          const attr = await tx.thuocTinhSanPham.create({
            data: {
              id_san_pham: spId,
              ten_thuoc_tinh: attrName,
              kieu_du_lieu: 'chuoi',
            },
          });
          if (attrVal) {
            await tx.giaTriThuocTinh.create({
              data: {
                id_thuoc_tinh_san_pham: attr.id_thuoc_tinh_san_pham,
                gia_tri: attrVal,
              },
            });
          }
        }
      };

      if (!productId && tenSanPham && idTroChoi && idDanhMuc) {
        const baseSlug = slugify(tenSanPham) || `san-pham-${Date.now()}`;
        const existingSlug = await tx.sanPham.findUnique({ where: { slug: baseSlug } });
        const slug = existingSlug ? `${baseSlug}-${Date.now()}` : baseSlug;

        const sp = await tx.sanPham.create({
          data: {
            id_tro_choi: idTroChoi,
            id_danh_muc: idDanhMuc,
            ten_san_pham: tenSanPham,
            slug,
            mo_ta: ghiChu,
            gia_ban: giaBan,
            gia_goc: giaGoc,
            so_luong_ton: validAccounts.length,
            loai_san_pham: 'tai_khoan',
            trang_thai: 'dang_ban',
            noi_bat: false,
            thu_tu: 0,
          },
        });
        productId = sp.id_san_pham;

        await addSpecs(productId);

        if (hinhAnh.length > 0) {
          await tx.anhSanPham.createMany({
            data: hinhAnh.map((url, idx) => ({
              id_san_pham: productId!,
              duong_dan_anh: url,
              mo_ta_anh: sp.ten_san_pham,
              anh_dai_dien: idx === 0,
              thu_tu: idx + 1,
            })),
          });
        }
      } else if (productId) {
        await tx.sanPham.update({
          where: { id_san_pham: productId },
          data: { so_luong_ton: { increment: validAccounts.length } },
        });
        await addSpecs(productId);
      }

      // Batch insert accounts in chunks to avoid hitting interactive transaction timeout over remote DB links
      const rowsToCreate = validAccounts.map(([username, password]) => ({
        id_san_pham: productId!,
        ten_dang_nhap_ma_hoa: encryptString(username),
        mat_khau_ma_hoa: encryptString(password),
        gia_nhap: giaNhap,
        ghi_chu: ghiChu,
        trang_thai: trangThai,
      }));

      const list = [];
      const CHUNK_SIZE = 200;
      for (let i = 0; i < rowsToCreate.length; i += CHUNK_SIZE) {
        const chunk = rowsToCreate.slice(i, i + CHUNK_SIZE);
        const inserted = await tx.taiKhoanGame.createManyAndReturn({
          data: chunk,
        });
        list.push(...inserted);

        if (hinhAnh.length > 0 && inserted.length > 0) {
          const imgData = [];
          for (const acc of inserted) {
            for (let idx = 0; idx < hinhAnh.length; idx++) {
              imgData.push({
                id_tai_khoan_game: acc.id_tai_khoan_game,
                duong_dan_anh: hinhAnh[idx],
                thu_tu: idx + 1,
              });
            }
          }
          for (let j = 0; j < imgData.length; j += 500) {
            await tx.anhTaiKhoanGame.createMany({
              data: imgData.slice(j, j + 500),
            });
          }
        }
      }

      return list;
    },
    { maxWait: 10000, timeout: 60000 },
  );

  if (productId) {
    await syncSanPhamStockAndStatus(productId);
  }
  forgetCache(HOME_CACHE_KEY);

  return jsonOk(created, `Đã thêm thành công ${created.length} tài khoản vào kho`, 201);
}

/**
 * Snapshot purchased account credentials onto TaiKhoanDonHang and detach id_tai_khoan_game
 * before deleting TaiKhoanGame rows, so customer orders keep full account details.
 */
export async function deleteTaiKhoanGamePreservingOrders(
  accountIds: number[],
): Promise<{ deletedCount: number; preservedOrderAccounts: number; affectedProductIds: number[] }> {
  if (accountIds.length === 0) {
    return { deletedCount: 0, preservedOrderAccounts: 0, affectedProductIds: [] };
  }

  const targetRows = await prisma.taiKhoanGame.findMany({
    where: { id_tai_khoan_game: { in: accountIds } },
    select: { id_tai_khoan_game: true, id_san_pham: true },
  });

  if (targetRows.length === 0) {
    return { deletedCount: 0, preservedOrderAccounts: 0, affectedProductIds: [] };
  }

  const targetIds = targetRows.map((r) => r.id_tai_khoan_game);
  const affectedProductIds = Array.from(new Set(targetRows.map((r) => r.id_san_pham)));

  let preservedOrderAccounts = 0;
  let deletedCount = 0;

  await prisma.$transaction(
    async (tx) => {
      const CHUNK_SIZE = 500;
      for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
        const chunk = targetIds.slice(i, i + CHUNK_SIZE);
        const updatedRows = await tx.$executeRaw`
          UPDATE "tai_khoan_don_hang" AS tkdh
          SET
            "ten_dang_nhap_ma_hoa" = COALESCE(NULLIF(tkdh."ten_dang_nhap_ma_hoa", ''), tkg."ten_dang_nhap_ma_hoa"),
            "mat_khau_ma_hoa" = COALESCE(NULLIF(tkdh."mat_khau_ma_hoa", ''), tkg."mat_khau_ma_hoa"),
            "ghi_chu" = COALESCE(tkdh."ghi_chu", tkg."ghi_chu"),
            "id_tai_khoan_game" = NULL
          FROM "tai_khoan_game" AS tkg
          WHERE tkdh."id_tai_khoan_game" = tkg."id_tai_khoan_game"
            AND tkg."id_tai_khoan_game" IN (${Prisma.join(chunk)})
        `;
        preservedOrderAccounts += Number(updatedRows) || 0;

        const delRes = await tx.taiKhoanGame.deleteMany({
          where: { id_tai_khoan_game: { in: chunk } },
        });
        deletedCount += delRes.count;
      }
    },
    { maxWait: 10000, timeout: 60000 },
  );

  for (const spId of affectedProductIds) {
    await syncSanPhamStockAndStatus(spId);
  }
  forgetCache(HOME_CACHE_KEY);

  return { deletedCount, preservedOrderAccounts, affectedProductIds };
}

export async function handleTaiKhoanGameXoaDaBan(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const requestedIds = Array.isArray(body.ids)
    ? body.ids.map((v) => toInt(v)).filter((v): v is number => v !== null)
    : null;

  const soldRows = await prisma.taiKhoanGame.findMany({
    where: {
      trang_thai: 'da_ban',
      ...(requestedIds && requestedIds.length > 0 ? { id_tai_khoan_game: { in: requestedIds } } : {}),
    },
    select: { id_tai_khoan_game: true },
  });

  if (soldRows.length === 0) {
    return jsonOk(
      { deleted_count: 0, preserved_orders_count: 0 },
      'Không có tài khoản đã bán nào trong kho để xóa',
    );
  }

  const res = await deleteTaiKhoanGamePreservingOrders(soldRows.map((r) => r.id_tai_khoan_game));

  return jsonOk(
    {
      deleted_count: res.deletedCount,
      preserved_orders_count: res.preservedOrderAccounts,
    },
    `Đã xóa ${res.deletedCount} tài khoản đã bán khỏi kho (đơn hàng của khách vẫn được giữ nguyên)`,
  );
}

export async function handleNapTienCuaToi(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const rows = await prisma.napTien.findMany({
    where: { id_nguoi_dung: auth.user.id_nguoi_dung },
    include: { phuong_thuc: true },
    orderBy: { id_nap_tien: 'desc' },
  });

  return jsonOk(rows, 'Lấy lịch sử nạp tiền thành công');
}

export async function handleViTienDieuChinh(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const idViTien = toInt(body.id_vi_tien);
  const hanhDong = String(body.hanh_dong || '');
  const soTien = toNumber(body.so_tien, 0);
  const moTa = String(body.mo_ta || '').trim();

  if (!idViTien || !['cong', 'tru'].includes(hanhDong) || soTien < 1) {
    return jsonError('Thông tin điều chỉnh ví không hợp lệ', 422);
  }

  const vi = await prisma.viTien.findUnique({ where: { id_vi_tien: idViTien } });
  if (!vi) return jsonError('Không tìm thấy ví tiền', 404);

  const soDuTruoc = toNumber(vi.so_du);
  const soDuSau = hanhDong === 'cong' ? soDuTruoc + soTien : soDuTruoc - soTien;
  if (soDuSau < 0) {
    return jsonError('Số dư ví không đủ để trừ số tiền này', 422);
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.viTien.update({
      where: { id_vi_tien: vi.id_vi_tien },
      data: { so_du: soDuSau },
    });

    await tx.giaoDichVi.create({
      data: {
        id_vi_tien: vi.id_vi_tien,
        loai_giao_dich: 'dieu_chinh',
        so_tien: soTien,
        so_du_truoc: soDuTruoc,
        so_du_sau: soDuSau,
        ma_tham_chieu: `ADJ-${formatCodeTimestamp(now)}`,
        mo_ta: moTa || (hanhDong === 'cong' ? 'Admin cộng tiền vào ví' : 'Admin trừ tiền từ ví'),
        trang_thai: 'thanh_cong',
        ngay_tao: now,
      },
    });
  });

  const fresh = await prisma.viTien.findUnique({
    where: { id_vi_tien: vi.id_vi_tien },
    include: {
      nguoi_dung: { include: { ho_so: true } },
      giao_dich: { orderBy: { id_giao_dich_vi: 'desc' } },
    },
  });

  return jsonOk(fresh, `${hanhDong === 'cong' ? 'Cộng tiền' : 'Trừ tiền'} thành công`);
}

export async function handleVaiTroGanQuyen(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const idVaiTro = toInt(body.id_vai_tro);
  const permIds = Array.isArray(body.id_quyen_han_list)
    ? body.id_quyen_han_list.map((v) => toInt(v)).filter((v): v is number => v !== null)
    : null;

  if (!idVaiTro || !permIds) {
    return jsonError('Vui lòng truyền id_vai_tro và id_quyen_han_list', 422);
  }

  await prisma.$transaction(async (tx) => {
    await tx.vaiTroQuyenHan.deleteMany({ where: { id_vai_tro: idVaiTro } });
    if (permIds.length > 0) {
      await tx.vaiTroQuyenHan.createMany({
        data: permIds.map((id_quyen_han) => ({ id_vai_tro: idVaiTro, id_quyen_han })),
        skipDuplicates: true,
      });
    }
  });

  const fresh = await prisma.vaiTro.findUnique({
    where: { id_vai_tro: idVaiTro },
    include: { vai_tro_quyen_han: { include: { quyen_han: true } } },
  });

  return jsonOk(fresh, 'Cập nhật phân quyền cho vai trò thành công');
}

export async function handleNguoiDungGanVaiTro(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const idNguoiDung = toInt(body.id_nguoi_dung);
  const roleIds = Array.isArray(body.id_vai_tro_list)
    ? body.id_vai_tro_list.map((v) => toInt(v)).filter((v): v is number => v !== null)
    : null;

  if (!idNguoiDung || !roleIds) {
    return jsonError('Vui lòng truyền id_nguoi_dung và id_vai_tro_list', 422);
  }

  await prisma.$transaction(async (tx) => {
    await tx.nguoiDungVaiTro.deleteMany({ where: { id_nguoi_dung: idNguoiDung } });
    if (roleIds.length > 0) {
      await tx.nguoiDungVaiTro.createMany({
        data: roleIds.map((id_vai_tro) => ({ id_nguoi_dung: idNguoiDung, id_vai_tro })),
        skipDuplicates: true,
      });
    }
  });

  const fresh = await prisma.nguoiDung.findUnique({
    where: { id_nguoi_dung: idNguoiDung },
    include: {
      ho_so: true,
      vi_tien: true,
      nguoi_dung_vai_tro: { include: { vai_tro: true } },
    },
  });

  return jsonOk(fresh, 'Cập nhật vai trò cho người dùng thành công');
}
