import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { getClientIp, requireAdminAuth, requireAuth } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { encryptString, hashPassword, safeDecrypt } from '@/lib/crypto';
import {
  formatCodeTimestamp,
  jsonError,
  jsonOk,
  parseJsonBody,
  slugify,
  toBool,
  toInt,
  toNumber,
} from '@/lib/helpers';
import { checkRateLimit, rateLimitError } from '@/lib/rateLimit';
import { syncSanPhamStockAndStatus } from './stockSync';
import { deleteTaiKhoanGamePreservingOrders } from './customActions';

type PrismaDelegate = {
  findMany: (args?: Record<string, unknown>) => Promise<unknown[]>;
  findUnique: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  count: (args?: Record<string, unknown>) => Promise<number>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  delete: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

interface ResourceConfig {
  model: keyof typeof prisma;
  primaryKey: string;
  label: string;
  include?: Record<string, unknown>;
  listInclude?: Record<string, unknown>;
  fillable: string[];
  intFields?: string[];
  decimalFields?: string[];
  boolFields?: string[];
  dateFields?: string[];
}

const RESOURCE_MAP: Record<string, ResourceConfig> = {
  'nguoi-dung': {
    model: 'nguoiDung',
    primaryKey: 'id_nguoi_dung',
    label: 'người dùng',
    include: { ho_so: true, vi_tien: true, nguoi_dung_vai_tro: { include: { vai_tro: true } } },
    fillable: ['ten_dang_nhap', 'email', 'mat_khau', 'so_dien_thoai', 'trang_thai'],
  },
  'ho-so-nguoi-dung': {
    model: 'hoSoNguoiDung',
    primaryKey: 'id_ho_so_nguoi_dung',
    label: 'hồ sơ người dùng',
    include: { nguoi_dung: true },
    fillable: ['id_nguoi_dung', 'ho_ten', 'anh_dai_dien', 'ngay_sinh', 'gioi_tinh', 'dia_chi'],
    intFields: ['id_nguoi_dung'],
    dateFields: ['ngay_sinh'],
  },
  'vai-tro': {
    model: 'vaiTro',
    primaryKey: 'id_vai_tro',
    label: 'vai trò',
    include: { vai_tro_quyen_han: { include: { quyen_han: true } } },
    fillable: ['ten_vai_tro', 'mo_ta'],
  },
  'quyen-han': {
    model: 'quyenHan',
    primaryKey: 'id_quyen_han',
    label: 'quyền hạn',
    fillable: ['ten_quyen_han', 'ma_quyen_han', 'mo_ta'],
  },
  'nguoi-dung-vai-tro': {
    model: 'nguoiDungVaiTro',
    primaryKey: 'id_nguoi_dung_vai_tro',
    label: 'người dùng vai trò',
    include: { nguoi_dung: true, vai_tro: true },
    fillable: ['id_nguoi_dung', 'id_vai_tro'],
    intFields: ['id_nguoi_dung', 'id_vai_tro'],
  },
  'vai-tro-quyen-han': {
    model: 'vaiTroQuyenHan',
    primaryKey: 'id_vai_tro_quyen_han',
    label: 'vai trò quyền hạn',
    include: { vai_tro: true, quyen_han: true },
    fillable: ['id_vai_tro', 'id_quyen_han'],
    intFields: ['id_vai_tro', 'id_quyen_han'],
  },
  'phien-dang-nhap': {
    model: 'phienDangNhap',
    primaryKey: 'id_phien_dang_nhap',
    label: 'phiên đăng nhập',
    include: { nguoi_dung: true },
    fillable: ['id_nguoi_dung', 'ma_token', 'dia_chi_ip', 'thiet_bi', 'het_han_luc'],
    intFields: ['id_nguoi_dung'],
    dateFields: ['het_han_luc'],
  },
  'ma-dat-lai-mat-khau': {
    model: 'maDatLaiMatKhau',
    primaryKey: 'id_ma_dat_lai_mat_khau',
    label: 'mã đặt lại mật khẩu',
    include: { nguoi_dung: true },
    fillable: ['id_nguoi_dung', 'ma_xac_thuc', 'het_han_luc', 'da_su_dung'],
    intFields: ['id_nguoi_dung'],
    boolFields: ['da_su_dung'],
    dateFields: ['het_han_luc'],
  },
  'tro-choi': {
    model: 'troChoi',
    primaryKey: 'id_tro_choi',
    label: 'trò chơi',
    fillable: ['ten_tro_choi', 'slug', 'mo_ta', 'anh_tro_choi', 'trang_thai'],
  },
  'danh-muc': {
    model: 'danhMuc',
    primaryKey: 'id_danh_muc',
    label: 'danh mục',
    include: { danh_muc_cha: true, danh_muc_con: true },
    fillable: ['id_danh_muc_cha', 'ten_danh_muc', 'slug', 'mo_ta', 'anh_danh_muc', 'thu_tu', 'trang_thai'],
    intFields: ['id_danh_muc_cha', 'thu_tu'],
  },
  'san-pham': {
    model: 'sanPham',
    primaryKey: 'id_san_pham',
    label: 'sản phẩm',
    listInclude: {
      tro_choi: { select: { id_tro_choi: true, ten_tro_choi: true, slug: true } },
      danh_muc: { select: { id_danh_muc: true, ten_danh_muc: true } },
      anh_san_pham: true,
      thuoc_tinh: { include: { gia_tri: true } },
    },
    include: {
      tro_choi: true,
      danh_muc: { select: { id_danh_muc: true, ten_danh_muc: true } },
      anh_san_pham: true,
      thuoc_tinh: { include: { gia_tri: true } },
      san_pham_nhan: { include: { nhan: true } },
      bao_hanh: true,
      tai_khoan_game: {
        where: { trang_thai: 'trong_kho' },
        select: { id_tai_khoan_game: true, anh: true },
      },
    },
    fillable: [
      'id_tro_choi',
      'id_danh_muc',
      'ten_san_pham',
      'slug',
      'mo_ta',
      'gia_ban',
      'gia_goc',
      'so_luong_ton',
      'loai_san_pham',
      'trang_thai',
      'noi_bat',
      'thu_tu',
    ],
    intFields: ['id_tro_choi', 'id_danh_muc', 'so_luong_ton', 'thu_tu'],
    decimalFields: ['gia_ban', 'gia_goc'],
    boolFields: ['noi_bat'],
  },
  'anh-san-pham': {
    model: 'anhSanPham',
    primaryKey: 'id_anh_san_pham',
    label: 'ảnh sản phẩm',
    include: { san_pham: true },
    fillable: ['id_san_pham', 'duong_dan_anh', 'mo_ta_anh', 'anh_dai_dien', 'thu_tu'],
    intFields: ['id_san_pham', 'thu_tu'],
    boolFields: ['anh_dai_dien'],
  },
  'thuoc-tinh-san-pham': {
    model: 'thuocTinhSanPham',
    primaryKey: 'id_thuoc_tinh_san_pham',
    label: 'thuộc tính sản phẩm',
    include: { san_pham: true, gia_tri: true },
    fillable: ['id_san_pham', 'ten_thuoc_tinh', 'kieu_du_lieu'],
    intFields: ['id_san_pham'],
  },
  'gia-tri-thuoc-tinh': {
    model: 'giaTriThuocTinh',
    primaryKey: 'id_gia_tri_thuoc_tinh',
    label: 'giá trị thuộc tính',
    include: { thuoc_tinh: true },
    fillable: ['id_thuoc_tinh_san_pham', 'gia_tri'],
    intFields: ['id_thuoc_tinh_san_pham'],
  },
  'nhan-san-pham': {
    model: 'nhanSanPham',
    primaryKey: 'id_nhan_san_pham',
    label: 'nhãn sản phẩm',
    fillable: ['ten_nhan', 'slug', 'mau_sac'],
  },
  'san-pham-nhan': {
    model: 'sanPhamNhan',
    primaryKey: 'id_san_pham_nhan',
    label: 'sản phẩm nhãn',
    include: { san_pham: true, nhan: true },
    fillable: ['id_san_pham', 'id_nhan_san_pham'],
    intFields: ['id_san_pham', 'id_nhan_san_pham'],
  },
  'tai-khoan-game': {
    model: 'taiKhoanGame',
    primaryKey: 'id_tai_khoan_game',
    label: 'tài khoản game',
    include: {
      san_pham: { include: { danh_muc: true, tro_choi: true } },
      anh: true,
    },
    fillable: ['id_san_pham', 'ten_dang_nhap_ma_hoa', 'mat_khau_ma_hoa', 'gia_nhap', 'ghi_chu', 'trang_thai'],
    intFields: ['id_san_pham'],
    decimalFields: ['gia_nhap'],
  },
  'anh-tai-khoan-game': {
    model: 'anhTaiKhoanGame',
    primaryKey: 'id_anh_tai_khoan_game',
    label: 'ảnh tài khoản game',
    include: { tai_khoan_game: true },
    fillable: ['id_tai_khoan_game', 'duong_dan_anh', 'mo_ta_anh', 'thu_tu'],
    intFields: ['id_tai_khoan_game', 'thu_tu'],
  },
  'don-hang': {
    model: 'donHang',
    primaryKey: 'id_don_hang',
    label: 'đơn hàng',
    include: {
      nguoi_dung: { include: { ho_so: true } },
      chi_tiet_don_hang: { include: { san_pham: true, tai_khoan_don_hang: true } },
      giao_hang: { include: { chi_tiet_giao_hang: true } },
      lich_su: { include: { nguoi_dung: { include: { ho_so: true } } } },
    },
    fillable: [
      'id_nguoi_dung',
      'ma_don_hang',
      'tong_tien',
      'tien_giam',
      'tien_phai_tra',
      'phuong_thuc_thanh_toan',
      'trang_thai',
      'ghi_chu',
    ],
    intFields: ['id_nguoi_dung'],
    decimalFields: ['tong_tien', 'tien_giam', 'tien_phai_tra'],
  },
  'chi-tiet-don-hang': {
    model: 'chiTietDonHang',
    primaryKey: 'id_chi_tiet_don_hang',
    label: 'chi tiết đơn hàng',
    include: { don_hang: true, san_pham: true, tai_khoan_don_hang: true },
    fillable: [
      'id_don_hang',
      'id_san_pham',
      'ten_san_pham_snapshot',
      'mo_ta_snapshot',
      'so_luong',
      'don_gia',
      'thanh_tien',
    ],
    intFields: ['id_don_hang', 'id_san_pham', 'so_luong'],
    decimalFields: ['don_gia', 'thanh_tien'],
  },
  'tai-khoan-don-hang': {
    model: 'taiKhoanDonHang',
    primaryKey: 'id_tai_khoan_don_hang',
    label: 'tài khoản đơn hàng',
    include: { chi_tiet_don_hang: true, tai_khoan_game: true },
    fillable: ['id_chi_tiet_don_hang', 'id_tai_khoan_game', 'gia_ban'],
    intFields: ['id_chi_tiet_don_hang', 'id_tai_khoan_game'],
    decimalFields: ['gia_ban'],
  },
  'lich-su-don-hang': {
    model: 'lichSuDonHang',
    primaryKey: 'id_lich_su_don_hang',
    label: 'lịch sử đơn hàng',
    include: { don_hang: true, nguoi_dung: true },
    fillable: ['id_don_hang', 'id_nguoi_dung', 'trang_thai_cu', 'trang_thai_moi', 'noi_dung'],
    intFields: ['id_don_hang', 'id_nguoi_dung'],
  },
  'giao-hang': {
    model: 'giaoHang',
    primaryKey: 'id_giao_hang',
    label: 'giao hàng',
    include: { don_hang: true, chi_tiet_giao_hang: true },
    fillable: ['id_don_hang', 'trang_thai', 'noi_dung_giao_hang', 'ngay_giao'],
    intFields: ['id_don_hang'],
    dateFields: ['ngay_giao'],
  },
  'chi-tiet-giao-hang': {
    model: 'chiTietGiaoHang',
    primaryKey: 'id_chi_tiet_giao_hang',
    label: 'chi tiết giao hàng',
    include: { giao_hang: true, tai_khoan_don_hang: true },
    fillable: ['id_giao_hang', 'id_tai_khoan_don_hang', 'noi_dung_giao'],
    intFields: ['id_giao_hang', 'id_tai_khoan_don_hang'],
  },
  'hoan-tien': {
    model: 'hoanTien',
    primaryKey: 'id_hoan_tien',
    label: 'hoàn tiền',
    include: { don_hang: true, nguoi_dung: true },
    fillable: ['id_don_hang', 'id_nguoi_dung', 'so_tien', 'ly_do', 'trang_thai', 'ngay_xu_ly'],
    intFields: ['id_don_hang', 'id_nguoi_dung'],
    decimalFields: ['so_tien'],
    dateFields: ['ngay_xu_ly'],
  },
  'bao-hanh': {
    model: 'baoHanh',
    primaryKey: 'id_bao_hanh',
    label: 'bảo hành',
    include: { san_pham: true },
    fillable: ['id_san_pham', 'so_ngay_bao_hanh', 'dieu_kien_bao_hanh', 'trang_thai'],
    intFields: ['id_san_pham', 'so_ngay_bao_hanh'],
    boolFields: ['trang_thai'],
  },
  'yeu-cau-bao-hanh': {
    model: 'yeuCauBaoHanh',
    primaryKey: 'id_yeu_cau_bao_hanh',
    label: 'yêu cầu bảo hành',
    include: { nguoi_dung: true, tai_khoan_don_hang: true },
    fillable: ['id_nguoi_dung', 'id_tai_khoan_don_hang', 'ly_do', 'trang_thai', 'ket_qua_xu_ly'],
    intFields: ['id_nguoi_dung', 'id_tai_khoan_don_hang'],
  },
  'vi-tien': {
    model: 'viTien',
    primaryKey: 'id_vi_tien',
    label: 'ví tiền',
    include: {
      nguoi_dung: { include: { ho_so: true } },
      giao_dich: { orderBy: { id_giao_dich_vi: 'desc' } },
    },
    fillable: ['id_nguoi_dung', 'so_du', 'trang_thai'],
    intFields: ['id_nguoi_dung'],
    decimalFields: ['so_du'],
  },
  'giao-dich-vi': {
    model: 'giaoDichVi',
    primaryKey: 'id_giao_dich_vi',
    label: 'giao dịch ví',
    include: { vi_tien: true },
    fillable: ['id_vi_tien', 'loai_giao_dich', 'so_tien', 'so_du_truoc', 'so_du_sau', 'ma_tham_chieu', 'mo_ta', 'trang_thai'],
    intFields: ['id_vi_tien'],
    decimalFields: ['so_tien', 'so_du_truoc', 'so_du_sau'],
  },
  'phuong-thuc-thanh-toan': {
    model: 'phuongThucThanhToan',
    primaryKey: 'id_phuong_thuc_thanh_toan',
    label: 'phương thức thanh toán',
    fillable: ['ten_phuong_thuc', 'ma_phuong_thuc', 'mo_ta', 'trang_thai'],
    boolFields: ['trang_thai'],
  },
  'nap-tien': {
    model: 'napTien',
    primaryKey: 'id_nap_tien',
    label: 'nạp tiền',
    include: { nguoi_dung: { include: { ho_so: true } }, phuong_thuc: true },
    fillable: [
      'id_nguoi_dung',
      'id_phuong_thuc_thanh_toan',
      'ma_giao_dich',
      'so_tien',
      'noi_dung_chuyen_khoan',
      'trang_thai',
      'thoi_gian_thanh_toan',
    ],
    intFields: ['id_nguoi_dung', 'id_phuong_thuc_thanh_toan'],
    decimalFields: ['so_tien'],
    dateFields: ['thoi_gian_thanh_toan'],
  },
  'tai-khoan-ngan-hang': {
    model: 'taiKhoanNganHang',
    primaryKey: 'id_tai_khoan_ngan_hang',
    label: 'tài khoản ngân hàng',
    fillable: ['ten_ngan_hang', 'ten_chu_tai_khoan', 'so_tai_khoan', 'chi_nhanh', 'ma_qr', 'trang_thai'],
    boolFields: ['trang_thai'],
  },
  'giao-dich-thanh-toan': {
    model: 'giaoDichThanhToan',
    primaryKey: 'id_giao_dich_thanh_toan',
    label: 'giao dịch thanh toán',
    include: { don_hang: true, nap_tien: true, phuong_thuc: true },
    fillable: [
      'id_don_hang',
      'id_nap_tien',
      'id_phuong_thuc_thanh_toan',
      'ma_giao_dich_ngoai',
      'so_tien',
      'noi_dung',
      'du_lieu_phan_hoi',
      'trang_thai',
      'ngay_thanh_toan',
    ],
    intFields: ['id_don_hang', 'id_nap_tien', 'id_phuong_thuc_thanh_toan'],
    decimalFields: ['so_tien'],
    dateFields: ['ngay_thanh_toan'],
  },
  'ma-giam-gia': {
    model: 'maGiamGia',
    primaryKey: 'id_ma_giam_gia',
    label: 'mã giảm giá',
    fillable: [
      'ma_giam_gia',
      'ten_ma_giam_gia',
      'loai_giam_gia',
      'gia_tri_giam',
      'don_hang_toi_thieu',
      'giam_toi_da',
      'so_luong_su_dung',
      'gioi_han_su_dung',
      'moi_nguoi_su_dung',
      'bat_dau_luc',
      'ket_thuc_luc',
      'trang_thai',
    ],
    intFields: ['so_luong_su_dung', 'gioi_han_su_dung', 'moi_nguoi_su_dung'],
    decimalFields: ['gia_tri_giam', 'don_hang_toi_thieu', 'giam_toi_da'],
    dateFields: ['bat_dau_luc', 'ket_thuc_luc'],
  },
  'lich-su-su-dung-ma': {
    model: 'lichSuSuDungMa',
    primaryKey: 'id_lich_su_su_dung_ma',
    label: 'lịch sử sử dụng mã',
    include: { ma_giam_gia: true, nguoi_dung: true, don_hang: true },
    fillable: ['id_ma_giam_gia', 'id_nguoi_dung', 'id_don_hang', 'so_tien_duoc_giam'],
    intFields: ['id_ma_giam_gia', 'id_nguoi_dung', 'id_don_hang'],
    decimalFields: ['so_tien_duoc_giam'],
  },
  'chuong-trinh-khuyen-mai': {
    model: 'chuongTrinhKhuyenMai',
    primaryKey: 'id_chuong_trinh_khuyen_mai',
    label: 'chương trình khuyến mãi',
    include: { san_pham_khuyen_mai: { include: { san_pham: true } } },
    fillable: [
      'ten_chuong_trinh',
      'mo_ta',
      'loai_khuyen_mai',
      'gia_tri_khuyen_mai',
      'bat_dau_luc',
      'ket_thuc_luc',
      'trang_thai',
    ],
    decimalFields: ['gia_tri_khuyen_mai'],
    dateFields: ['bat_dau_luc', 'ket_thuc_luc'],
  },
  'san-pham-khuyen-mai': {
    model: 'sanPhamKhuyenMai',
    primaryKey: 'id_san_pham_khuyen_mai',
    label: 'sản phẩm khuyến mãi',
    include: { chuong_trinh: true, san_pham: true },
    fillable: ['id_chuong_trinh_khuyen_mai', 'id_san_pham'],
    intFields: ['id_chuong_trinh_khuyen_mai', 'id_san_pham'],
  },
  'chiet-khau-nguoi-dung': {
    model: 'chietKhauNguoiDung',
    primaryKey: 'id_chiet_khau_nguoi_dung',
    label: 'chiết khấu người dùng',
    include: {
      nguoi_dung: {
        include: {
          ho_so: true,
          vi_tien: true,
          nguoi_dung_vai_tro: { include: { vai_tro: true } },
        },
      },
    },
    fillable: [
      'id_nguoi_dung',
      'ten_chiet_khau',
      'loai_chiet_khau',
      'gia_tri',
      'bat_dau_luc',
      'ket_thuc_luc',
      'trang_thai',
    ],
    intFields: ['id_nguoi_dung'],
    decimalFields: ['gia_tri'],
    boolFields: ['trang_thai'],
    dateFields: ['bat_dau_luc', 'ket_thuc_luc'],
  },
};

function getDelegate(modelName: keyof typeof prisma): PrismaDelegate {
  return prisma[modelName] as unknown as PrismaDelegate;
}

async function syncSanPhamThuocTinh(productId: number, rawSpecs: string): Promise<void> {
  const lines = rawSpecs
    .split(/\r\n|\r|\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  await prisma.$transaction(async (tx) => {
    await tx.thuocTinhSanPham.deleteMany({
      where: { id_san_pham: productId },
    });

    for (const line of lines) {
      let attrName = line;
      let attrVal = '';
      if (line.includes(':')) {
        const idx = line.indexOf(':');
        attrName = line.slice(0, idx).trim();
        attrVal = line.slice(idx + 1).trim();
      }
      if (!attrName) continue;

      const attr = await tx.thuocTinhSanPham.create({
        data: {
          id_san_pham: productId,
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
  }, { maxWait: 10000, timeout: 30000 });
}

function normalizeRecordOutput(resource: string, item: unknown): unknown {
  if (!item || typeof item !== 'object') return item;
  if (resource === 'san-pham') {
    const obj = { ...(item as Record<string, unknown>) };
    if ('tai_khoan_game' in obj) {
      obj.tai_khoan_trong_kho = obj.tai_khoan_game;
      delete obj.tai_khoan_game;
    }
    return obj;
  }
  if (resource === 'tai-khoan-game') {
    const obj = { ...(item as Record<string, unknown>) };
    obj.tai_khoan_giai_ma = safeDecrypt(
      typeof obj.ten_dang_nhap_ma_hoa === 'string' ? obj.ten_dang_nhap_ma_hoa : '',
    );
    obj.mat_khau_giai_ma = safeDecrypt(
      typeof obj.mat_khau_ma_hoa === 'string' ? obj.mat_khau_ma_hoa : '',
    );
    return obj;
  }
  return item;
}

function coerceFieldValue(cfg: ResourceConfig, key: string, raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') {
    if (cfg.intFields?.includes(key) || cfg.dateFields?.includes(key) || cfg.decimalFields?.includes(key)) {
      return null;
    }
    return raw === null ? null : '';
  }
  if (cfg.intFields?.includes(key)) return toInt(raw);
  if (cfg.decimalFields?.includes(key)) return toNumber(raw);
  if (cfg.boolFields?.includes(key)) return toBool(raw);
  if (cfg.dateFields?.includes(key)) {
    const d = new Date(String(raw));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return raw;
}

function buildPayload(cfg: ResourceConfig, body: Record<string, unknown>, isUpdate: boolean): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const key of cfg.fillable) {
    if (!(key in body)) continue;
    const raw = body[key];
    if (isUpdate && (raw === undefined || raw === null)) continue;
    const val = coerceFieldValue(cfg, key, raw);
    if (val !== undefined) {
      data[key] = val;
    }
  }
  return data;
}

export function isCrudResource(resource: string): boolean {
  return resource in RESOURCE_MAP;
}

const PUBLIC_CATALOG_RESOURCES = new Set(['tro-choi', 'danh-muc', 'san-pham']);
const LOCKED_RBAC_RESOURCES = new Set([
  'vai-tro',
  'quyen-han',
  'nguoi-dung-vai-tro',
  'vai-tro-quyen-han',
]);

export async function handleCrudRequest(req: Request, resource: string, action?: string) {
  const cfg = RESOURCE_MAP[resource];
  if (!cfg) {
    return jsonError('Không tìm thấy tài nguyên API', 404);
  }

  const delegate = getDelegate(cfg.model);
  const method = req.method.toUpperCase();
  const url = new URL(req.url);

  try {
    // 1. INDEX: GET /api/{resource}
    if (!action && method === 'GET') {
      if (!PUBLIC_CATALOG_RESOURCES.has(resource)) {
        const adminAuth = await requireAdminAuth(req);
        if (adminAuth.error) return adminAuth.error;
      } else {
        const rlPublic = checkRateLimit(`pub-get:${getClientIp(req)}`, 120, 60_000);
        if (!rlPublic.allowed) return rateLimitError(rlPublic.retryAfterSec);
      }
      const isAll = url.searchParams.get('all') === '1' || url.searchParams.get('all') === 'true';
      const orderBy = { [cfg.primaryKey]: 'desc' };
      const indexInclude = cfg.listInclude ?? cfg.include;
      const productFilterId =
        resource === 'tai-khoan-game' ? toInt(url.searchParams.get('id_san_pham')) : null;
      const whereClause = productFilterId ? { id_san_pham: productFilterId } : undefined;

      if (isAll) {
        const rows = await delegate.findMany({
          ...(whereClause ? { where: whereClause } : {}),
          ...(indexInclude ? { include: indexInclude } : {}),
          orderBy,
        });
        const normalized = rows.map((r) => normalizeRecordOutput(resource, r));
        return jsonOk(normalized, `Lấy danh sách ${cfg.label} thành công`);
      }

      const perPage = Math.max(1, Math.min(100, Number(url.searchParams.get('per_page') || 15)));
      const page = Math.max(1, Number(url.searchParams.get('page') || 1));
      const [total, rows] = await Promise.all([
        delegate.count(whereClause ? { where: whereClause } : undefined),
        delegate.findMany({
          ...(whereClause ? { where: whereClause } : {}),
          ...(indexInclude ? { include: indexInclude } : {}),
          orderBy,
          skip: (page - 1) * perPage,
          take: perPage,
        }),
      ]);

      return jsonOk(
        {
          current_page: page,
          per_page: perPage,
          total,
          last_page: Math.max(1, Math.ceil(total / perPage)),
          data: rows.map((r) => normalizeRecordOutput(resource, r)),
        },
        `Lấy danh sách ${cfg.label} thành công`,
      );
    }

    // 2. SHOW: GET|POST /api/{resource}/chi-tiet
    if (action === 'chi-tiet' && (method === 'GET' || method === 'POST')) {
      if (!PUBLIC_CATALOG_RESOURCES.has(resource)) {
        const adminAuth = await requireAdminAuth(req);
        if (adminAuth.error) return adminAuth.error;
      } else {
        const rlShow = checkRateLimit(`pub-show:${getClientIp(req)}`, 120, 60_000);
        if (!rlShow.allowed) return rateLimitError(rlShow.retryAfterSec);
      }
      const body = method === 'POST' ? await parseJsonBody(req) : {};
      const recordId = toInt(body[cfg.primaryKey] ?? url.searchParams.get(cfg.primaryKey));
      if (!recordId) {
        return jsonError(`Vui lòng truyền ${cfg.primaryKey}`, 422);
      }

      const item = await delegate.findUnique({
        where: { [cfg.primaryKey]: recordId },
        ...(cfg.include ? { include: cfg.include } : {}),
      });
      if (!item) {
        return jsonError(`Không tìm thấy ${cfg.label}`, 404);
      }

      return jsonOk(normalizeRecordOutput(resource, item), `Lấy chi tiết ${cfg.label} thành công`);
    }

    // Mutations require admin auth (except logged-in customers creating a pending deposit)
    if (LOCKED_RBAC_RESOURCES.has(resource)) {
      return jsonError(
        'Tính năng phân quyền đã bị vô hiệu hóa để bảo mật. Không tài khoản nào có thể chỉnh sửa vai trò hoặc quyền Admin.',
        403,
      );
    }
    const isCustomerDepositCreate =
      resource === 'nap-tien' &&
      ((!action && method === 'POST') || (action === 'them' && method === 'POST'));
    const auth = isCustomerDepositCreate ? await requireAuth(req) : await requireAdminAuth(req);
    if (auth.error || !auth.user) return auth.error;

    const body = await parseJsonBody(req);

    // 3. STORE: POST /api/{resource} or POST /api/{resource}/them
    if ((!action && method === 'POST') || (action === 'them' && method === 'POST')) {
      const data = buildPayload(cfg, body, false);
      if (isCustomerDepositCreate && !auth.isAdminVerified) {
        const ip = getClientIp(req);
        const rlDepUser = checkRateLimit(`dep-u:${auth.user.id_nguoi_dung}`, 10, 5 * 60_000);
        if (!rlDepUser.allowed) return rateLimitError(rlDepUser.retryAfterSec);
        const rlDepIp = checkRateLimit(`dep-ip:${ip}`, 20, 5 * 60_000);
        if (!rlDepIp.allowed) return rateLimitError(rlDepIp.retryAfterSec);

        // Always enforce user ownership, pending state, and safe server-generated deposit code/memo
        data.id_nguoi_dung = auth.user.id_nguoi_dung;
        data.trang_thai = 'cho_xu_ly';
        data.ma_giao_dich = `NAP${formatCodeTimestamp(new Date())}${crypto.randomInt(10, 100)}`;
        data.noi_dung_chuyen_khoan = `SHOPACC ${auth.user.ten_dang_nhap}`;
      }

      // Resource-specific create hooks
      if (resource === 'tro-choi') {
        if (!data.slug && data.ten_tro_choi) {
          data.slug = slugify(String(data.ten_tro_choi));
        }
      } else if (resource === 'danh-muc') {
        if (!data.id_danh_muc_cha || data.id_danh_muc_cha === 0) {
          data.id_danh_muc_cha = null;
        }
        if (!data.slug && data.ten_danh_muc) {
          const baseSlug = slugify(String(data.ten_danh_muc));
          const dup = await prisma.danhMuc.findUnique({ where: { slug: baseSlug } });
          data.slug = dup ? `${baseSlug}-${Date.now()}` : baseSlug;
        }
      } else if (resource === 'san-pham') {
        if (!data.slug && data.ten_san_pham) {
          data.slug = `${slugify(String(data.ten_san_pham))}-${Date.now()}`;
        }
        data.gia_ban = data.gia_ban ?? 0;
        data.gia_goc = data.gia_goc ?? 0;
        data.so_luong_ton = data.so_luong_ton ?? 0;
        data.loai_san_pham = data.loai_san_pham || 'tai_khoan';
        data.trang_thai = data.trang_thai || 'dang_ban';
        data.noi_bat = toBool(body.noi_bat, false);
        data.thu_tu = data.thu_tu ?? 0;
      } else if (resource === 'tai-khoan-game') {
        if (data.ten_dang_nhap_ma_hoa) {
          data.ten_dang_nhap_ma_hoa = encryptString(String(data.ten_dang_nhap_ma_hoa));
        }
        if (data.mat_khau_ma_hoa) {
          data.mat_khau_ma_hoa = encryptString(String(data.mat_khau_ma_hoa));
        }
        data.gia_nhap = data.gia_nhap ?? 0;
        data.trang_thai = data.trang_thai || 'trong_kho';
      } else if (resource === 'nguoi-dung') {
        if (!data.mat_khau) return jsonError('Vui lòng nhập mật khẩu (tối thiểu 6 ký tự)', 422);
        data.mat_khau = await hashPassword(String(data.mat_khau));
        data.trang_thai = data.trang_thai || 'hoat_dong';
      } else if (resource === 'nap-tien') {
        const depositAmount = toNumber(data.so_tien);
        if (!Number.isFinite(depositAmount) || depositAmount < 2000) {
          return jsonError('Số tiền nạp tối thiểu là 2.000đ. Không thể tạo lệnh nạp dưới 2.000đ hoặc số âm.', 422);
        }
        data.so_tien = depositAmount;
        if (!data.ma_giao_dich) {
          data.ma_giao_dich = `NAP${formatCodeTimestamp(new Date())}${Math.floor(10 + Math.random() * 90)}`;
        }
      } else if (resource === 'don-hang') {
        if (!data.ma_don_hang) {
          data.ma_don_hang = `DH${formatCodeTimestamp(new Date())}${Math.floor(10 + Math.random() * 90)}`;
        }
      } else if (resource === 'nhan-san-pham') {
        if (!data.slug && data.ten_nhan) {
          data.slug = slugify(String(data.ten_nhan));
        }
      }

      let created = await delegate.create({
        data,
        ...(cfg.include ? { include: cfg.include } : {}),
      });

      // Post-create side effects
      if (resource === 'san-pham') {
        const spId = Number(created.id_san_pham);
        let needReload = false;

        if (body.duong_dan_anh && String(body.duong_dan_anh).trim()) {
          await prisma.anhSanPham.create({
            data: {
              id_san_pham: spId,
              duong_dan_anh: String(body.duong_dan_anh).trim(),
              mo_ta_anh: String(created.ten_san_pham || 'Ảnh sản phẩm'),
              anh_dai_dien: true,
              thu_tu: 1,
            },
          });
          needReload = true;
        }

        if ('noi_dung_thong_tin' in body && body.noi_dung_thong_tin !== undefined) {
          await syncSanPhamThuocTinh(spId, String(body.noi_dung_thong_tin || ''));
          needReload = true;
        }

        if (needReload) {
          created = (await delegate.findUnique({
            where: { id_san_pham: spId },
            include: cfg.include,
          })) as Record<string, unknown>;
        }
      } else if (resource === 'tai-khoan-game' && created.id_san_pham) {
        await syncSanPhamStockAndStatus(Number(created.id_san_pham));
      } else if (resource === 'nguoi-dung') {
        const userId = Number(created.id_nguoi_dung);
        const soDu = body.so_du !== undefined && body.so_du !== '' ? Math.max(0, toNumber(body.so_du, 0)) : 0;
        const uname = String(created.ten_dang_nhap || 'User');

        await prisma.hoSoNguoiDung.upsert({
          where: { id_nguoi_dung: userId },
          update: {},
          create: {
            id_nguoi_dung: userId,
            ho_ten: uname,
            anh_dai_dien: `https://ui-avatars.com/api/?name=${encodeURIComponent(uname)}&background=ff6b35&color=fff&bold=true`,
          },
        });

        const vi = await prisma.viTien.upsert({
          where: { id_nguoi_dung: userId },
          update: { so_du: soDu },
          create: {
            id_nguoi_dung: userId,
            so_du: soDu,
            trang_thai: 'hoat_dong',
          },
        });

        if (soDu > 0) {
          const now = new Date();
          await prisma.giaoDichVi.create({
            data: {
              id_vi_tien: vi.id_vi_tien,
              loai_giao_dich: 'dieu_chinh',
              so_tien: soDu,
              so_du_truoc: 0,
              so_du_sau: soDu,
              ma_tham_chieu: `ADJ-${formatCodeTimestamp(now)}`,
              mo_ta: 'Admin khởi tạo số dư khi tạo người dùng',
              trang_thai: 'thanh_cong',
              ngay_tao: now,
            },
          });
        }

        created = (await delegate.findUnique({
          where: { id_nguoi_dung: userId },
          include: cfg.include,
        })) as Record<string, unknown>;
      }

      forgetCache(HOME_CACHE_KEY);
      return jsonOk(normalizeRecordOutput(resource, created), `Thêm ${cfg.label} thành công`, 201);
    }

    // 4. UPDATE: PUT /api/{resource} or PUT|PATCH|POST /api/{resource}/cap-nhat
    if (
      (!action && (method === 'PUT' || method === 'PATCH')) ||
      (action === 'cap-nhat' && ['PUT', 'PATCH', 'POST'].includes(method))
    ) {
      const recordId = toInt(body[cfg.primaryKey] ?? url.searchParams.get(cfg.primaryKey));
      if (!recordId) {
        return jsonError(`Vui lòng truyền ${cfg.primaryKey}`, 422);
      }

      const existing = await delegate.findUnique({
        where: { [cfg.primaryKey]: recordId },
      });
      if (!existing) {
        return jsonError(`Không tìm thấy ${cfg.label}`, 404);
      }

      const data = buildPayload(cfg, body, true);

      // Resource-specific update hooks
      if (resource === 'danh-muc' && 'id_danh_muc_cha' in body) {
        const parentId = toInt(body.id_danh_muc_cha);
        if (!parentId || parentId === 0) {
          data.id_danh_muc_cha = null;
        } else if (parentId !== recordId) {
          data.id_danh_muc_cha = parentId;
        } else {
          delete data.id_danh_muc_cha;
        }
      } else if (resource === 'tai-khoan-game') {
        if (body.ten_dang_nhap_ma_hoa && String(body.ten_dang_nhap_ma_hoa).trim()) {
          data.ten_dang_nhap_ma_hoa = encryptString(String(body.ten_dang_nhap_ma_hoa));
        } else {
          delete data.ten_dang_nhap_ma_hoa;
        }
        if (body.mat_khau_ma_hoa && String(body.mat_khau_ma_hoa).trim()) {
          data.mat_khau_ma_hoa = encryptString(String(body.mat_khau_ma_hoa));
        } else {
          delete data.mat_khau_ma_hoa;
        }
      } else if (resource === 'nguoi-dung') {
        if (body.mat_khau && String(body.mat_khau).trim()) {
          data.mat_khau = await hashPassword(String(body.mat_khau));
        } else {
          delete data.mat_khau;
        }
      }

      let updated = await delegate.update({
        where: { [cfg.primaryKey]: recordId },
        data,
        ...(cfg.include ? { include: cfg.include } : {}),
      });

      // Post-update side effects
      if (resource === 'san-pham') {
        let needReload = false;

        if (body.duong_dan_anh && String(body.duong_dan_anh).trim()) {
          const existingImg = await prisma.anhSanPham.findFirst({
            where: { id_san_pham: recordId },
            orderBy: [{ anh_dai_dien: 'desc' }, { thu_tu: 'asc' }],
          });
          if (existingImg) {
            await prisma.anhSanPham.update({
              where: { id_anh_san_pham: existingImg.id_anh_san_pham },
              data: { duong_dan_anh: String(body.duong_dan_anh).trim(), anh_dai_dien: true },
            });
          } else {
            await prisma.anhSanPham.create({
              data: {
                id_san_pham: recordId,
                duong_dan_anh: String(body.duong_dan_anh).trim(),
                mo_ta_anh: String(updated.ten_san_pham || 'Ảnh sản phẩm'),
                anh_dai_dien: true,
                thu_tu: 1,
              },
            });
          }
          needReload = true;
        }

        if ('noi_dung_thong_tin' in body && body.noi_dung_thong_tin !== undefined) {
          await syncSanPhamThuocTinh(recordId, String(body.noi_dung_thong_tin || ''));
          needReload = true;
        }

        if (needReload) {
          updated = (await delegate.findUnique({
            where: { id_san_pham: recordId },
            include: cfg.include,
          })) as Record<string, unknown>;
        }
      } else if (resource === 'tai-khoan-game') {
        const oldSpId = toInt(existing.id_san_pham);
        const newSpId = toInt(updated.id_san_pham);
        if (oldSpId) await syncSanPhamStockAndStatus(oldSpId);
        if (newSpId && newSpId !== oldSpId) await syncSanPhamStockAndStatus(newSpId);
      } else if (
        resource === 'nguoi-dung' &&
        'so_du' in body &&
        body.so_du !== '' &&
        body.so_du !== null &&
        body.so_du !== undefined
      ) {
        const soDuMoi = Math.max(0, toNumber(body.so_du, 0));
        await prisma.$transaction(async (tx) => {
          let vi = await tx.viTien.findUnique({ where: { id_nguoi_dung: recordId } });
          if (!vi) {
            vi = await tx.viTien.create({
              data: { id_nguoi_dung: recordId, so_du: 0, trang_thai: 'hoat_dong' },
            });
          }
          const soDuTruoc = toNumber(vi.so_du);
          if (Math.abs(soDuMoi - soDuTruoc) >= 0.01) {
            const now = new Date();
            await tx.viTien.update({
              where: { id_vi_tien: vi.id_vi_tien },
              data: { so_du: soDuMoi },
            });
            await tx.giaoDichVi.create({
              data: {
                id_vi_tien: vi.id_vi_tien,
                loai_giao_dich: 'dieu_chinh',
                so_tien: Math.abs(soDuMoi - soDuTruoc),
                so_du_truoc: soDuTruoc,
                so_du_sau: soDuMoi,
                ma_tham_chieu: `ADJ-${formatCodeTimestamp(now)}`,
                mo_ta: 'Admin chỉnh sửa số dư tại Quản lý Người dùng',
                trang_thai: 'thanh_cong',
                ngay_tao: now,
              },
            });
          }
        });
        updated = (await delegate.findUnique({
          where: { id_nguoi_dung: recordId },
          include: cfg.include,
        })) as Record<string, unknown>;
      }

      forgetCache(HOME_CACHE_KEY);
      return jsonOk(normalizeRecordOutput(resource, updated), `Cập nhật ${cfg.label} thành công`);
    }

    // 5. DESTROY: DELETE /api/{resource} or DELETE|POST /api/{resource}/xoa
    if (
      (!action && method === 'DELETE') ||
      (action === 'xoa' && (method === 'DELETE' || method === 'POST'))
    ) {
      const recordId = toInt(body[cfg.primaryKey] ?? url.searchParams.get(cfg.primaryKey));
      if (!recordId) {
        return jsonError(`Vui lòng truyền ${cfg.primaryKey}`, 422);
      }

      const existing = await delegate.findUnique({
        where: { [cfg.primaryKey]: recordId },
      });
      if (!existing) {
        return jsonError(`Không tìm thấy ${cfg.label}`, 404);
      }

      if (resource === 'nguoi-dung' && recordId === 1) {
        return jsonError('Không thể xóa tài khoản Admin gốc của hệ thống.', 403);
      }

      if (resource === 'tai-khoan-game') {
        await deleteTaiKhoanGamePreservingOrders([recordId]);
      } else {
        await delegate.delete({
          where: { [cfg.primaryKey]: recordId },
        });
      }

      forgetCache(HOME_CACHE_KEY);
      return jsonOk(null, `Xóa ${cfg.label} thành công`);
    }

    return jsonError('Phương thức không được hỗ trợ', 405);
  } catch (err: unknown) {
    const prismaErr = err as { code?: string; meta?: { target?: string[] }; message?: string };
    if (prismaErr?.code === 'P2002') {
      const fields = prismaErr.meta?.target?.join(', ') || 'dữ liệu';
      return jsonError(`Giá trị trùng lặp (${fields}) đã tồn tại`, 422);
    }
    if (prismaErr?.code === 'P2003') {
      return jsonError('Dữ liệu liên kết không hợp lệ hoặc đang được sử dụng', 422);
    }
    return jsonError(prismaErr?.message || 'Lỗi máy chủ khi xử lý yêu cầu', 500);
  }
}
