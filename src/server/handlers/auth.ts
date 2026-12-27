import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import {
  buildSessionDevice,
  formatUser,
  getClientIp,
  requireAuth,
  verifyAdminAccessCode,
} from '@/lib/auth';
import { generateRandomToken, hashPassword, sha256, verifyPassword } from '@/lib/crypto';
import { jsonError, jsonOk, parseJsonBody } from '@/lib/helpers';
import { sendPasswordResetEmail } from '@/lib/mailer';
import { checkRateLimit, rateLimitError, resetRateLimit } from '@/lib/rateLimit';
import { getSiteConfigData } from '@/lib/siteConfig';

export async function handleDangNhap(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login-ip:${ip}`, 15, 5 * 60_000);
  if (!rl.allowed) return rateLimitError(rl.retryAfterSec);

  const body = await parseJsonBody(req);
  const login = String(body.ten_dang_nhap || body.email || body.login || '').trim();
  const matKhau = String(body.mat_khau || '');

  if (!login || !matKhau) {
    return jsonError('Vui lòng nhập đầy đủ tên đăng nhập hoặc email và mật khẩu', 422);
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      OR: [
        { ten_dang_nhap: { equals: login, mode: 'insensitive' } },
        { email: { equals: login, mode: 'insensitive' } },
      ],
    },
    include: {
      ho_so: true,
      vi_tien: true,
      nguoi_dung_vai_tro: {
        include: { vai_tro: true },
      },
    },
  });

  if (!user || !(await verifyPassword(matKhau, user.mat_khau))) {
    return jsonError('Tên đăng nhập, email hoặc mật khẩu không chính xác', 401);
  }

  if (user.trang_thai === 'bi_khoa') {
    return jsonError('Tài khoản của bạn đã bị khóa', 403);
  }

  const plainToken = generateRandomToken(30);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  await prisma.phienDangNhap.create({
    data: {
      id_nguoi_dung: user.id_nguoi_dung,
      ma_token: sha256(plainToken),
      dia_chi_ip: getClientIp(req),
      thiet_bi: buildSessionDevice(req.headers.get('user-agent') || ''),
      het_han_luc: expiresAt,
      ngay_tao: now,
    },
  });

  return jsonOk(
    {
      token: plainToken,
      user: formatUser(user, false),
    },
    'Đăng nhập thành công',
  );
}

export async function handleAdminDangNhap(req: Request) {
  const ip = getClientIp(req);
  const rlKey = `admin-login-ip:${ip}`;
  const rl = checkRateLimit(rlKey, 5, 15 * 60_000);
  if (!rl.allowed) return rateLimitError(rl.retryAfterSec, `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`);

  const body = await parseJsonBody(req);
  const login = String(body.ten_dang_nhap || '').trim();
  const matKhau = String(body.mat_khau || '');
  const maAdmin = String(body.ma_admin || '');

  if (!login || !matKhau || !maAdmin.trim()) {
    return jsonError('Vui lòng nhập đầy đủ tài khoản, mật khẩu và Mã Admin', 422);
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      OR: [
        { ten_dang_nhap: { equals: login, mode: 'insensitive' } },
        { email: { equals: login, mode: 'insensitive' } },
      ],
    },
    include: {
      ho_so: true,
      vi_tien: true,
      nguoi_dung_vai_tro: {
        include: { vai_tro: true },
      },
    },
  });

  const passwordValid = user ? await verifyPassword(matKhau, user.mat_khau) : false;
  const codeValid = verifyAdminAccessCode(maAdmin);

  if (!user || !passwordValid) {
    return jsonError('Tên đăng nhập hoặc mật khẩu không chính xác', 401);
  }

  if (!codeValid) {
    return jsonError('Mã Admin không chính xác. Không thể đăng nhập vào trang quản trị!', 403);
  }

  if (user.trang_thai === 'bi_khoa') {
    return jsonError('Tài khoản của bạn đã bị khóa', 403);
  }

  const formattedAdmin = formatUser(user, true);
  if (!formattedAdmin.is_admin) {
    return jsonError('Tài khoản này chưa được cấp quyền Quản trị (Admin).', 403);
  }

  const plainToken = generateRandomToken(30);
  const hashedToken = sha256(plainToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  await prisma.phienDangNhap.create({
    data: {
      id_nguoi_dung: user.id_nguoi_dung,
      ma_token: hashedToken,
      dia_chi_ip: ip,
      thiet_bi: buildSessionDevice(req.headers.get('user-agent') || '', hashedToken),
      het_han_luc: expiresAt,
      ngay_tao: now,
    },
  });
  resetRateLimit(rlKey);

  return jsonOk(
    {
      token: plainToken,
      user: formattedAdmin,
    },
    'Đăng nhập quản trị thành công',
  );
}

export async function handleDangKy(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`reg-ip:${ip}`, 5, 15 * 60_000);
  if (!rl.allowed) return rateLimitError(rl.retryAfterSec, `Bạn đã tạo quá nhiều tài khoản từ IP này. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`);

  const body = await parseJsonBody(req);
  const tenDangNhap = String(body.ten_dang_nhap || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const matKhau = String(body.mat_khau || '');
  const matKhauConfirm =
    body.mat_khau_confirmation !== undefined ? String(body.mat_khau_confirmation) : undefined;
  const hoTen = String(body.ho_ten || '').trim();
  const soDienThoai = String(body.so_dien_thoai || '').trim();

  if (!hoTen || hoTen.length < 2) {
    return jsonError('Vui lòng nhập đầy đủ họ và tên (ít nhất 2 ký tự)', 422);
  }
  if (!tenDangNhap || tenDangNhap.length < 3) {
    return jsonError('Tên đăng nhập phải có ít nhất 3 ký tự', 422);
  }
  if (!/^\d{10}$/.test(soDienThoai)) {
    return jsonError('Số điện thoại phải là số và đủ 10 chữ số', 422);
  }
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return jsonError('Email không hợp lệ', 422);
  }
  if (!matKhau || matKhau.length < 6) {
    return jsonError('Mật khẩu phải có ít nhất 6 ký tự', 422);
  }
  if (!matKhauConfirm || matKhau !== matKhauConfirm) {
    return jsonError('Xác nhận mật khẩu không khớp', 422);
  }

  const existing = await prisma.nguoiDung.findFirst({
    where: {
      OR: [
        { ten_dang_nhap: { equals: tenDangNhap, mode: 'insensitive' } },
        { email: { equals: email, mode: 'insensitive' } },
      ],
    },
  });

  if (existing) {
    if (existing.ten_dang_nhap.toLowerCase() === tenDangNhap.toLowerCase()) {
      return jsonError('Tên đăng nhập đã tồn tại', 422);
    }
    return jsonError('Email đã được sử dụng', 422);
  }

  const hashedPassword = await hashPassword(matKhau);
  const plainToken = generateRandomToken(30);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const ua = req.headers.get('user-agent') || '';

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.nguoiDung.create({
      data: {
        ten_dang_nhap: tenDangNhap,
        email,
        mat_khau: hashedPassword,
        so_dien_thoai: soDienThoai,
        trang_thai: 'hoat_dong',
      },
    });

    await tx.hoSoNguoiDung.create({
      data: {
        id_nguoi_dung: created.id_nguoi_dung,
        ho_ten: hoTen,
        anh_dai_dien: `https://ui-avatars.com/api/?name=${encodeURIComponent(hoTen)}&background=ff6b35&color=fff&bold=true`,
      },
    });

    await tx.viTien.create({
      data: {
        id_nguoi_dung: created.id_nguoi_dung,
        so_du: 0,
        trang_thai: 'hoat_dong',
      },
    });

    const customerRole = await tx.vaiTro.findUnique({
      where: { ten_vai_tro: 'KhachHang' },
    });
    if (customerRole) {
      await tx.nguoiDungVaiTro.create({
        data: {
          id_nguoi_dung: created.id_nguoi_dung,
          id_vai_tro: customerRole.id_vai_tro,
        },
      });
    }

    await tx.phienDangNhap.create({
      data: {
        id_nguoi_dung: created.id_nguoi_dung,
        ma_token: sha256(plainToken),
        dia_chi_ip: ip,
        thiet_bi: buildSessionDevice(ua),
        het_han_luc: expiresAt,
        ngay_tao: now,
      },
    });

    return tx.nguoiDung.findUniqueOrThrow({
      where: { id_nguoi_dung: created.id_nguoi_dung },
      include: {
        ho_so: true,
        vi_tien: true,
        nguoi_dung_vai_tro: {
          include: { vai_tro: true },
        },
      },
    });
  });

  return jsonOk(
    {
      token: plainToken,
      user: formatUser(user),
    },
    'Đăng ký tài khoản thành công',
    201,
  );
}

