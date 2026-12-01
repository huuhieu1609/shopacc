import { prisma } from './prisma';
import { sha256 } from './crypto';
import { jsonError, toNumber } from './helpers';

export interface AuthUserWithRelations {
  id_nguoi_dung: number;
  ten_dang_nhap: string;
  email: string;
  so_dien_thoai: string | null;
  trang_thai: string;
  ho_so: {
    ho_ten: string | null;
    anh_dai_dien: string | null;
  } | null;
  vi_tien: {
    id_vi_tien: number;
    so_du: unknown;
  } | null;
  nguoi_dung_vai_tro: {
    vai_tro: {
      id_vai_tro: number;
      ten_vai_tro: string;
    };
  }[];
}

export function formatUser(user: AuthUserWithRelations) {
  const roleNames = (user.nguoi_dung_vai_tro || [])
    .map((r) => r.vai_tro?.ten_vai_tro)
    .filter((name): name is string => Boolean(name));

  let isAdmin = false;
  let primaryRole = roleNames[0] || 'KhachHang';

  for (const roleName of roleNames) {
    const normalized = roleName.trim().toLowerCase();
    if (
      [
        'admin',
        'administrator',
        'quan_tri',
        'quản trị',
        'nhanvien',
        'nhan_vien',
        'nhân viên',
        'staff',
      ].includes(normalized) ||
      normalized.includes('admin')
    ) {
      isAdmin = true;
      if (normalized.includes('admin')) {
        primaryRole = roleName;
      }
    }
  }

  return {
    id_nguoi_dung: user.id_nguoi_dung,
    ten_dang_nhap: user.ten_dang_nhap,
    email: user.email,
    so_dien_thoai: user.so_dien_thoai,
    ho_ten: user.ho_so?.ho_ten || user.ten_dang_nhap,
    anh_dai_dien:
      user.ho_so?.anh_dai_dien ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(user.ten_dang_nhap)}&background=ff6b35&color=fff`,
    so_du: toNumber(user.vi_tien?.so_du, 0),
    vai_tro: primaryRole,
    vai_tro_list: roleNames,
    is_admin: isAdmin,
  };
}

export async function requireAuth(req: Request) {
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      error: jsonError('Vui lòng đăng nhập để tiếp tục (Thiếu token xác thực)', 401),
      user: null,
      session: null,
    };
  }

  const plainToken = authHeader.slice(7).trim();
  const hashedToken = sha256(plainToken);

  const session = await prisma.phienDangNhap.findFirst({
    where: {
      ma_token: hashedToken,
      OR: [{ het_han_luc: null }, { het_han_luc: { gt: new Date() } }],
    },
    include: {
      nguoi_dung: {
        include: {
          ho_so: true,
          vi_tien: true,
          nguoi_dung_vai_tro: {
            include: { vai_tro: true },
          },
        },
      },
    },
  });

  if (!session || !session.nguoi_dung) {
    return {
      error: jsonError('Phiên đăng nhập không hợp lệ hoặc đã hết hạn', 401),
      user: null,
      session: null,
    };
  }

  if (session.nguoi_dung.trang_thai === 'bi_khoa') {
    return {
      error: jsonError('Tài khoản của bạn đã bị khóa', 403),
      user: null,
      session: null,
    };
  }

  return {
    error: null,
    user: session.nguoi_dung as unknown as AuthUserWithRelations,
    session,
  };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}
