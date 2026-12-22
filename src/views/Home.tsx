'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { formatCurrencyVND } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
	CachedCategory,
	CachedProduct,
	fetchHomeData,
	getCachedHomeData,
} from '../services/homeCache';
import {
	ProductAccountCard,
	getProductStockCount,
	getProductThumb,
} from '../components/shop/ProductAccountCard';
import { GamingViewAllButton } from '../components/shop/GamingViewAllButton';
import { CLIENT_FALLBACK_TOOLS, fetchToolsList, type ToolDefinition } from '../services/toolService';

const FALLBACK_GAME_IMG =
	'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80';

const FALLBACK_TOP_BUYERS = [
	{ rank: 1, name: 'daily_khoivu', amount: 5000000 },
	{ rank: 2, name: 'hoangnam_gamer', amount: 2000000 },
	{ rank: 3, name: 'quocbao2k2', amount: 500000 },
];

const FALLBACK_ACTIVITIES = [
	{
		user: 'nam***',
		action: 'Mua tài khoản Liên Quân VIP',
		time: 'Vừa xong',
		avatar: 'https://ui-avatars.com/api/?name=N&background=ff6b35&color=fff',
	},
	{
		user: 'kho***',
		action: 'Nạp tiền 5.000.000đ',
		time: '1 giờ trước',
		avatar: 'https://ui-avatars.com/api/?name=K&background=10b981&color=fff',
	},
];

