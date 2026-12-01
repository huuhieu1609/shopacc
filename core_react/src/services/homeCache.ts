import { apiRequest } from './api';
import type { SiteConfig } from '../context/SiteConfigContext';

export interface CachedGame {
	id_tro_choi: number;
	ten_tro_choi: string;
	slug: string;
	trang_thai?: string;
}

export interface CachedCategory {
	id_danh_muc: number;
	id_danh_muc_cha?: number | null;
	ten_danh_muc: string;
	slug: string;
	mo_ta?: string;
	anh_danh_muc?: string;
	thu_tu?: number;
	trang_thai: string;
}

export interface CachedProduct {
	id_san_pham: number;
	id_tro_choi: number;
	id_danh_muc: number;
	ten_san_pham: string;
	mo_ta?: string;
	gia_ban: number;
	gia_goc?: number;
	so_luong_ton: number;
	trang_thai: string;
	tai_khoan_trong_kho_count?: number;
	tro_choi?: { id_tro_choi?: number; ten_tro_choi: string; slug?: string };
	danh_muc?: { id_danh_muc: number; ten_danh_muc: string; anh_danh_muc?: string };
	anh_san_pham?: { duong_dan_anh: string; anh_dai_dien?: boolean }[];
	thuoc_tinh?: { ten_thuoc_tinh: string; gia_tri?: { gia_tri: string }[] }[];
	tai_khoan_trong_kho?: { id_tai_khoan_game: number }[];
}

export interface HomeBundleData {
	cau_hinh?: SiteConfig;
	tro_choi: CachedGame[];
	danh_muc: CachedCategory[];
	san_pham: CachedProduct[];
	top_nap: { rank: number; name: string; amount: number }[];
	realtime_activities: { user: string; action: string; time: string; avatar: string }[];
}

const HOME_CACHE_KEY = 'shopacc_home_bundle_v1';
const SITE_CONFIG_KEY = 'shopacc_site_config_v1';

let inFlightPromise: Promise<HomeBundleData | null> | null = null;
let lastFetchedAt = 0;

export function getCachedHomeData(): HomeBundleData | null {
	try {
		const raw = localStorage.getItem(HOME_CACHE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as HomeBundleData;
		if (parsed && Array.isArray(parsed.san_pham) && Array.isArray(parsed.danh_muc)) {
			return parsed;
		}
		return null;
	} catch {
		return null;
	}
}

export function saveCachedHomeData(data: HomeBundleData): void {
	try {
		localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(data));
		if (data.cau_hinh) {
			localStorage.setItem(SITE_CONFIG_KEY, JSON.stringify(data.cau_hinh));
		}
	} catch {
		// Ignore quota errors
	}
}

export function clearHomeCache(): void {
	lastFetchedAt = 0;
	try {
		localStorage.removeItem(HOME_CACHE_KEY);
	} catch {
		// Ignore
	}
}

/**
 * Tải toàn bộ dữ liệu trang chủ / danh mục / sản phẩm / cấu hình chỉ trong 1 request duy nhất
 * và gộp các lời gọi song song (request deduplication) để tránh lặp API khi F5.
 */
export function fetchHomeData(force = false): Promise<HomeBundleData | null> {
	const now = Date.now();
	if (!force && inFlightPromise) {
		return inFlightPromise;
	}
	if (!force && now - lastFetchedAt < 3000) {
		const cached = getCachedHomeData();
		if (cached) {
			return Promise.resolve(cached);
		}
	}

	const req = apiRequest<HomeBundleData>('/trang-chu/du-lieu')
		.then((res) => {
			if (res.data) {
				saveCachedHomeData(res.data);
				lastFetchedAt = Date.now();
				return res.data;
			}
			return null;
		})
		.catch(() => null)
		.finally(() => {
			if (inFlightPromise === req) {
				inFlightPromise = null;
			}
		});

	inFlightPromise = req;
	return req;
}