export async function handleDangXuat(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  if (auth.session) {
    await prisma.phienDangNhap.delete({
      where: { id_phien_dang_nhap: auth.session.id_phien_dang_nhap },
    });
  }

  return jsonOk(null, 'Đăng xuất thành công');
}

export async function handleThongTin(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  return jsonOk(formatUser(auth.user, auth.isAdminVerified), 'Lấy thông tin người dùng thành công');
}

export async function handleQuenMatKhau(req: Request) {
  const ip = getClientIp(req);
  const rlIp = checkRateLimit(`otp-req-ip:${ip}`, 5, 15 * 60_000);
  if (!rlIp.allowed) return rateLimitError(rlIp.retryAfterSec);

  const body = await parseJsonBody(req);
  const email = String(body.email || '').trim().toLowerCase();

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return jsonError('Vui lòng nhập địa chỉ email hợp lệ', 422);
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      email: { equals: email, mode: 'insensitive' },
    },
    include: {
      nguoi_dung_vai_tro: { include: { vai_tro: true } },
    },
  });

  if (!user) {
    return jsonError('Không tìm thấy tài khoản nào đăng ký với email này', 404);
  }

  // Never allow resetting Admin/Staff passwords through public email OTP
  const isStaffOrAdmin = (user.nguoi_dung_vai_tro || []).some((r) => {
    const n = (r.vai_tro?.ten_vai_tro || '').trim().toLowerCase();
    return n.includes('admin') || n.includes('quan_tri') || n.includes('nhan') || n === 'staff';
  });
  if (isStaffOrAdmin) {
    return jsonError('Tài khoản Quản trị không hỗ trợ đặt lại mật khẩu qua OTP công khai.', 403);
  }

  if (user.trang_thai === 'bi_khoa') {
    return jsonError('Tài khoản của bạn đã bị khóa', 403);
  }

  const now = new Date();
  const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
  const recentCode = await prisma.maDatLaiMatKhau.findFirst({
    where: {
      id_nguoi_dung: user.id_nguoi_dung,
      da_su_dung: false,
      ngay_tao: { gte: oneMinuteAgo },
    },
    orderBy: { id_ma_dat_lai_mat_khau: 'desc' },
  });

  if (recentCode) {
    return jsonError('Vui lòng đợi ít nhất 60 giây trước khi yêu cầu gửi lại mã mới', 429);
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

  await prisma.maDatLaiMatKhau.updateMany({
    where: {
      id_nguoi_dung: user.id_nguoi_dung,
      da_su_dung: false,
    },
    data: { da_su_dung: true },
  });

  const record = await prisma.maDatLaiMatKhau.create({
    data: {
      id_nguoi_dung: user.id_nguoi_dung,
      ma_xac_thuc: sha256(otpCode),
      het_han_luc: expiresAt,
      da_su_dung: false,
      ngay_tao: now,
    },
  });

  try {
    const siteCfg = await getSiteConfigData();
    await sendPasswordResetEmail({
      to: user.email,
      username: user.ten_dang_nhap,
      code: otpCode,
      siteName: `${siteCfg.site_name}${siteCfg.site_suffix}`,
    });
  } catch (err) {
    await prisma.maDatLaiMatKhau.update({
      where: { id_ma_dat_lai_mat_khau: record.id_ma_dat_lai_mat_khau },
      data: { da_su_dung: true },
    });
    const msg = err instanceof Error ? err.message : 'Không thể gửi email mã xác nhận';
    return jsonError(msg, 500);
  }

  return jsonOk(
    { email: user.email, expires_in_seconds: 600 },
    'Mã xác nhận 6 số đã được gửi về email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Spam).',
  );
}

