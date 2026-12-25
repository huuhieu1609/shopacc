import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/auth';
import { getCache, HOME_CACHE_KEY, setCache } from '@/lib/cache';
import { getSiteConfigData } from '@/lib/siteConfig';
import { diffForHumansVi, jsonOk, serializeForJson, toNumber } from '@/lib/helpers';

export async function handleTongQuan(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    tongDoanhThuAgg,
    doanhThuHomNayAgg,
    tongTienNapAgg,
    tongSoDuViAgg,
    donHangTong,
    donHangHoanThanh,
    donHangChoThanhToan,
    donHangDangXuLy,
    donHangHuyHoan,
    khoTong,
    khoTrongKho,
    khoDaBan,
    khoLoi,
    troChoiCount,
    danhMucCount,
    sanPhamCount,
    sanPhamDangBanCount,
    nguoiDungCount,
    ctvCount,
    recentOrders,
    recentDeposits,
  ] = await Promise.all([
    prisma.donHang.aggregate({
      where: { trang_thai: { in: ['hoan_thanh', 'da_thanh_toan'] } },
      _sum: { tien_phai_tra: true },
    }),
    prisma.donHang.aggregate({
      where: {
        trang_thai: { in: ['hoan_thanh', 'da_thanh_toan'] },
        ngay_tao: { gte: startOfToday },
      },
      _sum: { tien_phai_tra: true },
    }),
    prisma.napTien.aggregate({
      where: { trang_thai: 'thanh_cong' },
      _sum: { so_tien: true },
    }),
    prisma.viTien.aggregate({
      _sum: { so_du: true },
    }),
    prisma.donHang.count(),
    prisma.donHang.count({ where: { trang_thai: 'hoan_thanh' } }),
    prisma.donHang.count({ where: { trang_thai: 'cho_thanh_toan' } }),
    prisma.donHang.count({ where: { trang_thai: { in: ['da_thanh_toan', 'dang_xu_ly'] } } }),
    prisma.donHang.count({ where: { trang_thai: { in: ['da_huy', 'hoan_tien'] } } }),
    prisma.taiKhoanGame.count(),
    prisma.taiKhoanGame.count({ where: { trang_thai: 'trong_kho' } }),
    prisma.taiKhoanGame.count({ where: { trang_thai: 'da_ban' } }),
    prisma.taiKhoanGame.count({ where: { trang_thai: 'loi' } }),
    prisma.troChoi.count(),
    prisma.danhMuc.count(),
    prisma.sanPham.count(),
    prisma.sanPham.count({ where: { trang_thai: 'dang_ban' } }),
    prisma.nguoiDung.count(),
    prisma.chietKhauNguoiDung.count(),
    prisma.donHang.findMany({
      include: {
        nguoi_dung: { include: { ho_so: true } },
      },
      orderBy: { id_don_hang: 'desc' },
      take: 5,
    }),
    prisma.napTien.findMany({
      include: {
        nguoi_dung: { include: { ho_so: true } },
        phuong_thuc: true,
      },
      orderBy: { id_nap_tien: 'desc' },
      take: 5,
    }),
  ]);

  return jsonOk(
    {
      doanh_thu: {
        tong: toNumber(tongDoanhThuAgg._sum.tien_phai_tra),
        hom_nay: toNumber(doanhThuHomNayAgg._sum.tien_phai_tra),
        tong_nap: toNumber(tongTienNapAgg._sum.so_tien),
        tong_so_du_vi: toNumber(tongSoDuViAgg._sum.so_du),
      },
      don_hang: {
        tong: donHangTong,
        hoan_thanh: donHangHoanThanh,
        cho_thanh_toan: donHangChoThanhToan,
        dang_xu_ly: donHangDangXuLy,
        huy_hoan: donHangHuyHoan,
      },
      kho_tai_khoan: {
        tong: khoTong,
        trong_kho: khoTrongKho,
        da_ban: khoDaBan,
        loi: khoLoi,
      },
      he_thong: {
        tro_choi: troChoiCount,
        danh_muc: danhMucCount,
        san_pham: sanPhamCount,
        san_pham_dang_ban: sanPhamDangBanCount,
        nguoi_dung: nguoiDungCount,
        cong_tac_vien: ctvCount,
      },
      don_hang_gan_nhat: recentOrders,
      nap_tien_gan_nhat: recentDeposits,
    },
    'Lấy thống kê tổng quan thành công',
  );
}

