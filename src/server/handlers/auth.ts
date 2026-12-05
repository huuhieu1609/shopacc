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

export async function handleDangNhap(req: Request) {
  const body = await parseJsonBody(req);
  const login = String(body.ten_dang_nhap || '').trim();
  const matKhau = String(body.mat_khau || '');

  if (!login || !matKhau) {
    return jsonError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu', 422);
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      OR: [{ ten_dang_nhap: login }, { email: login }],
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
    return jsonError('Tên đăng nhập hoặc mật khẩu không chính xác', 401);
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
  const body = await parseJsonBody(req);
  const login = String(body.ten_dang_nhap || '').trim();
  const matKhau = String(body.mat_khau || '');
  const maAdmin = String(body.ma_admin || '');

  if (!login || !matKhau || !maAdmin.trim()) {
    return jsonError('Vui lòng nhập đầy đủ tài khoản, mật khẩu và Mã Admin', 422);
  }

  const user = await prisma.nguoiDung.findFirst({
    where: {
      OR: [{ ten_dang_nhap: login }, { email: login }],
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
      dia_chi_ip: getClientIp(req),
      thiet_bi: buildSessionDevice(req.headers.get('user-agent') || '', hashedToken),
      het_han_luc: expiresAt,
      ngay_tao: now,
    },
  });

  return jsonOk(
    {
      token: plainToken,
      user: formattedAdmin,
    },
    'Đăng nhập quản trị thành công',
  );
}

export async function handleDangKy(req: Request) {
  const body = await parseJsonBody(req);
  const tenDangNhap = String(body.ten_dang_nhap || '').trim();
  const email = String(body.email || '').trim();
  const matKhau = String(body.mat_khau || '');
  const matKhauConfirm =
    body.mat_khau_confirmation !== undefined ? String(body.mat_khau_confirmation) : undefined;
  const hoTen = String(body.ho_ten || '').trim() || tenDangNhap;
  const soDienThoai = body.so_dien_thoai ? String(body.so_dien_thoai).trim() : null;

  if (!tenDangNhap || tenDangNhap.length < 3) {
    return jsonError('Tên đăng nhập phải có ít nhất 3 ký tự', 422);
  }
  if (!email || !email.includes('@')) {
    return jsonError('Email không hợp lệ', 422);
  }
  if (!matKhau || matKhau.length < 6) {
    return jsonError('Mật khẩu phải có ít nhất 6 ký tự', 422);
  }
  if (matKhauConfirm !== undefined && matKhau !== matKhauConfirm) {
    return jsonError('Xác nhận mật khẩu không khớp', 422);
  }

  const existing = await prisma.nguoiDung.findFirst({
    where: {
      OR: [{ ten_dang_nhap: tenDangNhap }, { email }],
    },
  });

  if (existing) {
    if (existing.ten_dang_nhap === tenDangNhap) {
      return jsonError('Tên đăng nhập đã tồn tại', 422);
    }
    return jsonError('Email đã được sử dụng', 422);
  }

  const hashedPassword = await hashPassword(matKhau);
  const plainToken = generateRandomToken(30);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const ip = getClientIp(req);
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
