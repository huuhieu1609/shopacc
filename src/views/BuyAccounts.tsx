'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import {
	CachedCategory,
	CachedGame,
	CachedProduct,
	fetchHomeData,
	getCachedHomeData,
} from '../services/homeCache';
import { ProductAccountCard } from '../components/shop/ProductAccountCard';

export default function BuyAccounts(): JSX.Element {
	const searchParams = useSearchParams();
	const initialCache = useMemo(() => getCachedHomeData(), []);
	const [games, setGames] = useState<CachedGame[]>(() => initialCache?.tro_choi ?? []);
	const [categories, setCategories] = useState<CachedCategory[]>(() => initialCache?.danh_muc ?? []);
	const [products, setProducts] = useState<CachedProduct[]>(() => initialCache?.san_pham ?? []);
	const [loading, setLoading] = useState(() => !initialCache);

	const [selectedGame, setSelectedGame] = useState<string>(searchParams.get('game') || 'all');
	const [selectedCat, setSelectedCat] = useState<string>(searchParams.get('cat') || 'all');
	const [priceRange, setPriceRange] = useState<string>('all');
	const [sortBy, setSortBy] = useState<string>('default');
	const [keyword, setKeyword] = useState<string>(searchParams.get('q') || '');

	useEffect(() => {
		let mounted = true;
		fetchHomeData()
			.then((bundle) => {
				if (!mounted || !bundle) return;
				setGames(Array.isArray(bundle.tro_choi) ? bundle.tro_choi : []);
				setCategories((Array.isArray(bundle.danh_muc) ? bundle.danh_muc : []).filter((c) => c.trang_thai === 'hoat_dong'));
				setProducts((Array.isArray(bundle.san_pham) ? bundle.san_pham : []).filter((p) => p.trang_thai === 'dang_ban'));
			})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, []);

	const filtered = useMemo(() => {
		let list = products.filter((p) => {
			if (selectedGame !== 'all') {
				const matchSlug = p.tro_choi?.slug === selectedGame;
				const matchId = String(p.id_tro_choi) === selectedGame;
				if (!matchSlug && !matchId) return false;
			}
			if (selectedCat !== 'all') {
				const catIdNum = Number(selectedCat);
				const childIds = categories
					.filter((c) => c.id_danh_muc_cha === catIdNum)
					.map((c) => c.id_danh_muc);
				if (p.id_danh_muc !== catIdNum && !childIds.includes(p.id_danh_muc)) {
					return false;
				}
			}
			if (priceRange !== 'all') {
				const price = Number(p.gia_ban ?? 0);
				if (priceRange === 'under_100k' && !(price < 100000)) return false;
				if (priceRange === '100k_200k' && !(price >= 100000 && price <= 200000)) return false;
				if (priceRange === '200k_500k' && !(price >= 200000 && price <= 500000)) return false;
				if (priceRange === '500k_1m' && !(price >= 500000 && price <= 1000000)) return false;
				if (priceRange === 'over_1m' && !(price > 1000000)) return false;
			}
			const kw = keyword.trim().toLowerCase();
			if (kw) {
				const matchId = String(p.id_san_pham).includes(kw);
				const matchName = p.ten_san_pham.toLowerCase().includes(kw);
				if (!matchId && !matchName) return false;
			}
			return true;
		});

		list = [...list];
		if (sortBy === 'newest') list.sort((a, b) => b.id_san_pham - a.id_san_pham);
		else if (sortBy === 'oldest') list.sort((a, b) => a.id_san_pham - b.id_san_pham);
		else if (sortBy === 'price_asc') list.sort((a, b) => Number(a.gia_ban) - Number(b.gia_ban));
		else if (sortBy === 'price_desc') list.sort((a, b) => Number(b.gia_ban) - Number(a.gia_ban));

		return list;
	}, [products, categories, selectedGame, selectedCat, priceRange, sortBy, keyword]);

	const handleReset = () => {
		setSelectedGame('all');
		setSelectedCat('all');
		setPriceRange('all');
		setSortBy('default');
		setKeyword('');
	};

	return (
		<UserLayout>
			<div style={{ maxWidth: '1280px', margin: '28px auto 0', padding: '0 24px' }}>
				<div className="tinix-section-header" style={{ marginBottom: '20px' }}>
					<h1 className="tinix-section-title" style={{ fontSize: '1.85rem' }}>
						KHO TÀI KHOẢN GAME
					</h1>
					<div className="tinix-section-underline" />
				</div>

				{/* Thanh bộ lọc kiểu Tinixreg */}
				<div className="tinix-filter-card">
					<div
						style={{
							display: 'grid',
							gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
							gap: '12px',
							alignItems: 'end',
						}}
					>
						<div>
							<label className="tinix-filter-label">TRÒ CHƠI</label>
							<select
								className="tinix-filter-select"
								value={selectedGame}
								onChange={(e) => setSelectedGame(e.target.value)}
							>
								<option value="all">Tất cả trò chơi</option>
								{games.map((g) => (
									<option key={g.id_tro_choi} value={g.slug || String(g.id_tro_choi)}>
										{g.ten_tro_choi}
									</option>
								))}
							</select>
						</div>

						<div>
							<label className="tinix-filter-label">DANH MỤC</label>
							<select
								className="tinix-filter-select"
								value={selectedCat}
								onChange={(e) => setSelectedCat(e.target.value)}
							>
								<option value="all">Tất cả danh mục</option>
								{categories.map((c) => (
									<option key={c.id_danh_muc} value={String(c.id_danh_muc)}>
										{c.ten_danh_muc}
									</option>
								))}
							</select>
						</div>

						<div>
							<label className="tinix-filter-label">MỨC GIÁ</label>
							<select
								className="tinix-filter-select"
								value={priceRange}
								onChange={(e) => setPriceRange(e.target.value)}
							>
								<option value="all">Tất cả</option>
								<option value="under_100k">Dưới 100.000đ</option>
								<option value="100k_200k">100.000đ - 200.000đ</option>
								<option value="200k_500k">200.000đ - 500.000đ</option>
								<option value="500k_1m">500.000đ - 1.000.000đ</option>
								<option value="over_1m">Trên 1.000.000đ</option>
							</select>
						</div>

						<div>
							<label className="tinix-filter-label">SẮP XẾP</label>
							<select
								className="tinix-filter-select"
								value={sortBy}
								onChange={(e) => setSortBy(e.target.value)}
							>
								<option value="default">Mặc định</option>
								<option value="newest">Mới nhất</option>
								<option value="oldest">Cũ nhất</option>
								<option value="price_asc">Giá thấp đến cao</option>
								<option value="price_desc">Giá cao đến thấp</option>
							</select>
						</div>

						<div>
							<label className="tinix-filter-label">TÌM KIẾM</label>
							<input
								type="text"
								className="tinix-filter-input"
								placeholder="Nhập mã SP, tên,..."
								value={keyword}
								onChange={(e) => setKeyword(e.target.value)}
							/>
						</div>

						<div className="tinix-filter-actions">
							<button type="button" className="tinix-btn-reset" onClick={handleReset} style={{ width: '100%' }}>
								Xóa bộ lọc
							</button>
						</div>
					</div>
				</div>

				{loading ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '40px' }}>
						Đang tải danh sách tài khoản...
					</div>
				) : filtered.length === 0 ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
						Không tìm thấy tài khoản phù hợp với bộ lọc.
					</div>
				) : (
					<div className="tinix-prod-grid">
						{filtered.map((item, idx) => (
							<ProductAccountCard key={item.id_san_pham} item={item} index={idx} />
						))}
					</div>
				)}
			</div>
		</UserLayout>
	);
}
