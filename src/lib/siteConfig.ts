import { prisma } from './prisma';
import { getCache, setCache, SITE_CONFIG_CACHE_KEY } from './cache';

export interface BannerSlide {
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  ctaLink: string;
}

export interface SiteConfigData {
  site_name: string;
  site_suffix: string;
  hotline: string;
  email: string;
  notice_title: string;
  notice_content: string;
  banners: BannerSlide[];
}

export function getDefaultSiteConfig(): SiteConfigData {
  return {
    site_name: 'ShopAcc',
    site_suffix: '.VN',
    hotline: '0901.234.567',
    email: 'support@shopacc.vn',
    notice_title: 'THÔNG BÁO QUAN TRỌNG',
    notice_content: [
      'Chào mừng quý khách đến với hệ thống giao dịch tài khoản tự động 24/7!',
      'Vui lòng lưu ý một số quy định quan trọng khi mua hàng và nạp tiền tại shop:',
      '1. Kiểm tra và sao lưu đầy đủ thông tin tài khoản, mật khẩu, Gmail ngay tại trang chi tiết đơn hàng sau khi thanh toán.',
      '2. Tiến hành đổi mật khẩu game, mật khẩu Gmail và cập nhật bảo mật 2 lớp ngay sau khi nhận bàn giao tài khoản.',
      '3. Khi nạp tiền qua MB Bank, vui lòng chuyển đúng số tài khoản và nội dung chuyển khoản hiển thị trên mã QR để hệ thống cộng số dư tự động.',
      '4. Shop cam kết bảo hành đúng quy định nếu tài khoản gặp lỗi từ hệ thống; mọi sự cố do khách hàng để lộ thông tin hoặc chưa đổi mật khẩu sẽ không thuộc phạm vi hỗ trợ.',
    ].join('\n'),
    banners: [
      {
        title: 'SIÊU SALE ACC LIÊN QUÂN & FREE FIRE',
        subtitle: 'Trắng thông tin 100% • Giao dịch tự động 24/7 • Bảo hành 1 đổi 1',
        image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
        ctaText: 'Mua tài khoản ngay',
        ctaLink: '/mua-tai-khoan',
      },
      {
        title: 'NẠP TIỀN VIETQR TỰ ĐỘNG 30 GIÂY',
        subtitle: 'Hỗ trợ MB Bank, Vietcombank, MoMo — Cộng tiền tức thì không cần chờ duyệt',
        image: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
        ctaText: 'Nạp tiền ngay',
        ctaLink: '/nap-tien',
      },
    ],
  };
}

export async function getSiteConfigData(): Promise<SiteConfigData> {
  const cached = getCache<SiteConfigData>(SITE_CONFIG_CACHE_KEY);
  if (cached) return cached;

  const defaults = getDefaultSiteConfig();
  const rows = await prisma.cauHinh.findMany();
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r.gia_tri !== null) {
      map[r.khoa] = r.gia_tri;
    }
  }

  let banners = defaults.banners;
  if (map.banners) {
    try {
      const parsed = JSON.parse(map.banners);
      if (Array.isArray(parsed) && parsed.length > 0) {
        banners = parsed;
      }
    } catch {
      // Fallback to default banners
    }
  }

  const data: SiteConfigData = {
    site_name: map.site_name ?? defaults.site_name,
    site_suffix: map.site_suffix ?? defaults.site_suffix,
    hotline: map.hotline ?? defaults.hotline,
    email: map.email ?? defaults.email,
    notice_title: map.notice_title ?? defaults.notice_title,
    notice_content: map.notice_content ?? defaults.notice_content,
    banners,
  };

  setCache(SITE_CONFIG_CACHE_KEY, data, 300);
  return data;
}
