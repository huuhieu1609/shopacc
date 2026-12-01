import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ShopAcc PostgreSQL database...');

  // 1. Roles
  const rolesData = [
    { ten_vai_tro: 'Admin', mo_ta: 'Quản trị viên toàn quyền hệ thống Shop Acc' },
    { ten_vai_tro: 'NhanVien', mo_ta: 'Nhân viên hỗ trợ khách hàng, xử lý đơn hàng và bảo hành' },
    { ten_vai_tro: 'KhachHang', mo_ta: 'Khách hàng mua tài khoản game trên hệ thống' },
    { ten_vai_tro: 'DaiLy', mo_ta: 'Đại lý / Cộng tác viên được hưởng chiết khấu đặc biệt' },
  ];

  const roles: Record<string, { id_vai_tro: number }> = {};
  for (const r of rolesData) {
    roles[r.ten_vai_tro] = await prisma.vaiTro.upsert({
      where: { ten_vai_tro: r.ten_vai_tro },
      update: {},
      create: r,
    });
  }

  // 2. Permissions
  const permissionsData = [
    { ten_quyen_han: 'Quản lý người dùng', ma_quyen_han: 'quan_ly_nguoi_dung', mo_ta: 'Thêm, sửa, khóa tài khoản người dùng' },
    { ten_quyen_han: 'Quản lý sản phẩm', ma_quyen_han: 'quan_ly_san_pham', mo_ta: 'Quản lý game, danh mục, sản phẩm' },
    { ten_quyen_han: 'Quản lý kho tài khoản', ma_quyen_han: 'quan_ly_kho_acc', mo_ta: 'Nhập kho, kiểm tra thông tin tài khoản game' },
    { ten_quyen_han: 'Quản lý đơn hàng', ma_quyen_han: 'quan_ly_don_hang', mo_ta: 'Xem và cập nhật trạng thái đơn hàng' },
    { ten_quyen_han: 'Quản lý bảo hành', ma_quyen_han: 'quan_ly_bao_hanh', mo_ta: 'Xử lý yêu cầu bảo hành và hoàn tiền' },
    { ten_quyen_han: 'Quản lý tài chính', ma_quyen_han: 'quan_ly_tai_chinh', mo_ta: 'Duyệt nạp tiền, quản lý ví và giao dịch' },
    { ten_quyen_han: 'Quản lý khuyến mãi', ma_quyen_han: 'quan_ly_khuyen_mai', mo_ta: 'Tạo mã giảm giá và chương trình khuyến mãi' },
    { ten_quyen_han: 'Xem báo cáo doanh thu', ma_quyen_han: 'xem_bao_cao', mo_ta: 'Xem thống kê doanh thu, lợi nhuận' },
  ];

  for (const p of permissionsData) {
    const perm = await prisma.quyenHan.upsert({
      where: { ma_quyen_han: p.ma_quyen_han },
      update: {},
      create: p,
    });

    await prisma.vaiTroQuyenHan.upsert({
      where: {
        id_vai_tro_id_quyen_han: {
          id_vai_tro: roles.Admin.id_vai_tro,
          id_quyen_han: perm.id_quyen_han,
        },
      },
      update: {},
      create: {
        id_vai_tro: roles.Admin.id_vai_tro,
        id_quyen_han: perm.id_quyen_han,
      },
    });
  }

  // 3. Default Admin & Sample Customer
  const adminPassword = await bcrypt.hash('Admin@123456', 10);
  const adminUser = await prisma.nguoiDung.upsert({
    where: { ten_dang_nhap: 'admin' },
    update: {},
    create: {
      ten_dang_nhap: 'admin',
      email: 'admin@shopacc.vn',
      mat_khau: adminPassword,
      so_dien_thoai: '0901234567',
      trang_thai: 'hoat_dong',
    },
  });

  await prisma.hoSoNguoiDung.upsert({
    where: { id_nguoi_dung: adminUser.id_nguoi_dung },
    update: {},
    create: {
      id_nguoi_dung: adminUser.id_nguoi_dung,
      ho_ten: 'Quản Trị Viên',
      anh_dai_dien: 'https://ui-avatars.com/api/?name=Admin&background=ff6b35&color=fff&bold=true',
    },
  });

  await prisma.viTien.upsert({
    where: { id_nguoi_dung: adminUser.id_nguoi_dung },
    update: {},
    create: {
      id_nguoi_dung: adminUser.id_nguoi_dung,
      so_du: 0,
      trang_thai: 'hoat_dong',
    },
  });

  await prisma.nguoiDungVaiTro.upsert({
    where: {
      id_nguoi_dung_id_vai_tro: {
        id_nguoi_dung: adminUser.id_nguoi_dung,
        id_vai_tro: roles.Admin.id_vai_tro,
      },
    },
    update: {},
    create: {
      id_nguoi_dung: adminUser.id_nguoi_dung,
      id_vai_tro: roles.Admin.id_vai_tro,
    },
  });

  // 4. Payment methods
  const paymentMethods = [
    {
      ten_phuong_thuc: 'Ví ShopAcc (Số dư tài khoản)',
      ma_phuong_thuc: 'vi_noi_bo',
      mo_ta: 'Thanh toán tức thì bằng số dư ví trên hệ thống, nhận acc sau 1 giây.',
      trang_thai: true,
    },
    {
      ten_phuong_thuc: 'Chuyển khoản Ngân hàng (VietQR)',
      ma_phuong_thuc: 'chuyen_khoan_ngan_hang',
      mo_ta: 'Quét mã QR chuyển khoản 24/7, tự động cộng tiền sau 30 giây.',
      trang_thai: true,
    },
    {
      ten_phuong_thuc: 'Ví điện tử MoMo',
      ma_phuong_thuc: 'momo',
      mo_ta: 'Thanh toán qua ví điện tử MoMo nhanh chóng.',
      trang_thai: true,
    },
  ];

  for (const pm of paymentMethods) {
    await prisma.phuongThucThanhToan.upsert({
      where: { ma_phuong_thuc: pm.ma_phuong_thuc },
      update: {},
      create: pm,
    });
  }

  // 5. Default Bank Account
  const existingBank = await prisma.taiKhoanNganHang.findFirst({
    where: { so_tai_khoan: process.env.SEPAY_BANK_ACCOUNT || '0342211914' },
  });
  if (!existingBank) {
    await prisma.taiKhoanNganHang.create({
      data: {
        ten_ngan_hang: 'MB Bank (Ngân hàng TMCP Quân Đội)',
        ten_chu_tai_khoan: 'SHOPACC MBBANK',
        so_tai_khoan: process.env.SEPAY_BANK_ACCOUNT || '0342211914',
        chi_nhanh: 'Chi nhánh Hà Nội',
        trang_thai: true,
      },
    });
  }

  // 6. Sample Games & Categories
  const gameLQ = await prisma.troChoi.upsert({
    where: { slug: 'lien-quan-mobile' },
    update: {},
    create: {
      ten_tro_choi: 'Liên Quân Mobile',
      slug: 'lien-quan-mobile',
      mo_ta: 'Kho tài khoản Liên Quân Mobile trắng thông tin, nhiều skin SS/SSS.',
      trang_thai: 'hoat_dong',
    },
  });

  const gameFF = await prisma.troChoi.upsert({
    where: { slug: 'free-fire' },
    update: {},
    create: {
      ten_tro_choi: 'Free Fire',
      slug: 'free-fire',
      mo_ta: 'Tài khoản Free Fire VIP súng nâng cấp, đồ hiếm.',
      trang_thai: 'hoat_dong',
    },
  });

  const catLQ = await prisma.danhMuc.upsert({
    where: { slug: 'acc-lien-quan-vip' },
    update: {},
    create: {
      ten_danh_muc: 'Acc Liên Quân VIP',
      slug: 'acc-lien-quan-vip',
      mo_ta: 'Tài khoản Liên Quân trắng thông tin, giao tự động 24/7',
      anh_danh_muc: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
      thu_tu: 1,
      trang_thai: 'hoat_dong',
    },
  });

  const catFF = await prisma.danhMuc.upsert({
    where: { slug: 'acc-free-fire-vip' },
    update: {},
    create: {
      ten_danh_muc: 'Acc Free Fire VIP',
      slug: 'acc-free-fire-vip',
      mo_ta: 'Tài khoản Free Fire nhiều skin súng nâng cấp',
      anh_danh_muc: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80',
      thu_tu: 2,
      trang_thai: 'hoat_dong',
    },
  });

  // 7. Sample Products (only if table is empty)
  const spCount = await prisma.sanPham.count();
  if (spCount === 0) {
    await prisma.sanPham.create({
      data: {
        id_tro_choi: gameLQ.id_tro_choi,
        id_danh_muc: catLQ.id_danh_muc,
        ten_san_pham: 'Acc Liên Quân Trắng Thông Tin - 100+ Tướng 250+ Skin',
        slug: 'acc-lien-quan-trang-thong-tin-vip-01',
        mo_ta: 'Trắng thông tin 100%, đổi mật khẩu ngay sau khi mua.',
        gia_ban: 250000,
        gia_goc: 350000,
        so_luong_ton: 0,
        loai_san_pham: 'tai_khoan',
        trang_thai: 'dang_ban',
        noi_bat: true,
        anh_san_pham: {
          create: [
            {
              duong_dan_anh: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
              mo_ta_anh: 'Ảnh đại diện',
              anh_dai_dien: true,
              thu_tu: 1,
            },
          ],
        },
      },
    });

    await prisma.sanPham.create({
      data: {
        id_tro_choi: gameFF.id_tro_choi,
        id_danh_muc: catFF.id_danh_muc,
        ten_san_pham: 'Acc Free Fire MP40 Mãng Xà Lv7 + AK Rồng Xanh',
        slug: 'acc-free-fire-mp40-mang-xa-lv7',
        mo_ta: 'Bảo hành đầy đủ, bàn giao tự động 24/7.',
        gia_ban: 180000,
        gia_goc: 250000,
        so_luong_ton: 0,
        loai_san_pham: 'tai_khoan',
        trang_thai: 'dang_ban',
        noi_bat: true,
        anh_san_pham: {
          create: [
            {
              duong_dan_anh: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80',
              mo_ta_anh: 'Ảnh đại diện',
              anh_dai_dien: true,
              thu_tu: 1,
            },
          ],
        },
      },
    });
  }

  console.log('Seed completed! Default admin: admin / Admin@123456');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