export async function handleDatLaiMatKhau(req: Request) {
  const ip = getClientIp(req);
  const rlIp = checkRateLimit(`otp-verify-ip:${ip}`, 10, 15 * 60_000);
  if (!rlIp.allowed) return rateLimitError(rlIp.retryAfterSec);

  const body = await parseJsonBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  const maXacThuc = String(body.ma_xac_thuc || body.code || '').trim();
  const matKhau = String(body.mat_khau || '');
  const matKhauConfirm =
    body.mat_khau_confirmation !== undefined ? String(body.mat_khau_confirmation) : undefined;

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return jsonError('Email không hợp lệ', 422);
  }
  if (!/^\d{6}$/.test(maXacThuc)) {
    return jsonError('Mã xác nhận phải gồm đúng 6 chữ số', 422);
  }
  if (!matKhau || matKhau.length < 6) {
    return jsonError('Mật khẩu mới phải có ít nhất 6 ký tự', 422);
  }
  if (matKhauConfirm !== undefined && matKhau !== matKhauConfirm) {
    return jsonError('Xác nhận mật khẩu mới không khớp', 422);
  }

  const rlEmail = checkRateLimit(`otp-verify-email:${email}`, 5, 15 * 60_000);
  if (!rlEmail.allowed) {
    return rateLimitError(rlEmail.retryAfterSec, 'Nhập sai mã OTP quá nhiều lần. Vui lòng yêu cầu mã mới sau 15 phút.');
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      email: { equals: email, mode: 'insensitive' },
    },
    include: {
      nguoi_dung_vai_tro: { include: { vai_tro: true } },
    },
  });

  if (!user) {
    return jsonError('Không tìm thấy tài khoản với email này', 404);
  }

  const isStaffOrAdmin = (user.nguoi_dung_vai_tro || []).some((r) => {
    const n = (r.vai_tro?.ten_vai_tro || '').trim().toLowerCase();
    return n.includes('admin') || n.includes('quan_tri') || n.includes('nhan') || n === 'staff';
  });
  if (isStaffOrAdmin) {
    return jsonError('Tài khoản Quản trị không hỗ trợ đặt lại mật khẩu qua OTP công khai.', 403);
  }

  const now = new Date();
  const tokenRecord = await prisma.maDatLaiMatKhau.findFirst({
    where: {
      id_nguoi_dung: user.id_nguoi_dung,
      ma_xac_thuc: sha256(maXacThuc),
      da_su_dung: false,
      het_han_luc: { gt: now },
    },
    orderBy: { id_ma_dat_lai_mat_khau: 'desc' },
  });

  if (!tokenRecord) {
    if (rlEmail.remaining === 0) {
      await prisma.maDatLaiMatKhau.updateMany({
        where: { id_nguoi_dung: user.id_nguoi_dung, da_su_dung: false },
        data: { da_su_dung: true },
      });
    }
    return jsonError('Mã xác nhận không chính xác hoặc đã hết hạn', 422);
  }
  resetRateLimit(`otp-verify-email:${email}`);

  const hashedPassword = await hashPassword(matKhau);

  await prisma.$transaction(async (tx) => {
    await tx.nguoiDung.update({
      where: { id_nguoi_dung: user.id_nguoi_dung },
      data: { mat_khau: hashedPassword },
    });

    await tx.maDatLaiMatKhau.update({
      where: { id_ma_dat_lai_mat_khau: tokenRecord.id_ma_dat_lai_mat_khau },
      data: { da_su_dung: true },
    });

    await tx.phienDangNhap.deleteMany({
      where: { id_nguoi_dung: user.id_nguoi_dung },
    });
  });

  return jsonOk(null, 'Đổi mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.');
}

