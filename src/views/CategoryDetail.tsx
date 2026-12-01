'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import {
	CachedCategory,
	CachedProduct,
	fetchHomeData,
	getCachedHomeData,
} from '../services/homeCache';
import { ProductAccountCard } from '../components/shop/ProductAccountCard';

const PAGE_SIZE = 12;

export default function CategoryDetail(): JSX.Element {
	const { id } = useParams() as { id: string };
	const initialCache = useMemo(() => getCachedHomeData(), []);
	const [categories, setCategories] = useState<CachedCategory[]>(() => initialCache?.danh_muc ?? []);
	const [products, setProducts] = useState<CachedProduct[]>(() => initialCache?.san_pham ?? []);
	const [loading, setLoading] = useState(() => !initialCache);

	// Bộ lọc đầu vào (áp dụng khi bấm "Tìm" hoặc lọc trực tiếp)
	const [priceRange, setPriceRange] = useState<string>('all');
	const [sortBy, setSortBy] = useState<string>('default');
	const [keywordInput, setKeywordInput] = useState<string>('');
	const [appliedPrice, setAppliedPrice] = useState<string>('all');
	const [appliedSort, setAppliedSort] = useState<string>('default');
	const [appliedKeyword, setAppliedKeyword] = useState<string>('');
	const [page, setPage] = useState<number>(1);

	useEffect(() => {
		let mounted = true;
		fetchHomeData()
			.then((bundle) => {
				if (!mounted || !bundle) return;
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

	useEffect(() => {
		setPage(1);
	}, [id, appliedPrice, appliedSort, appliedKeyword]);

	const category = useMemo(() => {
		if (!id) return null;
		return (
			categories.find((c) => String(c.id_danh_muc) === id || c.slug === id) ?? null
		);
	}, [categories, id]);

	const filteredProducts = useMemo(() => {
		let list = products;

		if (category) {
			const childIds = categories
				.filter((c) => c.id_danh_muc_cha === category.id_danh_muc)
				.map((c) => c.id_danh_muc);
			list = list.filter(
				(p) => p.id_danh_muc === category.id_danh_muc || childIds.includes(p.id_danh_muc),
			);
		} else if (id) {
			list = list.filter((p) => String(p.id_danh_muc) === id);
		}

		// Lọc theo mức giá
		if (appliedPrice !== 'all') {
			list = list.filter((p) => {
				const price = Number(p.gia_ban ?? 0);
				if (appliedPrice === 'under_100k') return price < 100000;
				if (appliedPrice === '100k_200k') return price >= 100000 && price <= 200000;
				if (appliedPrice === '200k_500k') return price >= 200000 && price <= 500000;
				if (appliedPrice === '500k_1m') return price >= 500000 && price <= 1000000;
				if (appliedPrice === 'over_1m') return price > 1000000;
				return true;
			});
		}

		// Lọc theo từ khóa hoặc mã SP
		const kw = appliedKeyword.trim().toLowerCase();
		if (kw) {
			list = list.filter(
				(p) =>
					String(p.id_san_pham).includes(kw) ||
					p.ten_san_pham.toLowerCase().includes(kw) ||
					(p.mo_ta ?? '').toLowerCase().includes(kw),
			);
		}

		// Sắp xếp
		const sorted = [...list];
		if (appliedSort === 'newest') {
			sorted.sort((a, b) => b.id_san_pham - a.id_san_pham);
		} else if (appliedSort === 'oldest') {
			sorted.sort((a, b) => a.id_san_pham - b.id_san_pham);
		} else if (appliedSort === 'price_asc') {
			sorted.sort((a, b) => Number(a.gia_ban) - Number(b.gia_ban));
		} else if (appliedSort === 'price_desc') {
			sorted.sort((a, b) => Number(b.gia_ban) - Number(a.gia_ban));
		}

		return sorted;
	}, [products, categories, category, id, appliedPrice, appliedKeyword, appliedSort]);

	const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
	const safePage = Math.min(page, totalPages);
	const paginated = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

	const handleSearchSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		setAppliedPrice(priceRange);
		setAppliedSort(sortBy);
		setAppliedKeyword(keywordInput);
	};

	const handleReset = () => {
		setPriceRange('all');
		setSortBy('default');
		setKeywordInput('');
		setAppliedPrice('all');
		setAppliedSort('default');
		setAppliedKeyword('');
	};

	const categoryTitle = category ? category.ten_danh_muc : 'DANH MỤC TÀI KHOẢN';
	const categoryDesc = category?.mo_ta?.trim() || categoryTitle;

	return (
		<UserLayout>
			<div style={{ maxWidth: '1280px', margin: '28px auto 0', padding: '0 24px' }}>
				{/* Tiêu đề trang căn giữa + gạch chân đậm giống Tinixreg */}
				<div className="tinix-section-header" style={{ marginBottom: '20px' }}>
					<h1 className="tinix-section-title" style={{ fontSize: '1.85rem' }}>
						Tài Khoản - {categoryTitle}
					</h1>
					<div className="tinix-section-underline" />
				</div>

				{/* Hộp mô tả danh mục phía trên */}
				<div className="tinix-desc-box">{categoryDesc}</div>

				{/* Thanh bộ lọc 4 cột: Mức giá | Sắp xếp | Tìm kiếm | Tìm / Xóa */}
				<form className="tinix-filter-card" onSubmit={handleSearchSubmit}>
					<div className="tinix-filter-grid">
						<div>
							<label className="tinix-filter-label">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.3">
									<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
									<line x1="7" y1="7" x2="7.01" y2="7" />
								</svg>
								MỨC GIÁ
							</label>
							<select
								className="tinix-filter-select"
								value={priceRange}
								onChange={(e) => {
									setPriceRange(e.target.value);
									setAppliedPrice(e.target.value);
								}}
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
							<label className="tinix-filter-label">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0284c7" strokeWidth="2.3">
									<path d="m7 15 5 5 5-5" />
									<path d="m7 9 5-5 5 5" />
								</svg>
								SẮP XẾP
							</label>
							<select
								className="tinix-filter-select"
								value={sortBy}
								onChange={(e) => {
									setSortBy(e.target.value);
									setAppliedSort(e.target.value);
								}}
							>
								<option value="default">Mặc định</option>
								<option value="newest">Mới nhất</option>
								<option value="oldest">Cũ nhất</option>
								<option value="price_asc">Giá thấp đến cao</option>
								<option value="price_desc">Giá cao đến thấp</option>
							</select>
						</div>

						<div>
							<label className="tinix-filter-label">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2.3">
									<circle cx="11" cy="11" r="8" />
									<line x1="21" y1="21" x2="16.65" y2="16.65" />
								</svg>
								TÌM KIẾM
							</label>
							<input
								type="text"
								className="tinix-filter-input"
								placeholder="Nhập mã SP, tên,..."
								value={keywordInput}
								onChange={(e) => setKeywordInput(e.target.value)}
							/>
						</div>

						<div className="tinix-filter-actions">
							<button type="submit" className="tinix-btn-search">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
									<circle cx="11" cy="11" r="8" />
									<line x1="21" y1="21" x2="16.65" y2="16.65" />
								</svg>
								Tìm
							</button>
							<button type="button" className="tinix-btn-reset" onClick={handleReset}>
								Xóa
							</button>
						</div>
					</div>
				</form>

				{/* Lưới 4 cột Sản phẩm */}
				{loading ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '44px', color: 'var(--text-light)' }}>
						Đang tải danh sách tài khoản...
					</div>
				) : paginated.length === 0 ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '44px' }}>
						<div style={{ color: 'var(--text-light)', marginBottom: '14px', fontWeight: 600 }}>
							Không tìm thấy tài khoản nào trong danh mục này phù hợp với bộ lọc.
						</div>
						<Link href="/" className="tinix-btn-view-all">
							QUAY LẠI TRANG CHỦ
						</Link>
					</div>
				) : (
					<>
						<div className="tinix-prod-grid">
							{paginated.map((item, idx) => (
								<ProductAccountCard key={item.id_san_pham} item={item} index={idx} />
							))}
						</div>

						{/* Phân trang */}
						{totalPages > 1 && (
							<div
								style={{
									display: 'flex',
									justifyContent: 'center',
									alignItems: 'center',
									gap: '8px',
									marginTop: '26px',
									flexWrap: 'wrap',
								}}
							>
								<button
									type="button"
									disabled={safePage <= 1}
									onClick={() => setPage((p) => Math.max(1, p - 1))}
									style={{
										padding: '7px 12px',
										borderRadius: '8px',
										border: '1px solid #cbd5e1',
										background: '#ffffff',
										fontWeight: 700,
										cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
										opacity: safePage <= 1 ? 0.5 : 1,
									}}
								>
									‹
								</button>
								{Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
									<button
										key={num}
										type="button"
										onClick={() => setPage(num)}
										style={{
											minWidth: '36px',
											padding: '7px 12px',
											borderRadius: '8px',
											border: num === safePage ? '1.5px solid #111827' : '1px solid #cbd5e1',
											background: num === safePage ? '#111827' : '#ffffff',
											color: num === safePage ? '#ffffff' : '#1e293b',
											fontWeight: 700,
											cursor: 'pointer',
										}}
									>
										{num}
									</button>
								))}
								<button
									type="button"
									disabled={safePage >= totalPages}
									onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
									style={{
										padding: '7px 12px',
										borderRadius: '8px',
										border: '1px solid #cbd5e1',
										background: '#ffffff',
										fontWeight: 700,
										cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
										opacity: safePage >= totalPages ? 0.5 : 1,
									}}
								>
									›
								</button>
							</div>
						)}
					</>
				)}

				{/* Hộp mô tả danh mục phía dưới giống bố cục mẫu */}
				<div className="tinix-desc-box" style={{ marginTop: '24px' }}>
					{categoryDesc}
				</div>
			</div>
		</UserLayout>
	);
}
