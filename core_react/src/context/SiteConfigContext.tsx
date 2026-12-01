import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api';
import { clearHomeCache, fetchHomeData } from '../services/homeCache';

export interface BannerSlide {
	title: string;
	subtitle: string;
	image: string;
	ctaText: string;
	ctaLink: string;
}

export interface SiteConfig {
	site_name: string;
	site_suffix: string;
	hotline: string;
	email: string;
	notice_title?: string;
	notice_content?: string;
	banners: BannerSlide[];
}

const SITE_CONFIG_KEY = 'shopacc_site_config_v1';

const DEFAULT_NOTICE_TITLE = 'THÔNG BÁO QUAN TRỌNG';
const DEFAULT_NOTICE_CONTENT = [
	'Chào mừng quý khách đến với hệ thống giao dịch tài khoản tự động 24/7!',
	'Vui lòng lưu ý một số quy định quan trọng khi mua hàng và nạp tiền tại shop:',
	'1. Kiểm tra và sao lưu đầy đủ thông tin tài khoản, mật khẩu, Gmail ngay tại trang chi tiết đơn hàng sau khi thanh toán.',
	'2. Tiến hành đổi mật khẩu game, mật khẩu Gmail và cập nhật bảo mật 2 lớp ngay sau khi nhận bàn giao tài khoản.',
	'3. Khi nạp tiền qua MB Bank, vui lòng chuyển đúng số tài khoản và nội dung chuyển khoản hiển thị trên mã QR để hệ thống cộng số dư tự động.',
	'4. Shop cam kết bảo hành đúng quy định nếu tài khoản gặp lỗi từ hệ thống; mọi sự cố do khách hàng để lộ thông tin hoặc chưa đổi mật khẩu sẽ không thuộc phạm vi hỗ trợ.',
].join('\n');

const DEFAULT_CONFIG: SiteConfig = {
	site_name: 'ShopAcc',
	site_suffix: '.VN',
	hotline: '0901.234.567',
	email: 'support@shopacc.vn',
	notice_title: DEFAULT_NOTICE_TITLE,
	notice_content: DEFAULT_NOTICE_CONTENT,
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

function normalizeConfig(data?: Partial<SiteConfig> | null): SiteConfig {
	if (!data) return DEFAULT_CONFIG;
	return {
		site_name: data.site_name || DEFAULT_CONFIG.site_name,
		site_suffix: data.site_suffix ?? DEFAULT_CONFIG.site_suffix,
		hotline: data.hotline || DEFAULT_CONFIG.hotline,
		email: data.email || DEFAULT_CONFIG.email,
		notice_title: data.notice_title || DEFAULT_NOTICE_TITLE,
		notice_content: data.notice_content || DEFAULT_NOTICE_CONTENT,
		banners:
			Array.isArray(data.banners) && data.banners.length > 0
				? data.banners
				: DEFAULT_CONFIG.banners,
	};
}

function loadCachedSiteConfig(): SiteConfig {
	try {
		const raw = localStorage.getItem(SITE_CONFIG_KEY);
		if (!raw) return DEFAULT_CONFIG;
		return normalizeConfig(JSON.parse(raw) as Partial<SiteConfig>);
	} catch {
		return DEFAULT_CONFIG;
	}
}

interface SiteConfigContextValue {
	config: SiteConfig;
	refreshConfig: () => Promise<void>;
	setConfigLocal: (next: SiteConfig) => void;
}

const SiteConfigContext = createContext<SiteConfigContextValue | undefined>(undefined);

export function SiteConfigProvider({ children }: { children: React.ReactNode }): JSX.Element {
	// Khởi tạo ngay từ cache localStorage -> F5 hiển thị logo & banner lập tức (0ms)
	const [config, setConfig] = useState<SiteConfig>(() => loadCachedSiteConfig());

	const applyConfig = useCallback((nextRaw: Partial<SiteConfig>) => {
		const normalized = normalizeConfig(nextRaw);
		setConfig(normalized);
		try {
			localStorage.setItem(SITE_CONFIG_KEY, JSON.stringify(normalized));
		} catch {
			// Ignore quota errors
		}
	}, []);

	const refreshConfig = useCallback(async () => {
		try {
			const res = await apiRequest<SiteConfig>('/cau-hinh');
			if (res.data) {
				applyConfig(res.data);
			}
		} catch {
			// Giữ cấu hình đã lưu cache nếu mất kết nối
		}
	}, [applyConfig]);

	useEffect(() => {
		// Tái sử dụng 1 request gộp /trang-chu/du-lieu để không tốn thêm 1 HTTP request /cau-hinh khi F5
		fetchHomeData().then((bundle) => {
			if (bundle?.cau_hinh) {
				applyConfig(bundle.cau_hinh);
			} else {
				refreshConfig();
			}
		});
	}, [applyConfig, refreshConfig]);

	const setConfigLocal = (next: SiteConfig) => {
		applyConfig(next);
		clearHomeCache();
	};

	return (
		<SiteConfigContext.Provider value={{ config, refreshConfig, setConfigLocal }}>
			{children}
		</SiteConfigContext.Provider>
	);
}

export function useSiteConfig(): SiteConfigContextValue {
	const ctx = useContext(SiteConfigContext);
	if (!ctx) {
		throw new Error('useSiteConfig must be used within SiteConfigProvider');
	}
	return ctx;
}