export async function handleDuLieuTrangChu() {
  const cached = getCache<unknown>(HOME_CACHE_KEY);
  if (cached) {
    return jsonOk(cached, 'Thành công');
  }

  const [cauHinh, troChoi, danhMuc, sanPhamRaw, topOrderGrouped, recentOrders, recentDeposits] =
    await Promise.all([
      getSiteConfigData(),
      prisma.troChoi.findMany({
        select: { id_tro_choi: true, ten_tro_choi: true, slug: true, trang_thai: true },
        where: { trang_thai: 'hoat_dong' },
        orderBy: { id_tro_choi: 'desc' },
      }),
      prisma.danhMuc.findMany({
        select: {
          id_danh_muc: true,
          id_danh_muc_cha: true,
          ten_danh_muc: true,
          slug: true,
          mo_ta: true,
          anh_danh_muc: true,
          thu_tu: true,
          trang_thai: true,
        },
        where: { trang_thai: 'hoat_dong' },
        orderBy: [{ thu_tu: 'asc' }, { id_danh_muc: 'desc' }],
      }),
      prisma.sanPham.findMany({
        where: { trang_thai: 'dang_ban' },
        select: {
          id_san_pham: true,
          id_tro_choi: true,
          id_danh_muc: true,
          ten_san_pham: true,
          mo_ta: true,
          gia_ban: true,
          gia_goc: true,
          so_luong_ton: true,
          trang_thai: true,
          tro_choi: { select: { id_tro_choi: true, ten_tro_choi: true, slug: true } },
          danh_muc: { select: { id_danh_muc: true, ten_danh_muc: true } },
          anh_san_pham: {
            select: {
              id_anh_san_pham: true,
              id_san_pham: true,
              duong_dan_anh: true,
              anh_dai_dien: true,
              thu_tu: true,
            },
            orderBy: [{ anh_dai_dien: 'desc' }, { thu_tu: 'asc' }],
          },
          thuoc_tinh: {
            select: {
              id_thuoc_tinh_san_pham: true,
              id_san_pham: true,
              ten_thuoc_tinh: true,
              gia_tri: {
                select: {
                  id_gia_tri_thuoc_tinh: true,
                  id_thuoc_tinh_san_pham: true,
                  gia_tri: true,
                },
              },
            },
          },
          _count: {
            select: {
              tai_khoan_game: {
                where: { trang_thai: 'trong_kho' },
              },
            },
          },
        },
        orderBy: { id_san_pham: 'desc' },
      }),
      prisma.donHang.groupBy({
        by: ['id_nguoi_dung'],
        where: { trang_thai: { in: ['hoan_thanh', 'da_thanh_toan'] } },
        _sum: { tien_phai_tra: true },
        orderBy: { _sum: { tien_phai_tra: 'desc' } },
        take: 5,
      }),
      prisma.donHang.findMany({
        select: {
          id_don_hang: true,
          id_nguoi_dung: true,
          ngay_tao: true,
          nguoi_dung: { select: { id_nguoi_dung: true, ten_dang_nhap: true } },
          chi_tiet_don_hang: {
            select: { id_chi_tiet_don_hang: true, id_don_hang: true, ten_san_pham_snapshot: true },
            take: 1,
          },
        },
        where: { trang_thai: { in: ['hoan_thanh', 'da_thanh_toan'] } },
        orderBy: { id_don_hang: 'desc' },
        take: 6,
      }),
      prisma.napTien.findMany({
        select: {
          id_nap_tien: true,
          id_nguoi_dung: true,
          so_tien: true,
          ngay_tao: true,
          nguoi_dung: { select: { id_nguoi_dung: true, ten_dang_nhap: true } },
        },
        where: { trang_thai: 'thanh_cong' },
        orderBy: { id_nap_tien: 'desc' },
        take: 4,
      }),
    ]);

  const topUserIds = topOrderGrouped.map((r) => r.id_nguoi_dung);
  const topUsers = topUserIds.length
    ? await prisma.nguoiDung.findMany({
        where: { id_nguoi_dung: { in: topUserIds } },
        select: { id_nguoi_dung: true, ten_dang_nhap: true },
      })
    : [];
  const topUserMap = new Map(topUsers.map((u) => [u.id_nguoi_dung, u.ten_dang_nhap]));

  const maskCustomerName = (raw: string): string => {
    const clean = (raw || '').trim();
    if (!clean) return '***';
    const visible = clean.length <= 4 ? 2 : 3;
    const starsCount = Math.max(3, clean.length - visible);
    return `${clean.slice(0, visible)}${'*'.repeat(starsCount)}`;
  };

  const topNap = topOrderGrouped.map((row, idx) => ({
    rank: idx + 1,
    name: maskCustomerName(topUserMap.get(row.id_nguoi_dung) || `user_${row.id_nguoi_dung}`),
    amount: toNumber(row._sum.tien_phai_tra),
  }));

  const activities: { user: string; action: string; time: string; avatar: string }[] = [];

  for (const o of recentOrders) {
    const uname = o.nguoi_dung?.ten_dang_nhap || 'khach';
    const masked = `${uname.slice(0, 3)}***`;
    const prodName = o.chi_tiet_don_hang[0]?.ten_san_pham_snapshot || 'Tài khoản Game';
    const truncated = prodName.length > 36 ? `${prodName.slice(0, 33)}...` : prodName;
    activities.push({
      user: masked,
      action: `Mua ${truncated}`,
      time: diffForHumansVi(o.ngay_tao),
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(uname.slice(0, 1).toUpperCase())}&background=ff6b35&color=fff`,
    });
  }

  for (const d of recentDeposits) {
    const uname = d.nguoi_dung?.ten_dang_nhap || 'khach';
    const masked = `${uname.slice(0, 3)}***`;
    const formattedMoney = new Intl.NumberFormat('vi-VN').format(toNumber(d.so_tien));
    activities.push({
      user: masked,
      action: `Nạp tiền ${formattedMoney}đ`,
      time: diffForHumansVi(d.ngay_tao),
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(uname.slice(0, 1).toUpperCase())}&background=10b981&color=fff`,
    });
  }

  const payload = serializeForJson({
    cau_hinh: cauHinh,
    tro_choi: troChoi,
    danh_muc: danhMuc,
    san_pham: sanPhamRaw,
    top_nap: topNap,
    realtime_activities: activities,
  });

  setCache(HOME_CACHE_KEY, payload, 600);
  return jsonOk(payload, 'Thành công');
}
