import crypto from 'crypto';
import { prisma } from './prisma';
import { sha256 } from './crypto';
import { jsonError, toNumber } from './helpers';

const ADMIN_MARKER_RE = /\[ADM1:([0-9a-f]{32})\]/g;

function getOwnerAdminUsername(): string {
  return (process.env.SUPER_ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
}

export function isOwnerAdminAccount(user: { id_nguoi_dung: number; ten_dang_nhap: string } | null | undefined): boolean {
  if (!user) return false;
  return (
    Number(user.id_nguoi_dung) === 1 &&
    String(user.ten_dang_nhap || '').trim().toLowerCase() === getOwnerAdminUsername()
  );
}

function getAdminAccessCode(): string {
  return process.env.ADMIN_ACCESS_CODE?.trim() || 'huuhieudeptrai1609';
}

function getAdminSigningSecret(): string {
  return `${getAdminAccessCode()}:${process.env.APP_ENCRYPTION_KEY || 'shopacc-admin-sig'}`;
}

export function verifyAdminAccessCode(input: string): boolean {
  const provided = String(input || '').trim();
  if (!provided) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(getAdminAccessCode()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signAdminSessionMarker(hashedToken: string): string {
  const sig = crypto
    .createHmac('sha256', getAdminSigningSecret())
    .update(hashedToken)
    .digest('hex')
    .slice(0, 32);
  return `[ADM1:${sig}]`;
}

export function buildSessionDevice(userAgent: string, adminVerifiedHashedToken?: string): string {
  const cleanUa = String(userAgent || '').replace(ADMIN_MARKER_RE, '').trim().slice(0, 220);
  if (!adminVerifiedHashedToken) return cleanUa;
  return `${signAdminSessionMarker(adminVerifiedHashedToken)} ${cleanUa}`.trim();
}

export function isAdminSessionVerified(session: { ma_token: string; thiet_bi: string | null } | null | undefined): boolean {
  if (!session || !session.thiet_bi) return false;
  const m = session.thiet_bi.match(/^\[ADM1:([0-9a-f]{32})\]/);
  if (!m) return false;
  const expected = signAdminSessionMarker(session.ma_token).slice(6, -1);
  return crypto.timingSafeEqual(Buffer.from(m[1], 'utf8'), Buffer.from(expected, 'utf8'));
}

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

export function formatUser(user: AuthUserWithRelations, adminSessionVerified = false) {
  const roleNames = (user.nguoi_dung_vai_tro || [])
    .map((r) => r.vai_tro?.ten_vai_tro)
    .filter((name): name is string => Boolean(name));

  // SECURITY: Role/permission management is disabled. Only the single owner admin account (id=1, username='admin')
  // can hold admin privileges, regardless of any role rows in the database.
  const isOwner = isOwnerAdminAccount(user);
  const primaryRole = isOwner ? 'Admin' : 'KhachHang';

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
    vai_tro_list: isOwner ? ['Admin'] : roleNames.filter((n) => !n.toLowerCase().includes('admin')),
    has_admin_role: isOwner,
    is_admin: isOwner && adminSessionVerified,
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
    isAdminVerified: isAdminSessionVerified(session),
  };
}

export async function requireAdminAuth(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth;

  const formatted = formatUser(auth.user, auth.isAdminVerified);
  if (!formatted.is_admin) {
    return {
      error: jsonError('Bạn không có quyền truy cập', 403),
      user: null,
      session: null,
      isAdminVerified: false,
    };
  }

  return auth;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}
