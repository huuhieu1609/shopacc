'use client';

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
	snow_enabled?: boolean;
	banners: BannerSlide[];
}

const SITE_CONFIG_KEY = 'shopacc_site_config_v2';

const DEFAULT_NOTICE_TITLE = 'THÔNG BÁO QUAN TRỌNG';
const DEFAULT_NOTICE_CONTENT = [
	'CHÀO MỪNG BẠN ĐẾN VỚI SHOPHUUHIEU — HỆ THỐNG GIAO DỊCH TỰ ĐỘNG 24/7',
	'Kho tài khoản Liên Quân & game hot chất lượng, cập nhật liên tục, giao dịch tự động và bảo mật thông tin tuyệt đối.',
	'Hỗ trợ nạp tiền: Nếu chuyển khoản chưa được cộng số dư tự động, vui lòng liên hệ Zalo 0387786443 để được kiểm tra và cộng tiền ngay.',
	'Lưu ý: Kiểm tra kỹ thông tin tài khoản, đổi mật khẩu ngay sau khi mua và liên hệ Admin nếu cần hỗ trợ xử lý sự cố.',
].join('\n');

const DEFAULT_CONFIG: SiteConfig = {
	site_name: 'ShopAcc',
	site_suffix: '.VN',
	hotline: '0901.234.567',
	email: 'support@shopacc.vn',
	notice_title: DEFAULT_NOTICE_TITLE,
	notice_content: DEFAULT_NOTICE_CONTENT,
	snow_enabled: false,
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
		snow_enabled: Boolean(data.snow_enabled),
		banners:
			Array.isArray(data.banners) && data.banners.length > 0
				? data.banners
				: DEFAULT_CONFIG.banners,
	};
}

interface SiteConfigContextValue {
	config: SiteConfig;
	refreshConfig: () => Promise<void>;
	setConfigLocal: (next: SiteConfig) => void;
}

const SiteConfigContext = createContext<SiteConfigContextValue | undefined>(undefined);

export function SiteConfigProvider({ children }: { children: React.ReactNode }): JSX.Element {
	const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG);

	const applyConfig = useCallback((nextRaw: Partial<SiteConfig>) => {
		const normalized = normalizeConfig(nextRaw);
		setConfig(normalized);
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem(SITE_CONFIG_KEY, JSON.stringify(normalized));
			} catch {
				// Ignore quota errors
			}
		}
	}, []);

	const refreshConfig = useCallback(async () => {
		try {
			const res = await apiRequest<SiteConfig>('/cau-hinh');
			if (res.data) {
				applyConfig(res.data);
			}
		} catch {
			// Keep cached config
		}
	}, [applyConfig]);

	useEffect(() => {
		try {
			const raw = localStorage.getItem(SITE_CONFIG_KEY);
			if (raw) {
				setConfig(normalizeConfig(JSON.parse(raw) as Partial<SiteConfig>));
			}
		} catch {
			// Ignore
		}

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
