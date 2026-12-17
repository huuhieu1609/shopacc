'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest, apiUploadFile } from '../../services/api';
import { clearHomeCache } from '../../services/homeCache';
import { formatCurrencyVND } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const FALLBACK_THUMB =
	'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=200&q=80';

interface TroChoiItem {
	id_tro_choi: number;
	ten_tro_choi: string;
}

interface DanhMucItem {
	id_danh_muc: number;
	ten_danh_muc: string;
}

interface SanPhamItem {
	id_san_pham: number;
	id_tro_choi: number;
	id_danh_muc: number;
	ten_san_pham: string;
	mo_ta?: string;
	gia_ban: number;
	gia_goc?: number;
	so_luong_ton: number;
	trang_thai: string;
	tro_choi?: TroChoiItem;
	danh_muc?: DanhMucItem;
	anh_san_pham?: { duong_dan_anh: string; anh_dai_dien?: boolean }[];
	thuoc_tinh?: {
		id_thuoc_tinh_san_pham?: number;
		ten_thuoc_tinh: string;
		gia_tri?: { gia_tri: string }[];
	}[];
}

interface ProductAccountItem {
	id_tai_khoan_game: number;
	id_san_pham: number;
	ten_dang_nhap_ma_hoa?: string;
	mat_khau_ma_hoa?: string;
	tai_khoan_giai_ma?: string;
	mat_khau_giai_ma?: string;
	gia_nhap?: number;
	ghi_chu?: string | null;
	trang_thai: string;
	ngay_tao?: string;
}

const PREVIEW_BADGE_COLORS = ['#111827', '#2e4374', '#5b0888', '#004225', '#d97706', '#0f766e'];

