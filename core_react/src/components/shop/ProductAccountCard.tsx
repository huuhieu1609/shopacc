import React from 'react';
import { Link } from 'react-router-dom';
import { formatCurrencyVND } from '../../context/AuthContext';
import type { CachedProduct } from '../../services/homeCache';

const FALLBACK_GAME_IMG =
	'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80';

const TAG_PALETTE = [
	'#111827', // Black
	'#2e4374', // Navy
	'#5b0888', // Deep Purple
	'#004225', // Deep Green
	'#d97706', // Amber Orange
	'#0f766e', // Teal
];

interface ProductAccountCardProps {
	item: CachedProduct;
	index?: number;
}

export function getProductThumb(item: CachedProduct): string {
	const primary =
		item.anh_san_pham?.find((a) => a.anh_dai_dien)?.duong_dan_anh ||
		item.anh_san_pham?.[0]?.duong_dan_anh;
	if (!primary || primary.includes('cdn.shopacc.vn')) {
		return FALLBACK_GAME_IMG;
	}
	return primary;
}

export function getProductStockCount(item: CachedProduct): number {
	if (typeof item.tai_khoan_trong_kho_count === 'number') {
		return item.tai_khoan_trong_kho_count;
	}
	if (item.tai_khoan_trong_kho && item.tai_khoan_trong_kho.length > 0) {
		return item.tai_khoan_trong_kho.length;
	}
	return Number(item.so_luong_ton ?? 0);
}

export function getProductBadges(item: CachedProduct): string[] {
	if (item.thuoc_tinh && item.thuoc_tinh.length > 0) {
		return item.thuoc_tinh.slice(0, 4).map((attr) => {
			const val = attr.gia_tri?.[0]?.gia_tri ?? '';
			return val ? `${attr.ten_thuoc_tinh}: ${val}` : attr.ten_thuoc_tinh;
		});
	}
	if (item.mo_ta && item.mo_ta.trim().length > 0) {
		const parts = item.mo_ta
			.split(/[•|\n]/)
			.map((s) => s.trim())
			.filter(Boolean);
		if (parts.length >= 2) {
			return parts.slice(0, 2);
		}
		return [parts[0], 'GIAO TỰ ĐỘNG 24/7'];
	}
	return ['ACC TRẮNG THÔNG TIN', 'GIAO TỰ ĐỘNG 24/7'];
}

export function ProductAccountCard({ item, index = 0 }: ProductAccountCardProps): JSX.Element {
	const thumb = getProductThumb(item);
	const stockCount = getProductStockCount(item);
	const badges = getProductBadges(item);

	return (
		<div className="tinix-prod-card-wrap">
			{/* Ribbon hồng MS: #ID góc trên phải */}
			<div className="tinix-ribbon">MS: {item.id_san_pham}</div>

			<div className="tinix-prod-card">
				<Link to={`/san-pham/${item.id_san_pham}`} className="tinix-prod-thumb-link">
					<img
						src={thumb}
						alt={item.ten_san_pham}
						loading="lazy"
						decoding="async"
						className="tinix-prod-thumb"
					/>
				</Link>

				{/* Thanh tên sản phẩm nền tối nổi bật */}
				<Link
					to={`/san-pham/${item.id_san_pham}`}
					className="tinix-prod-title-bar"
					title={item.ten_san_pham}
					style={{ textDecoration: 'none' }}
				>
					{item.ten_san_pham}
				</Link>

				<div className="tinix-prod-body">
					{/* Lưới 2 cột các thẻ thuộc tính màu sắc kèm icon check tròn */}
					<div className="tinix-tags-grid">
						{badges.map((text, bIdx) => {
							const bg = TAG_PALETTE[(index * 2 + bIdx) % TAG_PALETTE.length];
							return (
								<div key={bIdx} className="tinix-tag-pill" style={{ background: bg }}>
									<svg
										width="13"
										height="13"
										viewBox="0 0 24 24"
										fill="#ffffff"
										aria-hidden="true"
									>
										<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
									</svg>
									<span>{text}</span>
								</div>
							);
						})}
					</div>

					{/* Số lượng còn lại trong kho */}
					<div className="tinix-stock-pill">
						Còn lại <span>{stockCount.toLocaleString('vi-VN')}</span> tài khoản
					</div>

					{/* Hàng nút dưới cùng: Giá viền nét đứt + Chi Tiết nền đậm */}
					<div className="tinix-prod-footer">
						<Link to={`/san-pham/${item.id_san_pham}`} className="tinix-price-box">
							<svg
								width="15"
								height="15"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2.2"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<rect x="2" y="5" width="20" height="14" rx="2" />
								<line x1="2" y1="10" x2="22" y2="10" />
							</svg>
							<span>{formatCurrencyVND(Number(item.gia_ban ?? 0))}</span>
						</Link>

						<Link to={`/san-pham/${item.id_san_pham}`} className="tinix-detail-btn">
							<svg
								width="15"
								height="15"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2.2"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<circle cx="9" cy="21" r="1" />
								<circle cx="20" cy="21" r="1" />
								<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
							</svg>
							<span>Chi Tiết</span>
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
}
