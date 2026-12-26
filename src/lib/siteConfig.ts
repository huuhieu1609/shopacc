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
  snow_enabled: boolean;
  banners: BannerSlide[];
}

export function getDefaultSiteConfig(): SiteConfigData {
  return {
    site_name: 'ShopAcc',
    site_suffix: '.VN',
    hotline: '0901.234.567',
    email: 'support@shopacc.vn',
    notice_title: 'THÔNG BÁO QUAN TRỌNG',
    snow_enabled: false,
    notice_content: [
      'CHÀO MỪNG BẠN ĐẾN VỚI SHOPHUUHIEU — HỆ THỐNG GIAO DỊCH TỰ ĐỘNG 24/7',
      'Kho tài khoản Liên Quân & game hot chất lượng, cập nhật liên tục, giao dịch tự động và bảo mật thông tin tuyệt đối.',
      'Hỗ trợ nạp tiền: Nếu chuyển khoản chưa được cộng số dư tự động, vui lòng liên hệ Zalo 0387786443 để được kiểm tra và cộng tiền ngay.',
      'Lưu ý: Kiểm tra kỹ thông tin tài khoản, đổi mật khẩu ngay sau khi mua và liên hệ Admin nếu cần hỗ trợ xử lý sự cố.',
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

  const rawNotice = map.notice_content?.trim();
  const isLegacyDraft =
    rawNotice &&
    (rawNotice.includes('SHOPPHUUHIEU') || rawNotice.includes('để đc cộng'));

  const data: SiteConfigData = {
    site_name: map.site_name ?? defaults.site_name,
    site_suffix: map.site_suffix ?? defaults.site_suffix,
    hotline: map.hotline ?? defaults.hotline,
    email: map.email ?? defaults.email,
    notice_title: map.notice_title ?? defaults.notice_title,
    notice_content: !rawNotice || isLegacyDraft ? defaults.notice_content : map.notice_content,
    snow_enabled: map.snow_enabled === 'true' || map.snow_enabled === '1',
    banners,
  };

  setCache(SITE_CONFIG_CACHE_KEY, data, 300);
  return data;
}