export async function handleDoiMatKhau(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const rl = checkRateLimit(`pwd-change-u:${auth.user.id_nguoi_dung}`, 10, 15 * 60_000);
  if (!rl.allowed) return rateLimitError(rl.retryAfterSec);

  const body = await parseJsonBody(req);
  const matKhauCu = String(body.mat_khau_cu || '');
  const matKhauMoi = String(body.mat_khau_moi || '');
  const matKhauMoiConfirm =
    body.mat_khau_moi_confirmation !== undefined
      ? String(body.mat_khau_moi_confirmation)
      : undefined;

  if (!matKhauCu) {
    return jsonError('Vui lòng nhập mật khẩu hiện tại', 422);
  }
  if (!matKhauMoi || matKhauMoi.length < 6) {
    return jsonError('Mật khẩu mới phải có ít nhất 6 ký tự', 422);
  }
  if (matKhauMoiConfirm !== undefined && matKhauMoi !== matKhauMoiConfirm) {
    return jsonError('Xác nhận mật khẩu mới không khớp', 422);
  }
  if (matKhauCu === matKhauMoi) {
    return jsonError('Mật khẩu mới phải khác mật khẩu hiện tại', 422);
  }

  const currentUser = await prisma.nguoiDung.findUnique({
    where: { id_nguoi_dung: auth.user.id_nguoi_dung },
    select: { mat_khau: true },
  });
  if (!currentUser) {
    return jsonError('Không tìm thấy tài khoản người dùng', 404);
  }

  const isOldValid = await verifyPassword(matKhauCu, currentUser.mat_khau);
  if (!isOldValid) {
    return jsonError('Mật khẩu hiện tại không chính xác', 422);
  }

  const hashedPassword = await hashPassword(matKhauMoi);
  await prisma.$transaction(async (tx) => {
    await tx.nguoiDung.update({
      where: { id_nguoi_dung: auth.user!.id_nguoi_dung },
      data: { mat_khau: hashedPassword },
    });
    if (auth.session) {
      await tx.phienDangNhap.deleteMany({
        where: {
          id_nguoi_dung: auth.user!.id_nguoi_dung,
          id_phien_dang_nhap: { not: auth.session.id_phien_dang_nhap },
        },
      });
    }
  });

  return jsonOk(null, 'Đổi mật khẩu thành công!');
}
