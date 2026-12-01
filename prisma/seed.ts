import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { encryptString } from '../src/lib/crypto';

const dbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  process.env.NEON_DATABASE_URL ||
  process.env.SUPABASE_DB_URL;

if (dbUrl && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = dbUrl;
}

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

  // 3. Default Admin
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
      so_du: 5000000,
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
  const bankAcc = process.env.SEPAY_BANK_ACCOUNT || '0342211914';
  const existingBank = await prisma.taiKhoanNganHang.findFirst({
    where: { so_tai_khoan: bankAcc },
  });
  if (!existingBank) {
    await prisma.taiKhoanNganHang.create({
      data: {
        ten_ngan_hang: 'MB Bank (Ngân hàng TMCP Quân Đội)',
        ten_chu_tai_khoan: 'SHOPACC MBBANK',
        so_tai_khoan: bankAcc,
        chi_nhanh: 'Chi nhánh Hà Nội',
        trang_thai: true,
      },
    });
  }

  // 6. Seed Games, Categories, Products & In-Stock Accounts (only when product table is empty)
  const spCount = await prisma.sanPham.count();
  if (spCount === 0) {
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

    const gameVal = await prisma.troChoi.upsert({
      where: { slug: 'valorant' },
      update: {},
      create: {
        ten_tro_choi: 'Valorant (Riot)',
        slug: 'valorant',
        mo_ta: 'Acc Valorant full thông tin, nhiều bundle skin Vandal/Phantom.',
        trang_thai: 'hoat_dong',
      },
    });

    const gameGI = await prisma.troChoi.upsert({
      where: { slug: 'genshin-impact' },
      update: {},
      create: {
        ten_tro_choi: 'Genshin Impact',
        slug: 'genshin-impact',
        mo_ta: 'Acc Genshin Impact AR55+ nhiều nhân vật 5 sao giới hạn.',
        trang_thai: 'hoat_dong',
      },
    });

    const catLQ = await prisma.danhMuc.upsert({
      where: { slug: 'acc-lien-quan-vip' },
      update: {},
      create: {
        ten_danh_muc: 'Acc Liên Quân VIP',
        slug: 'acc-lien-quan-vip',
        mo_ta: 'Trắng thông tin 100%, nhiều skin SS/Hữu Hạn',
        anh_danh_muc: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
        thu_tu: 1,
        trang_thai: 'hoat_dong',
      },
    });

    const catFF = await prisma.danhMuc.upsert({
      where: { slug: 'acc-free-fire-vip' },
      update: {},
      create: {
        ten_danh_muc: 'Acc Free Fire Súng Nâng Cấp',
        slug: 'acc-free-fire-vip',
        mo_ta: 'Acc Free Fire MP40 Mãng Xà, AK Rồng Xanh, Scar Cá Mập',
        anh_danh_muc: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80',
        thu_tu: 2,
        trang_thai: 'hoat_dong',
      },
    });

    const catVal = await prisma.danhMuc.upsert({
      where: { slug: 'acc-valorant-skin' },
      update: {},
      create: {
        ten_danh_muc: 'Acc Valorant Full Thông Tin',
        slug: 'acc-valorant-skin',
        mo_ta: 'Đổi được Gmail trắng, có Kuronami, Reaver, Prime',
        anh_danh_muc: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=800&q=80',
        thu_tu: 3,
        trang_thai: 'hoat_dong',
      },
    });

    const catGI = await prisma.danhMuc.upsert({
      where: { slug: 'acc-genshin-vip' },
      update: {},
      create: {
        ten_danh_muc: 'Acc Genshin Impact AR55+',
        slug: 'acc-genshin-vip',
        mo_ta: 'Nhiều nhân vật 5 sao trấn phái, bảo hành vĩnh viễn',
        anh_danh_muc: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&w=800&q=80',
        thu_tu: 4,
        trang_thai: 'hoat_dong',
      },
    });

    const sampleProducts = [
      {
        gameId: gameLQ.id_tro_choi,
        catId: catLQ.id_danh_muc,
        name: 'Acc Liên Quân Trắng Thông Tin - 115 Tướng 280 Skin SS',
        slug: 'acc-lien-quan-115-tuong-280-skin',
        price: 250000,
        oldPrice: 350000,
        img: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
        specs: [
          ['Tướng', '115 Tướng'],
          ['Trang phục', '280 Skin (12 SS)'],
          ['Thông tin', 'Trắng 100%'],
          ['Rank', 'Cao Thủ'],
        ],
        accounts: [
          ['lq_vip_demo01', 'MatKhau@123|lq01@gmail.com|MailPass@123'],
          ['lq_vip_demo02', 'MatKhau@456|lq02@gmail.com|MailPass@456'],
          ['lq_vip_demo03', 'MatKhau@789|lq03@gmail.com|MailPass@789'],
        ],
      },
      {
        gameId: gameLQ.id_tro_choi,
        catId: catLQ.id_danh_muc,
        name: 'Random Liên Quân VIP Có Nakroth Thứ Nguyên Vệ Thần',
        slug: 'acc-lien-quan-nakroth-thu-nguyen',
        price: 450000,
        oldPrice: 650000,
        img: 'https://images.unsplash.com/photo-1560253023-3ec5d502959f?auto=format&fit=crop&w=800&q=80',
        specs: [
          ['Skin SSS', 'Nakroth Thứ Nguyên'],
          ['Ngọc', 'Full Bảng Ngọc 90'],
          ['Thông tin', 'Trắng SĐT & Gmail'],
          ['Bảo hành', '1 đổi 1'],
        ],
        accounts: [
          ['lq_sss_01', 'PassSSS@111|sss01@gmail.com|Mail@111'],
          ['lq_sss_02', 'PassSSS@222|sss02@gmail.com|Mail@222'],
        ],
      },
      {
        gameId: gameFF.id_tro_choi,
        catId: catFF.id_danh_muc,
        name: 'Acc Free Fire MP40 Mãng Xà Lv7 + AK Rồng Xanh Max',
        slug: 'acc-free-fire-mp40-mang-xa-lv7',
        price: 320000,
        oldPrice: 450000,
        img: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80',
        specs: [
          ['Súng Lv7', 'MP40 + AK Rồng Xanh'],
          ['Hành động', 'Cờ Hải Tặc'],
          ['Đăng nhập', 'Facebook / VK'],
          ['Giao dịch', 'Tự động 24/7'],
        ],
        accounts: [
          ['ff_vip_01', 'FFPass@123|ff01@gmail.com|Mail@123'],
          ['ff_vip_02', 'FFPass@456|ff02@gmail.com|Mail@456'],
          ['ff_vip_03', 'FFPass@789|ff03@gmail.com|Mail@789'],
        ],
      },
      {
        gameId: gameVal.id_tro_choi,
        catId: catVal.id_danh_muc,
        name: 'Acc Valorant Kuronami Vandal + Reaver Karambit',
        slug: 'acc-valorant-kuronami-vandal',
        price: 550000,
        oldPrice: 750000,
        img: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=800&q=80',
        specs: [
          ['Vandal', 'Kuronami + Prime'],
          ['Cận chiến', 'Reaver Karambit'],
          ['Khu vực', 'AP (Việt Nam)'],
          ['Thư gốc', 'Đổi full thông tin'],
        ],
        accounts: [
          ['val_kuronami_01', 'ValPass@123|val01@gmail.com|Mail@123'],
          ['val_kuronami_02', 'ValPass@456|val02@gmail.com|Mail@456'],
        ],
      },
      {
        gameId: gameGI.id_tro_choi,
        catId: catGI.id_danh_muc,
        name: 'Acc Genshin AR58 Raiden C2 + Trấn + Furina + Neuvillette',
        slug: 'acc-genshin-ar58-raiden-c2-furina',
        price: 680000,
        oldPrice: 900000,
        img: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&w=800&q=80',
        specs: [
          ['Hạng mạo hiểm', 'AR 58 - Server Asia'],
          ['Nhân vật 5*', 'Raiden C2, Furina, Neuvillette'],
          ['Vũ khí 5*', 'Đoạn Thảo Trường Đao'],
          ['Liên kết', 'Trắng Deadlink'],
        ],
        accounts: [
          ['gi_asia_01', 'Genshin@123|gi01@gmail.com|Mail@123'],
          ['gi_asia_02', 'Genshin@456|gi02@gmail.com|Mail@456'],
        ],
      },
    ];

    for (const item of sampleProducts) {
      const sp = await prisma.sanPham.create({
        data: {
          id_tro_choi: item.gameId,
          id_danh_muc: item.catId,
          ten_san_pham: item.name,
          slug: item.slug,
          mo_ta: 'Tài khoản trắng thông tin 100%, bàn giao tự động ngay sau khi thanh toán.',
          gia_ban: item.price,
          gia_goc: item.oldPrice,
          so_luong_ton: item.accounts.length,
          loai_san_pham: 'tai_khoan',
          trang_thai: 'dang_ban',
          noi_bat: true,
          anh_san_pham: {
            create: [
              {
                duong_dan_anh: item.img,
                mo_ta_anh: item.name,
                anh_dai_dien: true,
                thu_tu: 1,
              },
            ],
          },
        },
      });

      for (const [attrName, attrVal] of item.specs) {
        const attr = await prisma.thuocTinhSanPham.create({
          data: {
            id_san_pham: sp.id_san_pham,
            ten_thuoc_tinh: attrName,
            kieu_du_lieu: 'chuoi',
          },
        });
        await prisma.giaTriThuocTinh.create({
          data: {
            id_thuoc_tinh_san_pham: attr.id_thuoc_tinh_san_pham,
            gia_tri: attrVal,
          },
        });
      }

      for (const [u, p] of item.accounts) {
        await prisma.taiKhoanGame.create({
          data: {
            id_san_pham: sp.id_san_pham,
            ten_dang_nhap_ma_hoa: encryptString(u),
            mat_khau_ma_hoa: encryptString(p),
            gia_nhap: Math.round(item.price * 0.7),
            ghi_chu: 'Tài khoản sẵn sàng bàn giao tự động',
            trang_thai: 'trong_kho',
          },
        });
      }
    }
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