export default function AdminProducts(): JSX.Element {
	const [products, setProducts] = useState<SanPhamItem[]>([]);
	const [games, setGames] = useState<TroChoiItem[]>([]);
	const [categories, setCategories] = useState<DanhMucItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [search, setSearch] = useState('');

	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<SanPhamItem | null>(null);
	const [idTroChoi, setIdTroChoi] = useState<number>(0);
	const [idDanhMuc, setIdDanhMuc] = useState<number>(0);
	const [tenSanPham, setTenSanPham] = useState('');
	const [giaBan, setGiaBan] = useState<number>(0);
	const [giaGoc, setGiaGoc] = useState<number>(0);
	const [soLuongTon, setSoLuongTon] = useState<number>(1);
	const [noiDungThongTin, setNoiDungThongTin] = useState('');
	const [moTa, setMoTa] = useState('');
	const [duongDanAnh, setDuongDanAnh] = useState('');
	const [uploadingImg, setUploadingImg] = useState(false);
	const [trangThai, setTrangThai] = useState<'dang_ban' | 'ngung_ban'>('dang_ban');
	const [saving, setSaving] = useState(false);

	// Quản lý danh sách tài khoản thuộc sản phẩm đang chỉnh sửa
	const [productAccounts, setProductAccounts] = useState<ProductAccountItem[]>([]);
	const [loadingAccounts, setLoadingAccounts] = useState(false);
	const [accountSearch, setAccountSearch] = useState('');
	const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | 'trong_kho' | 'da_ban'>('all');
	const [showAddAccounts, setShowAddAccounts] = useState(false);
	const [bulkAccountText, setBulkAccountText] = useState('');
	const [bulkGiaNhap, setBulkGiaNhap] = useState<number>(0);
	const [addingAccounts, setAddingAccounts] = useState(false);
	const [deletingAccountId, setDeletingAccountId] = useState<number | null>(null);
	const [deletingSoldAccounts, setDeletingSoldAccounts] = useState(false);

	const toast = useToast();

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const [prodRes, gameRes, catRes] = await Promise.all([
				apiRequest<SanPhamItem[]>('/san-pham?all=1'),
				apiRequest<TroChoiItem[]>('/tro-choi?all=1'),
				apiRequest<DanhMucItem[]>('/danh-muc?all=1'),
			]);
			const prods = Array.isArray(prodRes.data) ? prodRes.data : [];
			const gms = Array.isArray(gameRes.data) ? gameRes.data : [];
			const cats = Array.isArray(catRes.data) ? catRes.data : [];

			setProducts(prods);
			setGames(gms);
			setCategories(cats);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const loadProductAccounts = useCallback(async (productId: number, syncProductState = false) => {
		setLoadingAccounts(true);
		try {
			const res = await apiRequest<ProductAccountItem[]>(
				`/tai-khoan-game?id_san_pham=${productId}&all=1`,
			);
			const rows = Array.isArray(res.data) ? res.data : [];
			setProductAccounts(rows);
			if (syncProductState) {
				const inStock = rows.filter((r) => r.trang_thai === 'trong_kho').length;
				setSoLuongTon(inStock);
				setProducts((prev) =>
					prev.map((p) => (p.id_san_pham === productId ? { ...p, so_luong_ton: inStock } : p)),
				);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản của sản phẩm');
		} finally {
			setLoadingAccounts(false);
		}
	}, [toast]);

	const openCreate = () => {
		setEditingRow(null);
		setIdTroChoi(games[0]?.id_tro_choi ?? 0);
		setIdDanhMuc(categories[0]?.id_danh_muc ?? 0);
		setTenSanPham('');
		setGiaBan(0);
		setGiaGoc(0);
		setSoLuongTon(1);
		setNoiDungThongTin('Rank: Cao Thủ 15*\nSố Tướng: 80\nSố Skin: 120\nTình Trạng: Trắng thông tin');
		setMoTa('');
		setDuongDanAnh('');
		setTrangThai('dang_ban');
		setProductAccounts([]);
		setShowAddAccounts(false);
		setBulkAccountText('');
		setAccountSearch('');
		setAccountStatusFilter('all');
		setError('');
		setModalOpen(true);
	};

	const openEdit = (row: SanPhamItem) => {
		setEditingRow(row);
		setIdTroChoi(row.id_tro_choi);
		setIdDanhMuc(row.id_danh_muc);
		setTenSanPham(row.ten_san_pham);
		setGiaBan(Number(row.gia_ban ?? 0));
		setGiaGoc(Number(row.gia_goc ?? 0));
		setSoLuongTon(Number(row.so_luong_ton ?? 0));
		const existingSpecs = (row.thuoc_tinh ?? [])
			.map((attr) => {
				const val = attr.gia_tri?.[0]?.gia_tri ?? '';
				return val ? `${attr.ten_thuoc_tinh}: ${val}` : attr.ten_thuoc_tinh;
			})
			.join('\n');
		setNoiDungThongTin(existingSpecs);
		setMoTa(row.mo_ta ?? '');
		const currentImg =
			row.anh_san_pham?.find((a) => a.anh_dai_dien)?.duong_dan_anh ||
			row.anh_san_pham?.[0]?.duong_dan_anh ||
			'';
		setDuongDanAnh(currentImg);
		setTrangThai(row.trang_thai === 'dang_ban' ? 'dang_ban' : 'ngung_ban');
		setProductAccounts([]);
		setShowAddAccounts(false);
		setBulkAccountText('');
		setBulkGiaNhap(0);
		setAccountSearch('');
		setAccountStatusFilter('all');
		setError('');
		setModalOpen(true);
		void loadProductAccounts(row.id_san_pham, false);
	};

	const handleImportTxtToProduct = async (file: File | undefined) => {
		if (!file) return;
		try {
			const text = await file.text();
			const cleanLines = text
				.split(/\r?\n/)
				.map((l) => l.trim())
				.filter((l) => l.includes('|'));
			if (cleanLines.length === 0) {
				toast.error('File .txt không có dòng nào đúng định dạng taikhoan|matkhau');
				return;
			}
			setBulkAccountText((prev) => (prev.trim() ? `${prev.trim()}\n${cleanLines.join('\n')}` : cleanLines.join('\n')));
			toast.success(`Đã nạp ${cleanLines.length} tài khoản từ file ${file.name}`);
		} catch {
			toast.error('Không thể đọc file .txt');
		}
	};

	const handleAddAccountsToProduct = async () => {
		if (!editingRow) return;
		if (!bulkAccountText.trim()) {
			toast.error('Vui lòng nhập danh sách tài khoản theo dạng taikhoan|matkhau');
			return;
		}
		setAddingAccounts(true);
		try {
			const res = await apiRequest('/tai-khoan-game/them-nhieu', {
				method: 'POST',
				body: JSON.stringify({
					id_san_pham: editingRow.id_san_pham,
					danh_sach_tai_khoan: bulkAccountText,
					gia_nhap: bulkGiaNhap,
					trang_thai: 'trong_kho',
				}),
			});
			clearHomeCache();
			setBulkAccountText('');
			setShowAddAccounts(false);
			toast.success(res.message || 'Đã thêm tài khoản vào sản phẩm');
			await loadProductAccounts(editingRow.id_san_pham, true);
			await fetchData();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Thêm tài khoản thất bại');
		} finally {
			setAddingAccounts(false);
		}
	};

	const handleDeleteProductAccount = async (acc: ProductAccountItem) => {
		if (!editingRow) return;
		const displayAcc = acc.tai_khoan_giai_ma || `#${acc.id_tai_khoan_game}`;
		if (!window.confirm(`Bạn có chắc chắn muốn xóa tài khoản "${displayAcc}" khỏi sản phẩm này?`)) return;
		setDeletingAccountId(acc.id_tai_khoan_game);
		try {
			await apiRequest('/tai-khoan-game/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_tai_khoan_game: acc.id_tai_khoan_game }),
			});
			clearHomeCache();
			toast.success(`Đã xóa tài khoản #${acc.id_tai_khoan_game}`);
			await loadProductAccounts(editingRow.id_san_pham, true);
			await fetchData();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Xóa tài khoản thất bại');
		} finally {
			setDeletingAccountId(null);
		}
	};

	const handleDeleteSoldProductAccounts = async () => {
		if (!editingRow) return;
		const soldIds = productAccounts
			.filter((a) => a.trang_thai === 'da_ban')
			.map((a) => a.id_tai_khoan_game);
		if (soldIds.length === 0) return;
		if (!window.confirm(`Xóa ${soldIds.length} tài khoản đã bán khỏi sản phẩm này? (Đơn hàng của khách vẫn được giữ nguyên)`)) {
			return;
		}
		setDeletingSoldAccounts(true);
		try {
			const res = await apiRequest('/tai-khoan-game/xoa-da-ban', {
				method: 'POST',
				body: JSON.stringify({ ids: soldIds }),
			});
			clearHomeCache();
			toast.success(res.message || `Đã xóa ${soldIds.length} tài khoản đã bán`);
			await loadProductAccounts(editingRow.id_san_pham, true);
			await fetchData();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Xóa tài khoản đã bán thất bại');
		} finally {
			setDeletingSoldAccounts(false);
		}
	};

	const handleUploadProductImg = async (file: File | undefined) => {
		if (!file) return;
		setUploadingImg(true);
		setError('');
		try {
			const res = await apiUploadFile('/upload-anh', file);
			if (res.data?.url) {
				setDuongDanAnh(res.data.url);
				toast.success('Đã tải ảnh sản phẩm lên thành công');
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Tải ảnh lên thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setUploadingImg(false);
		}
	};

	const handleToggleStatus = async (row: SanPhamItem) => {
		const nextStatus = row.trang_thai === 'dang_ban' ? 'ngung_ban' : 'dang_ban';
		try {
			await apiRequest('/san-pham/cap-nhat', {
				method: 'POST',
				body: JSON.stringify({
					id_san_pham: row.id_san_pham,
					trang_thai: nextStatus,
				}),
			});
			clearHomeCache();
			setProducts((prev) =>
				prev.map((item) =>
					item.id_san_pham === row.id_san_pham ? { ...item, trang_thai: nextStatus } : item,
				),
			);
			toast.success(nextStatus === 'dang_ban' ? 'Đã bật sản phẩm Hoạt động' : 'Đã tạm tắt sản phẩm');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');

		try {
			const payload = {
				id_tro_choi: idTroChoi,
				id_danh_muc: idDanhMuc,
				ten_san_pham: tenSanPham.trim(),
				gia_ban: giaBan,
				gia_goc: giaGoc,
				so_luong_ton: soLuongTon,
				noi_dung_thong_tin: noiDungThongTin,
				mo_ta: moTa,
				duong_dan_anh: duongDanAnh.trim() || undefined,
				trang_thai: trangThai,
			};

			if (editingRow) {
				await apiRequest('/san-pham/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({
						id_san_pham: editingRow.id_san_pham,
						...payload,
					}),
				});
				toast.success('Cập nhật sản phẩm thành công');
			} else {
				await apiRequest('/san-pham/them', {
					method: 'POST',
					body: JSON.stringify(payload),
				});
				toast.success('Thêm sản phẩm mới thành công');
			}

			clearHomeCache();
			setModalOpen(false);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu sản phẩm thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (row: SanPhamItem) => {
		if (!window.confirm(`Bạn có chắc chắn muốn xóa sản phẩm "${row.ten_san_pham}"?`)) return;
		try {
			await apiRequest('/san-pham/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_san_pham: row.id_san_pham }),
			});
			clearHomeCache();
			toast.success('Đã xóa sản phẩm thành công');
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa sản phẩm thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const getGameName = (row: SanPhamItem) =>
		row.tro_choi?.ten_tro_choi ?? games.find((g) => g.id_tro_choi === row.id_tro_choi)?.ten_tro_choi ?? `#${row.id_tro_choi}`;

	const getCategoryName = (row: SanPhamItem) =>
		row.danh_muc?.ten_danh_muc ?? categories.find((c) => c.id_danh_muc === row.id_danh_muc)?.ten_danh_muc ?? `#${row.id_danh_muc}`;

	const visibleRows = products.filter((p) => {
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		return (
			p.ten_san_pham.toLowerCase().includes(q) ||
			getGameName(p).toLowerCase().includes(q) ||
			getCategoryName(p).toLowerCase().includes(q)
		);
	});

	return (
		<AdminLayout title="Quản lý Sản phẩm">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div className="admin-toolbar">
					<input
						type="text"
						placeholder="Tìm sản phẩm, trò chơi, danh mục..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="admin-search-input"
					/>

					<button
						type="button"
						onClick={openCreate}
						style={{
							padding: '10px 18px',
							borderRadius: '10px',
							border: 'none',
							background: 'var(--gradient-primary)',
							color: '#fff',
							fontWeight: 700,
							fontSize: '0.9rem',
							cursor: 'pointer',
							boxShadow: '0 4px 12px var(--shadow-lg)',
						}}
					>
						+ Thêm sản phẩm
					</button>
				</div>

				{error && (
					<div
						style={{
							background: '#fef2f2',
							border: '1px solid #fecaca',
							color: '#b91c1c',
							padding: '10px 14px',
							borderRadius: '10px',
							marginBottom: '16px',
							fontSize: '0.88rem',
							fontWeight: 600,
						}}
					>
						{error}
					</div>
				)}

				{loading ? (
					<div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-light)' }}>
						Đang tải danh sách sản phẩm...
					</div>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>Hình ảnh</th>
										<th>Tên sản phẩm</th>
										<th>Trò chơi</th>
										<th>Danh mục</th>
										<th>Giá bán</th>
										<th>Tồn kho</th>
										<th>Trạng thái</th>
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{visibleRows.map((row) => {
										const isActive = row.trang_thai === 'dang_ban';
										const rawImg =
											row.anh_san_pham?.find((a) => a.anh_dai_dien)?.duong_dan_anh ||
											row.anh_san_pham?.[0]?.duong_dan_anh;
										const thumbUrl = rawImg && !rawImg.includes('cdn.shopacc.vn') ? rawImg : FALLBACK_THUMB;
										return (
											<tr key={row.id_san_pham}>
												<td><strong>#{row.id_san_pham}</strong></td>
												<td>
													<img
														src={thumbUrl}
														alt={row.ten_san_pham}
														style={{ width: '64px', height: '42px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border)', display: 'block' }}
													/>
												</td>
												<td style={{ maxWidth: '250px', fontWeight: 600 }}>{row.ten_san_pham}</td>
												<td>{getGameName(row)}</td>
												<td>{getCategoryName(row)}</td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>
													{formatCurrencyVND(Number(row.gia_ban ?? 0))}
												</td>
												<td>{row.so_luong_ton}</td>
												<td>
													<button
														type="button"
														onClick={() => handleToggleStatus(row)}
														title="Bấm để chuyển đổi trạng thái"
														style={{
															padding: '6px 14px',
															borderRadius: '999px',
															border: isActive ? '1px solid #10b981' : '1px solid #d1d5db',
															background: isActive ? '#d1fae5' : '#f3f4f6',
															color: isActive ? '#065f46' : '#6b7280',
															fontWeight: 700,
															fontSize: '0.8rem',
															cursor: 'pointer',
															transition: 'all 0.15s',
														}}
													>
														{isActive ? 'Hoạt động' : 'Tạm tắt'}
													</button>
												</td>
												<td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
													<button
														type="button"
														onClick={() => openEdit(row)}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															border: '1px solid var(--primary)',
															background: '#fff',
															color: 'var(--primary)',
															fontWeight: 600,
															fontSize: '0.82rem',
															cursor: 'pointer',
															marginRight: '6px',
														}}
													>
														Sửa
													</button>
													<button
														type="button"
														onClick={() => handleDelete(row)}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															border: '1px solid #fecaca',
															background: '#fef2f2',
															color: '#b91c1c',
															fontWeight: 600,
															fontSize: '0.82rem',
															cursor: 'pointer',
														}}
													>
														Xóa
													</button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{visibleRows.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
									Không tìm thấy sản phẩm phù hợp
								</div>
							) : (
								visibleRows.map((row) => {
									const isActive = row.trang_thai === 'dang_ban';
									const rawImg =
										row.anh_san_pham?.find((a) => a.anh_dai_dien)?.duong_dan_anh ||
										row.anh_san_pham?.[0]?.duong_dan_anh;
									const thumbUrl = rawImg && !rawImg.includes('cdn.shopacc.vn') ? rawImg : FALLBACK_THUMB;
									return (
										<div key={row.id_san_pham} className="admin-mobile-card">
											<div className="admin-mobile-card-head">
												<div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
													<img
														src={thumbUrl}
														alt={row.ten_san_pham}
														style={{ width: '56px', height: '42px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)', flexShrink: 0 }}
													/>
													<div style={{ minWidth: 0 }}>
														<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>
															#{row.id_san_pham} • {getGameName(row)}
														</div>
														<div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)', wordBreak: 'break-word' }}>
															{row.ten_san_pham}
														</div>
													</div>
												</div>
												<button
													type="button"
													onClick={() => handleToggleStatus(row)}
													style={{
														padding: '4px 10px',
														borderRadius: '999px',
														border: isActive ? '1px solid #10b981' : '1px solid #d1d5db',
														background: isActive ? '#d1fae5' : '#f3f4f6',
														color: isActive ? '#065f46' : '#6b7280',
														fontWeight: 700,
														fontSize: '0.74rem',
														cursor: 'pointer',
														flexShrink: 0,
													}}
												>
													{isActive ? 'Hoạt động' : 'Tạm tắt'}
												</button>
											</div>
											<div className="admin-mobile-card-rows">
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Danh mục</span>
													<span style={{ fontWeight: 600 }}>{getCategoryName(row)}</span>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Giá bán</span>
													<strong style={{ color: 'var(--primary-dark)' }}>{formatCurrencyVND(Number(row.gia_ban ?? 0))}</strong>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Tồn kho</span>
													<strong>{row.so_luong_ton}</strong>
												</div>
											</div>
											<div className="admin-mobile-card-actions">
												<button
													type="button"
													onClick={() => openEdit(row)}
													style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
												>
													Sửa &amp; Xem acc
												</button>
												<button
													type="button"
													onClick={() => handleDelete(row)}
													style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
												>
													Xóa
												</button>
											</div>
										</div>
									);
								})
							)}
						</div>
					</>
				)}
			</div>

			{/* Modal Thêm / Sửa Sản phẩm */}
			{modalOpen && (
				<div className="admin-modal-overlay">
					<div
						className="admin-modal-card"
						style={{ maxWidth: editingRow ? '780px' : '580px' }}
					>
						<h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', marginBottom: '18px' }}>
							{editingRow ? `Cập nhật sản phẩm #${editingRow.id_san_pham}` : 'Thêm mới sản phẩm'}
						</h2>

						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Trò chơi
									</label>
									<select
										required
										value={idTroChoi}
										onChange={(e) => setIdTroChoi(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										{games.map((g) => (
											<option key={g.id_tro_choi} value={g.id_tro_choi}>
												{g.ten_tro_choi}
											</option>
										))}
									</select>
								</div>

								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Danh mục
									</label>
									<select
										required
										value={idDanhMuc}
										onChange={(e) => setIdDanhMuc(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										{categories.map((c) => (
											<option key={c.id_danh_muc} value={c.id_danh_muc}>
												{c.ten_danh_muc}
											</option>
										))}
									</select>
								</div>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Tên sản phẩm
								</label>
								<input
									type="text"
									required
									value={tenSanPham}
									onChange={(e) => setTenSanPham(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							{/* Hình ảnh sản phẩm: Xem trước + URL + Chọn file ảnh */}
							<div style={{ background: '#fffaf5', border: '1px solid var(--border)', borderRadius: '12px', padding: '14px' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
									<label style={{ fontWeight: 700, fontSize: '0.84rem' }}>
										Hình ảnh đại diện sản phẩm
									</label>
									<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
										{duongDanAnh && (
											<button
												type="button"
												onClick={() => setDuongDanAnh('')}
												style={{
													padding: '5px 10px',
													borderRadius: '8px',
													border: '1px solid #fecaca',
													background: '#fef2f2',
													color: '#b91c1c',
													fontWeight: 700,
													fontSize: '0.78rem',
													cursor: 'pointer',
												}}
											>
												Xóa ảnh
											</button>
										)}
										<label
											style={{
												padding: '5px 12px',
												borderRadius: '8px',
												border: '1px solid var(--primary)',
												background: '#fff4e6',
												color: 'var(--primary-dark)',
												fontWeight: 700,
												fontSize: '0.8rem',
												cursor: uploadingImg ? 'not-allowed' : 'pointer',
											}}
										>
											{uploadingImg ? 'Đang tải ảnh...' : 'Chọn file ảnh'}
											<input
												type="file"
												accept="image/*"
												disabled={uploadingImg}
												onChange={(e) => {
													handleUploadProductImg(e.target.files?.[0]);
													e.target.value = '';
												}}
												style={{ display: 'none' }}
											/>
										</label>
									</div>
								</div>

								<div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
									{duongDanAnh && (
										<img
											src={duongDanAnh.includes('cdn.shopacc.vn') ? FALLBACK_THUMB : duongDanAnh}
											alt="Preview"
											style={{ width: '90px', height: '60px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)', flexShrink: 0 }}
										/>
									)}
									{duongDanAnh.startsWith('data:image/') ? (
										<div style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1.5px solid #10b981', background: '#ecfdf5', color: '#065f46', fontSize: '0.84rem', fontWeight: 700 }}>
											✓ Đã chọn file ảnh từ máy tính (bấm &ldquo;Chọn file ảnh&rdquo; để đổi hoặc &ldquo;Xóa ảnh&rdquo; để nhập link URL)
										</div>
									) : (
										<input
											type="text"
											placeholder="Dán link URL ảnh hoặc bấm Chọn file ảnh..."
											value={duongDanAnh}
											onChange={(e) => setDuongDanAnh(e.target.value)}
											style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
										/>
									)}
								</div>
							</div>

							<div className="admin-grid-3">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Giá bán
									</label>
									<input
										type="number"
										required
										value={giaBan}
										onChange={(e) => setGiaBan(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Giá gốc
									</label>
									<input
										type="number"
										value={giaGoc}
										onChange={(e) => setGiaGoc(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Số lượng tồn
									</label>
									<input
										type="number"
										value={soLuongTon}
										onChange={(e) => setSoLuongTon(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
							</div>

							{/* Nội dung các ô thuộc tính dấu tích ✔ trên thẻ sản phẩm */}
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Thông tin nổi bật trên thẻ Acc (mỗi dòng 1 ô dấu tích ✔)
								</label>
								<textarea
									rows={4}
									placeholder={'Rank: Cao Thủ 15*\nSố Tướng: 76\nSố Skin: 117\nTình Trạng: Full thông tin klk số thay ngay, giao mail'}
									value={noiDungThongTin}
									onChange={(e) => setNoiDungThongTin(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
								{noiDungThongTin.trim() !== '' && (
									<div style={{ marginTop: '8px', padding: '10px 12px', borderRadius: '10px', background: '#fffaf5', border: '1px solid var(--border)' }}>
										<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)', marginBottom: '6px' }}>
											Xem trước các ô thông tin trên thẻ sản phẩm:
										</div>
										<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
											{noiDungThongTin
												.split(/\r?\n/)
												.map((s) => s.trim())
												.filter(Boolean)
												.slice(0, 6)
												.map((line, idx) => (
													<div
														key={idx}
														style={{
															background: PREVIEW_BADGE_COLORS[idx % PREVIEW_BADGE_COLORS.length],
															color: '#ffffff',
															padding: '6px 9px',
															borderRadius: '7px',
															fontSize: '0.74rem',
															fontWeight: 800,
															textTransform: 'uppercase',
															display: 'flex',
															alignItems: 'flex-start',
															gap: '5px',
														}}
													>
														<span>✔</span>
														<span>{line}</span>
													</div>
												))}
										</div>
									</div>
								)}
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Mô tả chi tiết
								</label>
								<textarea
									rows={3}
									value={moTa}
									onChange={(e) => setMoTa(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							{/* Select Trạng thái: Hoạt động / Tạm tắt */}
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Trạng thái hiển thị
								</label>
								<select
									value={trangThai}
									onChange={(e) => setTrangThai(e.target.value as 'dang_ban' | 'ngung_ban')}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
								>
									<option value="dang_ban">Hoạt động</option>
									<option value="ngung_ban">Tạm tắt</option>
								</select>
							</div>

							{/* Danh sách tài khoản thuộc sản phẩm (chỉ hiện khi Sửa sản phẩm) */}
							{editingRow && (() => {
								const inStockCount = productAccounts.filter((a) => a.trang_thai === 'trong_kho').length;
								const soldCount = productAccounts.filter((a) => a.trang_thai === 'da_ban').length;
								const filteredAccs = productAccounts.filter((a) => {
									if (accountStatusFilter !== 'all' && a.trang_thai !== accountStatusFilter) {
										return false;
									}
									if (!accountSearch.trim()) return true;
									const q = accountSearch.trim().toLowerCase();
									const line = `${a.id_tai_khoan_game} ${a.tai_khoan_giai_ma || ''} ${a.mat_khau_giai_ma || ''}`.toLowerCase();
									return line.includes(q);
								});

								return (
									<div
										style={{
											background: '#fffaf5',
											border: '1.5px solid var(--border)',
											borderRadius: '14px',
											padding: '16px',
											marginTop: '4px',
										}}
									>
										<div
											style={{
												display: 'flex',
												justifyContent: 'space-between',
												alignItems: 'center',
												flexWrap: 'wrap',
												gap: '10px',
												marginBottom: '12px',
											}}
										>
											<div>
												<div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text)' }}>
													Danh sách tài khoản trong sản phẩm ({productAccounts.length})
												</div>
												<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', marginTop: '2px' }}>
													Trong kho: <strong style={{ color: '#065f46' }}>{inStockCount}</strong> • Đã bán:{' '}
													<strong>{soldCount}</strong>
												</div>
											</div>

											<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
												{soldCount > 0 && (
													<button
														type="button"
														disabled={deletingSoldAccounts}
														onClick={handleDeleteSoldProductAccounts}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															border: '1px solid #fecaca',
															background: '#fef2f2',
															color: '#b91c1c',
															fontWeight: 700,
															fontSize: '0.78rem',
															cursor: deletingSoldAccounts ? 'not-allowed' : 'pointer',
														}}
													>
														{deletingSoldAccounts ? 'Đang xóa...' : `Xóa acc đã bán (${soldCount})`}
													</button>
												)}
												<button
													type="button"
													onClick={() => setShowAddAccounts((v) => !v)}
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: 'none',
														background: showAddAccounts ? '#64748b' : 'var(--gradient-primary)',
														color: '#fff',
														fontWeight: 700,
														fontSize: '0.8rem',
														cursor: 'pointer',
													}}
												>
													{showAddAccounts ? 'Đóng khung thêm' : '+ Thêm tài khoản'}
												</button>
											</div>
										</div>

										{/* Khung thêm nhanh tài khoản vào sản phẩm */}
										{showAddAccounts && (
											<div
												style={{
													background: '#ffffff',
													border: '1px solid #fed7aa',
													borderRadius: '10px',
													padding: '12px',
													marginBottom: '12px',
												}}
											>
												<div
													style={{
														display: 'flex',
														justifyContent: 'space-between',
														alignItems: 'center',
														marginBottom: '6px',
														flexWrap: 'wrap',
														gap: '8px',
													}}
												>
													<span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)' }}>
														Nhập mỗi dòng 1 acc (taikhoan|matkhau hoặc taikhoan|matkhau|gmail|passgmail)
													</span>
													<label
														style={{
															padding: '4px 10px',
															borderRadius: '6px',
															border: '1px solid var(--primary)',
															background: '#fff4e6',
															color: 'var(--primary-dark)',
															fontWeight: 700,
															fontSize: '0.76rem',
															cursor: 'pointer',
														}}
													>
														Chọn file .txt
														<input
															type="file"
															accept=".txt,text/plain"
															onChange={(e) => {
																void handleImportTxtToProduct(e.target.files?.[0]);
																e.target.value = '';
															}}
															style={{ display: 'none' }}
														/>
													</label>
												</div>

												<textarea
													rows={4}
													placeholder={'acc01|matkhau01\nacc02|matkhau02|mail02@gmail.com|passmail02'}
													value={bulkAccountText}
													onChange={(e) => setBulkAccountText(e.target.value)}
													style={{
														width: '100%',
														padding: '8px 10px',
														borderRadius: '8px',
														border: '1.5px solid var(--border)',
														fontFamily: 'monospace',
														fontSize: '0.82rem',
														boxSizing: 'border-box',
													}}
												/>

												<div
													style={{
														display: 'flex',
														justifyContent: 'space-between',
														alignItems: 'center',
														gap: '10px',
														marginTop: '8px',
														flexWrap: 'wrap',
													}}
												>
													<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
														<span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-light)' }}>
															Giá nhập (VNĐ):
														</span>
														<input
															type="number"
															value={bulkGiaNhap}
															onChange={(e) => setBulkGiaNhap(Number(e.target.value))}
															style={{
																width: '110px',
																padding: '5px 8px',
																borderRadius: '6px',
																border: '1px solid var(--border)',
																fontSize: '0.82rem',
															}}
														/>
													</div>
													<button
														type="button"
														disabled={addingAccounts}
														onClick={handleAddAccountsToProduct}
														style={{
															padding: '7px 14px',
															borderRadius: '8px',
															border: 'none',
															background: '#16a34a',
															color: '#fff',
															fontWeight: 700,
															fontSize: '0.82rem',
															cursor: addingAccounts ? 'not-allowed' : 'pointer',
														}}
													>
														{addingAccounts ? 'Đang thêm...' : 'Thêm vào sản phẩm này'}
													</button>
												</div>
											</div>
										)}

										{/* Bộ lọc tìm kiếm danh sách acc */}
										<div
											style={{
												display: 'flex',
												justifyContent: 'space-between',
												alignItems: 'center',
												gap: '8px',
												flexWrap: 'wrap',
												marginBottom: '10px',
											}}
										>
											<input
												type="text"
												placeholder="Tìm tài khoản, mật khẩu, ID..."
												value={accountSearch}
												onChange={(e) => setAccountSearch(e.target.value)}
												style={{
													flex: '1 1 180px',
													padding: '7px 10px',
													borderRadius: '8px',
													border: '1px solid var(--border)',
													fontSize: '0.82rem',
													background: '#fff',
												}}
											/>
										<div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
												{[
													{ key: 'all', label: `Tất cả (${productAccounts.length})` },
													{ key: 'trong_kho', label: `Trong kho (${inStockCount})` },
													{ key: 'da_ban', label: `Đã bán (${soldCount})` },
												].map((tab) => {
													const active = accountStatusFilter === tab.key;
													return (
														<button
															key={tab.key}
															type="button"
															onClick={() => setAccountStatusFilter(tab.key as typeof accountStatusFilter)}
															style={{
																padding: '5px 10px',
																borderRadius: '7px',
																border: active ? 'none' : '1px solid var(--border)',
																background: active ? 'var(--primary)' : '#fff',
																color: active ? '#fff' : 'var(--text)',
																fontWeight: 700,
																fontSize: '0.76rem',
																cursor: 'pointer',
															}}
														>
															{tab.label}
														</button>
													);
												})}
											</div>
										</div>

										{/* Bảng danh sách tài khoản */}
										<div
											className="data-table-wrap"
											style={{
												maxHeight: '260px',
												overflowY: 'auto',
												background: '#ffffff',
												borderRadius: '10px',
												border: '1px solid var(--border)',
											}}
										>
											{loadingAccounts ? (
												<div style={{ padding: '20px', textAlign: 'center', fontSize: '0.84rem', color: 'var(--text-light)' }}>
													Đang tải danh sách tài khoản...
												</div>
											) : filteredAccs.length === 0 ? (
												<div style={{ padding: '20px', textAlign: 'center', fontSize: '0.84rem', color: 'var(--text-light)' }}>
													Chưa có tài khoản nào phù hợp trong sản phẩm này.
												</div>
											) : (
												<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
													<thead>
														<tr style={{ background: '#fff4e6', textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
															<th style={{ padding: '8px 10px', width: '58px' }}>ID</th>
															<th style={{ padding: '8px 10px' }}>Thông tin tài khoản</th>
															<th style={{ padding: '8px 10px', width: '92px' }}>Trạng thái</th>
															<th style={{ padding: '8px 10px', width: '64px', textAlign: 'right' }}>Xóa</th>
														</tr>
													</thead>
													<tbody>
														{filteredAccs.map((acc) => {
															const u = acc.tai_khoan_giai_ma || '';
															const p = acc.mat_khau_giai_ma || '';
															const fullLine = p ? `${u}|${p}` : u || `#${acc.id_tai_khoan_game}`;
															const isSold = acc.trang_thai === 'da_ban';
															const isInStock = acc.trang_thai === 'trong_kho';
															return (
																<tr key={acc.id_tai_khoan_game} style={{ borderBottom: '1px solid #f3f4f6' }}>
																	<td style={{ padding: '7px 10px', fontWeight: 700, color: 'var(--text-light)' }}>
																		#{acc.id_tai_khoan_game}
																	</td>
																	<td
																		title={fullLine}
																		style={{
																			padding: '7px 10px',
																			fontFamily: 'monospace',
																			fontSize: '0.8rem',
																			wordBreak: 'break-all',
																			color: 'var(--text)',
																		}}
																	>
																		{fullLine}
																	</td>
																	<td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
																		<span
																			style={{
																				padding: '3px 8px',
																				borderRadius: '999px',
																				fontSize: '0.72rem',
																				fontWeight: 700,
																				background: isInStock ? '#dcfce7' : isSold ? '#f1f5f9' : '#fee2e2',
																				color: isInStock ? '#166534' : isSold ? '#475569' : '#b91c1c',
																			}}
																		>
																			{isInStock ? 'Trong kho' : isSold ? 'Đã bán' : acc.trang_thai}
																		</span>
																	</td>
																	<td style={{ padding: '7px 10px', textAlign: 'right' }}>
																		<button
																			type="button"
																			disabled={deletingAccountId === acc.id_tai_khoan_game}
																			onClick={() => handleDeleteProductAccount(acc)}
																			style={{
																				padding: '4px 10px',
																				borderRadius: '6px',
																				border: '1px solid #fecaca',
																				background: '#fef2f2',
																				color: '#b91c1c',
																				fontWeight: 700,
																				fontSize: '0.76rem',
																				cursor:
																					deletingAccountId === acc.id_tai_khoan_game
																						? 'not-allowed'
																						: 'pointer',
																			}}
																		>
																			{deletingAccountId === acc.id_tai_khoan_game ? '...' : 'Xóa'}
																		</button>
																	</td>
																</tr>
															);
														})}
													</tbody>
												</table>
											)}
										</div>
									</div>
								);
							})()}

							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
								<button
									type="button"
									onClick={() => setModalOpen(false)}
									style={{
										padding: '9px 16px',
										borderRadius: '8px',
										border: '1px solid var(--border)',
										background: '#fff',
										color: 'var(--text)',
										fontWeight: 600,
										cursor: 'pointer',
									}}
								>
									Hủy
								</button>
								<button
									type="submit"
									disabled={saving}
									style={{
										padding: '9px 18px',
										borderRadius: '8px',
										border: 'none',
										background: 'var(--gradient-primary)',
										color: '#fff',
										fontWeight: 700,
										cursor: saving ? 'not-allowed' : 'pointer',
									}}
								>
									{saving ? 'Đang lưu...' : 'Lưu lại'}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</AdminLayout>
	);
}