export default function Home(): JSX.Element {
	const { config } = useSiteConfig();
	const initialCache = useMemo(() => getCachedHomeData(), []);
	const [slideIdx, setSlideIdx] = useState(0);
	const [categories, setCategories] = useState<CachedCategory[]>(() => initialCache?.danh_muc ?? []);
	const [products, setProducts] = useState<CachedProduct[]>(() => initialCache?.san_pham ?? []);
	const [topBuyersList, setTopBuyersList] = useState(() =>
		initialCache?.top_nap?.length ? initialCache.top_nap : FALLBACK_TOP_BUYERS,
	);
	const [activities, setActivities] = useState(() =>
		initialCache?.realtime_activities?.length ? initialCache.realtime_activities : FALLBACK_ACTIVITIES,
	);
	const [tools, setTools] = useState<ToolDefinition[]>(CLIENT_FALLBACK_TOOLS);
	const [loading, setLoading] = useState(() => !initialCache);

	useEffect(() => {
		let mounted = true;
		fetchToolsList().then((list) => {
			if (mounted && list.length > 0) setTools(list);
		});
		// Chỉ gọi 1 API gộp duy nhất /trang-chu/du-lieu (tự động đồng bộ ngầm sau khi đã hiển thị ngay từ cache)
		fetchHomeData()
			.then((bundle) => {
				if (!mounted || !bundle) return;
				const activeCats = (Array.isArray(bundle.danh_muc) ? bundle.danh_muc : []).filter(
					(c) => c.trang_thai === 'hoat_dong',
				);
				const activeProds = (Array.isArray(bundle.san_pham) ? bundle.san_pham : []).filter(
					(p) => p.trang_thai === 'dang_ban',
				);
				setCategories(activeCats);
				setProducts(activeProds);

				if (Array.isArray(bundle.top_nap)) {
					setTopBuyersList(bundle.top_nap);
				}
				if (bundle.realtime_activities?.length) {
					setActivities(bundle.realtime_activities);
				}
			})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, []);

	const bannerSlides = config.banners;
	const safeIdx = slideIdx >= bannerSlides.length ? 0 : slideIdx;
	const currentSlide = bannerSlides[safeIdx];

	// Gom nhóm danh mục theo cấu trúc cha - con (nếu cha không chứa SP riêng thì cha làm tiêu đề nhóm, nếu cha có SP riêng thì hiển thị luôn card của cha)
	const categorySections = useMemo(() => {
		const sections: { title: string; items: CachedCategory[] }[] = [];
		const usedIds = new Set<number>();

		const collectDescendants = (parentId: number): CachedCategory[] => {
			const direct = categories.filter(
				(c) => c.id_danh_muc_cha === parentId && !usedIds.has(c.id_danh_muc),
			);
			const result: CachedCategory[] = [];
			for (const ch of direct) {
				usedIds.add(ch.id_danh_muc);
				result.push(ch);
				result.push(...collectDescendants(ch.id_danh_muc));
			}
			return result;
		};

		const roots = categories.filter((c) => !c.id_danh_muc_cha);
		const standaloneRoots: CachedCategory[] = [];

		roots.forEach((root) => {
			usedIds.add(root.id_danh_muc);
			const descendants = collectDescendants(root.id_danh_muc);
			if (descendants.length > 0) {
				const rootHasOwnProducts = products.some(
					(p) => Number(p.id_danh_muc) === Number(root.id_danh_muc),
				);
				sections.push({
					title: root.ten_danh_muc,
					items: rootHasOwnProducts ? [root, ...descendants] : descendants,
				});
			} else {
				standaloneRoots.push(root);
			}
		});

		const orphans = categories.filter((c) => !usedIds.has(c.id_danh_muc));
		const flatItems = [...standaloneRoots, ...orphans];
		if (flatItems.length > 0) {
			sections.unshift({
				title: 'DANH MỤC TÀI KHOẢN',
				items: flatItems,
			});
		}

		return sections;
	}, [categories, products]);

	const getCategoryStats = (cat: CachedCategory) => {
		const matchingProds = products.filter(
			(p) => Number(p.id_danh_muc) === Number(cat.id_danh_muc),
		);
		const totalNicks = matchingProds.reduce((sum, p) => sum + getProductStockCount(p), 0);
		const rawThumb = cat.anh_danh_muc;
		const validCatImg = rawThumb && !rawThumb.includes('cdn.shopacc.vn') ? rawThumb : '';
		const firstProdThumb = matchingProds.length > 0 ? getProductThumb(matchingProds[0]) : FALLBACK_GAME_IMG;
		return {
			totalNicks,
			thumb: validCatImg || firstProdThumb,
		};
	};

	return (
		<UserLayout>
			{/* Banner: Căn đều 1280px đồng bộ với Header, Danh mục & Tài khoản */}
			<section className="shop-section">
				<div className="home-banner-card">
					<div className="home-banner-grid">
						{/* Bên trái: Hình ảnh Banner hiển thị rõ nét, không bị chữ hay lớp tối đè lên */}
						{currentSlide && (
							<div className="home-banner-stage">
								<Link
									href={currentSlide.ctaLink || '/mua-tai-khoan'}
									style={{ display: 'block', width: '100%', height: '100%' }}
								>
									<img
										src={currentSlide.image}
										alt={currentSlide.title || 'Banner'}
										className="home-banner-img"
									/>
								</Link>

								{bannerSlides.length > 1 && (
									<div
										style={{
											position: 'absolute',
											bottom: '12px',
											left: '50%',
											transform: 'translateX(-50%)',
											display: 'flex',
											gap: '8px',
											background: 'rgba(0, 0, 0, 0.35)',
											padding: '6px 10px',
											borderRadius: '999px',
										}}
									>
										{bannerSlides.map((_, idx) => (
											<button
												key={idx}
												type="button"
												onClick={() => setSlideIdx(idx)}
												style={{
													width: idx === safeIdx ? '24px' : '10px',
													height: '10px',
													borderRadius: '999px',
													border: 'none',
													background: idx === safeIdx ? '#2563eb' : 'rgba(255,255,255,0.75)',
													cursor: 'pointer',
													transition: 'all 0.2s',
												}}
												aria-label={`Slide ${idx + 1}`}
											/>
										))}
									</div>
								)}
							</div>
						)}

						{/* Bên phải: Bảng xếp hạng Top Mua Hàng (tổng tiền đã mua đơn hàng từ DB) */}
						<div
							style={{
								background: '#ffffff',
								border: '1px solid var(--border)',
								borderRadius: '18px',
								overflow: 'hidden',
								boxShadow: '0 8px 24px var(--shadow)',
								display: 'flex',
								flexDirection: 'column',
							}}
						>
							<div
								style={{
									background: 'var(--gradient-primary)',
									color: '#fff',
									padding: '14px 18px',
									fontWeight: 800,
									fontSize: '1rem',
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'space-between',
								}}
							>
								<span>TOP MUA HÀNG</span>
								<span style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.9 }}>Cập nhật 24/7</span>
							</div>

							<div style={{ padding: '12px 16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
								{topBuyersList.length === 0 ? (
									<div
										style={{
											flex: 1,
											display: 'flex',
											alignItems: 'center',
											justifyContent: 'center',
											textAlign: 'center',
											color: 'var(--text-light)',
											fontSize: '0.88rem',
											fontWeight: 600,
											padding: '18px 8px',
										}}
									>
										Chưa có đơn hàng hoàn tất nào. Hãy trở thành người dẫn đầu bảng xếp hạng!
									</div>
								) : (
									topBuyersList.map((item) => (
										<div
											key={item.rank}
											style={{
												display: 'flex',
												alignItems: 'center',
												justifyContent: 'space-between',
												padding: '8px 12px',
												borderRadius: '10px',
												background: item.rank <= 3 ? '#eff6ff' : '#f8fafc',
												border: item.rank === 1 ? '1px solid #93c5fd' : '1px solid #e2e8f0',
											}}
										>
											<div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
												<span
													style={{
														fontWeight: 800,
														fontSize: '0.85rem',
														width: '26px',
														height: '26px',
														borderRadius: '50%',
														display: 'inline-flex',
														alignItems: 'center',
														justifyContent: 'center',
														flexShrink: 0,
														background: item.rank === 1 ? 'var(--gradient-primary)' : '#dbeafe',
														color: item.rank === 1 ? '#fff' : 'var(--primary-dark)',
													}}
												>
													{item.rank}
												</span>
												<span
													style={{
														fontWeight: 700,
														fontSize: '0.9rem',
														color: 'var(--text)',
														overflow: 'hidden',
														textOverflow: 'ellipsis',
														whiteSpace: 'nowrap',
													}}
												>
													{item.name}
												</span>
											</div>
											<span style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--primary-dark)', flexShrink: 0 }}>
												{formatCurrencyVND(item.amount)}
											</span>
										</div>
									))
								)}
							</div>

							<div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', background: '#f8fafc' }}>
								<Link
									href="/nap-tien"
									style={{
										display: 'block',
										textAlign: 'center',
										background: 'var(--gradient-primary)',
										color: '#fff',
										padding: '10px',
										borderRadius: '10px',
										fontWeight: 700,
										fontSize: '0.9rem',
										textDecoration: 'none',
									}}
								>
									Nạp tiền đua Top ngay
								</Link>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Thông báo quan trọng dưới Banner */}
			{config.notice_content && (
				<section className="shop-section shop-section--tight">
					<div className="home-notice-card">
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: '8px',
								marginBottom: '8px',
							}}
						>
							<svg
								width="18"
								height="18"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#e11d48"
								strokeWidth="2.2"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<path d="m3 11 18-5v12L3 14v-3z" />
								<path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
							</svg>
							<h2
								style={{
									margin: 0,
									fontSize: '1.02rem',
									fontWeight: 800,
									color: '#1e293b',
									letterSpacing: '0.3px',
									textTransform: 'uppercase',
								}}
							>
								{config.notice_title || 'THÔNG BÁO QUAN TRỌNG'}
							</h2>
						</div>

						<div style={{ display: 'flex', flexDirection: 'column', gap: '8px', lineHeight: 1.55 }}>
							{config.notice_content
								.split('\n')
								.map((line) => line.replace(/^[!\s📢💡]+/, '').trim())
								.filter(Boolean)
								.map((line, idx) => {
									const isNumbered = /^\d+\./.test(line);
									if (isNumbered) {
										return (
											<div key={idx} className="home-notice-numbered">
												{line}
											</div>
										);
									}
									if (idx === 0) {
										return (
											<div
												key={idx}
												style={{
													fontSize: '0.95rem',
													fontWeight: 800,
													color: '#1e293b',
												}}
											>
												{line}
											</div>
										);
									}
									return (
										<div
											key={idx}
											style={{
												display: 'flex',
												alignItems: 'flex-start',
												gap: '9px',
												fontSize: '0.91rem',
												fontWeight: 600,
												color: '#334155',
											}}
										>
											<span
												aria-hidden="true"
												style={{
													width: '18px',
													height: '18px',
													marginTop: '2px',
													borderRadius: '50%',
													background: '#eff6ff',
													border: '1px solid #bfdbfe',
													color: 'var(--primary-dark)',
													fontWeight: 900,
													fontSize: '0.76rem',
													display: 'inline-flex',
													alignItems: 'center',
													justifyContent: 'center',
													flexShrink: 0,
												}}
											>
												!
											</span>
											<span>{line}</span>
										</div>
									);
								})}
						</div>
					</div>
				</section>
			)}

			{/* Danh mục Tool Liên Quân ngay dưới Thông báo */}
			<section className="shop-section shop-section--tight">
				<div
					className="page-card"
					style={{
						padding: '22px',
						borderTop: '4px solid var(--primary)',
						background: 'linear-gradient(135deg, #ffffff 0%, #f0f6ff 55%, #ecfeff 100%)',
						boxShadow: '0 10px 28px rgba(37, 99, 235, 0.08)',
					}}
				>
					<div
						style={{
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'space-between',
							flexWrap: 'wrap',
							gap: '12px',
							marginBottom: '18px',
						}}
					>
						<div>
							<div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
								<span
									style={{
										padding: '3px 10px',
										borderRadius: '999px',
										background: 'var(--gradient-primary)',
										color: '#ffffff',
										fontSize: '0.72rem',
										fontWeight: 800,
										letterSpacing: '0.4px',
									}}
								>
									TỰ ĐỘNG 24/7
								</span>
								<span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary-dark)' }}>
									10 Công Cụ Liên Quân
								</span>
							</div>
							<h2
								style={{
									margin: 0,
									fontSize: '1.22rem',
									fontWeight: 900,
									color: '#0f172a',
									textTransform: 'uppercase',
									letterSpacing: '0.3px',
								}}
							>
								DANH MỤC TOOL LIÊN QUÂN &amp; GHÉP ẢNH
							</h2>
							<div style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginTop: '3px', fontWeight: 600 }}>
								Ghép ảnh skin chuẩn Liên Quân, check thông tin, check ảnh skin, vẽ bùa, đổi avatar &amp; nạp thẻ siêu tốc
							</div>
						</div>
						<Link
							href="/tool"
							style={{
								padding: '10px 18px',
								borderRadius: '10px',
								background: 'var(--gradient-primary)',
								color: '#ffffff',
								fontWeight: 800,
								fontSize: '0.86rem',
								textDecoration: 'none',
								boxShadow: '0 6px 16px var(--shadow-lg)',
								whiteSpace: 'nowrap',
							}}
						>
							Mở Bảng Điều Khiển Tool →
						</Link>
					</div>

					<div className="tool-home-grid">
						{tools.map((tool) => (
							<Link
								key={tool.tool_key}
								href={`/tool/${tool.tool_key}`}
								className="tool-home-card"
							>
								{tool.badge && <span className="tool-home-badge">{tool.badge}</span>}
								<div>
									<div className="tool-home-id">#{tool.tool_id} • {tool.server}</div>
									<h3 className="tool-home-title">{tool.shortName}</h3>
									<div className="tool-home-desc">{tool.description}</div>
								</div>
								<div className="tool-home-footer">
									<span className="tool-home-price">
										{tool.api_price > 0
											? `${tool.api_price.toLocaleString('vi-VN')}đ/${tool.unit_label === 'Skin' ? 'skin' : 'acc'}`
											: 'Miễn phí'}
									</span>
									<span className="tool-home-cta">Dùng ngay</span>
								</div>
							</Link>
						))}
					</div>
				</div>
			</section>

			{/* Danh sách người mua acc realtime theo giờ */}
			<section className="shop-section shop-section--tight">
				<div className="realtime-marquee-wrap">
					<div className="realtime-marquee-track">
						{[...activities, ...activities].map((act, idx) => (
							<div key={idx} className="realtime-buyer-card">
								<img
									src={act.avatar}
									alt={act.user}
									style={{
										width: '40px',
										height: '40px',
										borderRadius: '50%',
										border: '2px solid var(--primary-light)',
										flexShrink: 0,
									}}
								/>
								<div>
									<div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text)' }}>
										{act.user}
									</div>
									<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', margin: '2px 0' }}>
										{act.action}
									</div>
									<div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981' }}>
										● Đã xử lý • {act.time}
									</div>
								</div>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* Các nhóm Card Danh mục (Kiểu Tinixreg: Tiêu đề căn giữa + Gạch chân + Lưới 4 cột + Nút XEM TẤT CẢ) */}
			{loading && categories.length === 0 ? (
				<section className="shop-section shop-section--lg">
					<div className="page-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
						Đang tải danh mục tài khoản game...
					</div>
				</section>
			) : (
				categorySections.map((section, sIdx) => (
					<section
						key={`${section.title}-${sIdx}`}
						className="shop-section shop-section--lg"
					>
						<div className="tinix-section-header">
							<h2 className="tinix-section-title">{section.title}</h2>
							<div className="tinix-section-underline" />
						</div>

						<div className="tinix-cat-grid">
							{section.items.map((cat) => {
								const stats = getCategoryStats(cat);
								return (
									<Link
										key={cat.id_danh_muc}
										href={`/danh-muc/${cat.id_danh_muc}`}
										className="tinix-cat-card"
									>
										<img
											src={stats.thumb}
											alt={cat.ten_danh_muc}
											loading="lazy"
											decoding="async"
											className="tinix-cat-thumb"
										/>
										<div className="tinix-cat-body">
											<div>
												<h3 className="tinix-cat-name">{cat.ten_danh_muc}</h3>
												<div className="tinix-cat-stock">
													Còn <span>{stats.totalNicks.toLocaleString('vi-VN')}</span> Nick
												</div>
											</div>
											<GamingViewAllButton label="XEM TẤT CẢ" />
										</div>
									</Link>
								);
							})}
						</div>
					</section>
				))
			)}

			{/* Danh sách Tài khoản nổi bật / mới nhất (Card 4 cột MS ribbon hồng + Tag màu + Giá nét đứt + Chi Tiết) */}
			{products.length > 0 && (
				<section className="shop-section shop-section--lg">
					<div className="tinix-section-header">
						<h2 className="tinix-section-title">TÀI KHOẢN NỔI BẬT</h2>
						<div className="tinix-section-underline" />
					</div>

					<div className="tinix-prod-grid">
						{products.slice(0, 8).map((item, idx) => (
							<ProductAccountCard key={item.id_san_pham} item={item} index={idx} />
						))}
					</div>

					<div style={{ textAlign: 'center', marginTop: '24px' }}>
						<GamingViewAllButton label="XEM TẤT CẢ TÀI KHOẢN" href="/mua-tai-khoan" size="lg" />
					</div>
				</section>
			)}
		</UserLayout>
	);
}
