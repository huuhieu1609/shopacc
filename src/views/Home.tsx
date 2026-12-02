'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { formatCurrencyVND } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
	CachedCategory,
	CachedProduct,
	HomeBundleData,
	fetchHomeData,
	getCachedHomeData,
	getCachedTopNap,
	primeHomeCache,
} from '../services/homeCache';
import {
	ProductAccountCard,
	getProductStockCount,
	getProductThumb,
} from '../components/shop/ProductAccountCard';

const FALLBACK_GAME_IMG =
	'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80';

const FALLBACK_TOP_NAP = [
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

interface HomeProps {
	initialData?: HomeBundleData | null;
}

export default function Home({ initialData = null }: HomeProps): JSX.Element {
	const { config: contextConfig } = useSiteConfig();
	const config = initialData?.cau_hinh ?? contextConfig;
	const initialCache = useMemo(() => initialData ?? getCachedHomeData(), [initialData]);
	const [slideIdx, setSlideIdx] = useState(0);
	const [categories, setCategories] = useState<CachedCategory[]>(() =>
		(initialCache?.danh_muc ?? []).filter((c) => c.trang_thai === 'hoat_dong'),
	);
	const [products, setProducts] = useState<CachedProduct[]>(() =>
		(initialCache?.san_pham ?? []).filter((p) => p.trang_thai === 'dang_ban'),
	);
	const [topNapList, setTopNapList] = useState(() => {
		if (initialCache?.top_nap?.length) return initialCache.top_nap;
		const cachedTop = getCachedTopNap();
		return cachedTop?.length ? cachedTop : FALLBACK_TOP_NAP;
	});
	const [activities, setActivities] = useState(() =>
		initialCache?.realtime_activities?.length ? initialCache.realtime_activities : FALLBACK_ACTIVITIES,
	);
	const [loading, setLoading] = useState(() => !initialCache);

	useEffect(() => {
		if (initialData) {
			primeHomeCache(initialData);
			setLoading(false);
			return;
		}

		let mounted = true;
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

				if (bundle.top_nap?.length) {
					setTopNapList(bundle.top_nap);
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
	}, [initialData]);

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
			<section style={{ maxWidth: '1280px', margin: '20px auto 0', padding: '0 24px' }}>
				<div
					style={{
						background: '#ffffff',
						border: '1px solid var(--border)',
						borderRadius: '20px',
						padding: '18px',
						boxShadow: '0 10px 30px rgba(255, 107, 53, 0.1)',
					}}
				>
					<div
						style={{
							display: 'grid',
							gridTemplateColumns: 'minmax(0, 2.2fr) minmax(290px, 1fr)',
							gap: '18px',
							alignItems: 'stretch',
						}}
						className="home-banner-grid"
					>
						{/* Bên trái: Hình ảnh Banner hiển thị rõ nét, không bị chữ hay lớp tối đè lên */}
						{currentSlide && (
							<div
								style={{
									position: 'relative',
									borderRadius: '18px',
									overflow: 'hidden',
									minHeight: '340px',
									boxShadow: '0 8px 24px var(--shadow)',
									border: '1px solid var(--border)',
									background: '#0f0f0f',
								}}
							>
								<Link
									href={currentSlide.ctaLink || '/mua-tai-khoan'}
									style={{ display: 'block', width: '100%', height: '100%' }}
								>
									<img
										src={currentSlide.image}
										alt={currentSlide.title || 'Banner'}
										style={{
											width: '100%',
											height: '100%',
											minHeight: '340px',
											maxHeight: '380px',
											objectFit: 'cover',
											display: 'block',
										}}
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
													background: idx === safeIdx ? '#ff6b35' : 'rgba(255,255,255,0.75)',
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

						{/* Bên phải: Bảng xếp hạng Top Nạp (dữ liệu thật từ DB) */}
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
								<span>TOP NẠP THÁNG</span>
								<span style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.9 }}>Cập nhật 24/7</span>
							</div>

							<div style={{ padding: '12px 16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
								{topNapList.map((item) => (
									<div
										key={item.rank}
										style={{
											display: 'flex',
											alignItems: 'center',
											justifyContent: 'space-between',
											padding: '8px 12px',
											borderRadius: '10px',
											background: item.rank <= 3 ? '#fff8f1' : '#fafafa',
											border: item.rank === 1 ? '1px solid #ffbe76' : '1px solid #f1ece6',
										}}
									>
										<div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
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
													background: item.rank === 1 ? 'var(--gradient-primary)' : '#ffe8d6',
													color: item.rank === 1 ? '#fff' : 'var(--primary-dark)',
												}}
											>
												{item.rank}
											</span>
											<span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>
												{item.name}
											</span>
										</div>
										<span style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--primary-dark)' }}>
											{formatCurrencyVND(item.amount)}
										</span>
									</div>
								))}
							</div>

							<div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', background: '#fffbf5' }}>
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
				<section style={{ maxWidth: '1280px', margin: '18px auto 0', padding: '0 24px' }}>
					<div
						style={{
							background: '#ffffff',
							border: '1.5px solid var(--border)',
							borderLeft: '4px solid var(--primary)',
							borderRadius: '14px',
							padding: '18px 24px',
							boxShadow: '0 6px 20px rgba(255, 107, 53, 0.08)',
						}}
					>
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

						<div style={{ display: 'flex', flexDirection: 'column', gap: '6px', lineHeight: 1.55 }}>
							{config.notice_content
								.split('\n')
								.map((line) => line.trim())
								.filter(Boolean)
								.map((line, idx) => {
									const isNumbered = /^\d+\./.test(line);
									if (isNumbered) {
										return (
											<div
												key={idx}
												style={{
													paddingLeft: '24px',
													fontSize: '0.9rem',
													color: '#334155',
													fontWeight: 600,
												}}
											>
												{line}
											</div>
										);
									}
									if (idx === 0) {
										return (
											<div
												key={idx}
												style={{
													fontSize: '0.94rem',
													fontWeight: 700,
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
												gap: '8px',
												fontSize: '0.92rem',
												fontWeight: 700,
												color: '#334155',
											}}
										>
											<span style={{ color: '#e11d48', fontWeight: 900, fontSize: '1rem', lineHeight: 1.3 }}>!</span>
											<span>{line}</span>
										</div>
									);
								})}
						</div>
					</div>
				</section>
			)}

			{/* Danh sách người mua acc realtime theo giờ */}
			<section style={{ maxWidth: '1280px', margin: '18px auto 0', padding: '0 24px' }}>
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
				<section style={{ maxWidth: '1280px', margin: '34px auto 0', padding: '0 24px' }}>
					<div className="page-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
						Đang tải danh mục tài khoản game...
					</div>
				</section>
			) : (
				categorySections.map((section, sIdx) => (
					<section
						key={`${section.title}-${sIdx}`}
						style={{ maxWidth: '1280px', margin: '38px auto 0', padding: '0 24px' }}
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
											<span className="tinix-btn-view-all">XEM TẤT CẢ</span>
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
				<section style={{ maxWidth: '1280px', margin: '44px auto 0', padding: '0 24px' }}>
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
						<Link href="/mua-tai-khoan" className="tinix-btn-view-all" style={{ padding: '10px 30px' }}>
							XEM TẤT CẢ TÀI KHOẢN
						</Link>
					</div>
				</section>
			)}
		</UserLayout>
	);
}
