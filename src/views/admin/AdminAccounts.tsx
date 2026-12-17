'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest, apiUploadFile } from '../../services/api';
import { clearHomeCache } from '../../services/homeCache';
import { formatCurrencyVND } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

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
}

interface TaiKhoanItem {
	id_tai_khoan_game: number;
	id_san_pham: number;
	gia_nhap: number;
	ghi_chu?: string;
	trang_thai: string;
	san_pham?: {
		ten_san_pham: string;
		id_danh_muc: number;
		id_tro_choi: number;
		danh_muc?: { ten_danh_muc: string };
		tro_choi?: { ten_tro_choi: string };
	};
	anh?: { id_anh_tai_khoan_game: number; duong_dan_anh: string }[];
}

const ACCOUNT_STATUS_LABELS: Record<string, { label: string; tone: string }> = {
	trong_kho: { label: 'Trong kho', tone: 'success' },
	da_dat: { label: 'Đã đặt', tone: 'warning' },
	da_ban: { label: 'Đã bán', tone: 'danger' },
	an: { label: 'Ẩn', tone: 'warning' },
	loi: { label: 'Lỗi', tone: 'danger' },
};

export default function AdminAccounts(): JSX.Element {
	const [accounts, setAccounts] = useState<TaiKhoanItem[]>([]);
	const [games, setGames] = useState<TroChoiItem[]>([]);
	const [categories, setCategories] = useState<DanhMucItem[]>([]);
	const [products, setProducts] = useState<SanPhamItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');
	const [search, setSearch] = useState('');
	const [statusFilter, setStatusFilter] = useState<'all' | 'trong_kho' | 'da_ban' | 'other'>('all');
	const [deletingSold, setDeletingSold] = useState(false);

	// Modal state
	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<TaiKhoanItem | null>(null);
	const [loaiAcc, setLoaiAcc] = useState<'random' | 'danh_muc'>('random');
	const [productMode, setProductMode] = useState<'new' | 'existing'>('new');
	const [selectedGameId, setSelectedGameId] = useState<number>(0);
	const [selectedCatId, setSelectedCatId] = useState<number>(0);
	const [selectedProductId, setSelectedProductId] = useState<number>(0);
	const [tenSanPhamMoi, setTenSanPhamMoi] = useState('');
	const [giaBanMoi, setGiaBanMoi] = useState<number>(0);
	const [giaGocMoi, setGiaGocMoi] = useState<number>(0);
	const [noiDungThongTin, setNoiDungThongTin] = useState('');
	const [bulkText, setBulkText] = useState('');
	const [editUsername, setEditUsername] = useState('');
	const [editPassword, setEditPassword] = useState('');
	const [giaNhap, setGiaNhap] = useState<number>(0);
	const [ghiChu, setGhiChu] = useState('');
	const [trangThai, setTrangThai] = useState('trong_kho');
	const [imageUrlsText, setImageUrlsText] = useState('');
	const [uploadingImg, setUploadingImg] = useState(false);
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fileInputRef = useRef<HTMLInputElement>(null);

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const [accRes, gameRes, catRes, prodRes] = await Promise.all([
				apiRequest<TaiKhoanItem[]>('/tai-khoan-game?all=1'),
				apiRequest<TroChoiItem[]>('/tro-choi?all=1'),
				apiRequest<DanhMucItem[]>('/danh-muc?all=1'),
				apiRequest<SanPhamItem[]>('/san-pham?all=1'),
			]);
			const gms = Array.isArray(gameRes.data) ? gameRes.data : [];
			const cats = Array.isArray(catRes.data) ? catRes.data : [];
			const prods = Array.isArray(prodRes.data) ? prodRes.data : [];

			setAccounts(Array.isArray(accRes.data) ? accRes.data : []);
			setGames(gms);
			setCategories(cats);
			setProducts(prods);

			if (gms.length > 0 && selectedGameId === 0) setSelectedGameId(gms[0].id_tro_choi);
			if (cats.length > 0 && selectedCatId === 0) setSelectedCatId(cats[0].id_danh_muc);
			if (prods.length > 0 && selectedProductId === 0) setSelectedProductId(prods[0].id_san_pham);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kho');
		} finally {
			setLoading(false);
		}
	}, [selectedGameId, selectedCatId, selectedProductId]);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const openBulkCreate = () => {
		setEditingRow(null);
		setLoaiAcc('random');
		setProductMode('new');
		setSelectedGameId(games[0]?.id_tro_choi ?? 0);
		setSelectedCatId(categories[0]?.id_danh_muc ?? 0);
		setTenSanPhamMoi('');
		setGiaBanMoi(0);
		setGiaGocMoi(0);
		setNoiDungThongTin('Rank: Cao Thủ 15*\nSố Tướng: 80\nSố Skin: 120\nTình Trạng: Trắng thông tin');
		setBulkText('');
		setGiaNhap(0);
		setGhiChu('');
		setTrangThai('trong_kho');
		setImageUrlsText('');
		setError('');
		setModalOpen(true);
	};

	const openEdit = (row: TaiKhoanItem) => {
		setEditingRow(row);
		setProductMode('existing');
		setSelectedGameId(row.san_pham?.id_tro_choi ?? games[0]?.id_tro_choi ?? 0);
		setSelectedCatId(row.san_pham?.id_danh_muc ?? 0);
		setSelectedProductId(row.id_san_pham);
		setLoaiAcc(row.anh && row.anh.length > 0 ? 'danh_muc' : 'random');
		setEditUsername('');
		setEditPassword('');
		setGiaNhap(Number(row.gia_nhap ?? 0));
		setGhiChu(row.ghi_chu ?? '');
		setTrangThai(row.trang_thai);
		setImageUrlsText((row.anh ?? []).map((a) => a.duong_dan_anh).join('\n'));
		setError('');
		setModalOpen(true);
	};

	const handleTxtUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (ev) => {
			const content = String(ev.target?.result ?? '');
			setBulkText((prev) => (prev.trim() ? `${prev.trim()}\n${content.trim()}` : content.trim()));
		};
		reader.readAsText(file);
		e.target.value = '';
	};

	const handleUploadImageFile = async (file: File | undefined) => {
		if (!file) return;
		setUploadingImg(true);
		setError('');
		try {
			const res = await apiUploadFile('/upload-anh', file);
			if (res.data?.url) {
				setImageUrlsText((prev) => (prev.trim() ? `${prev.trim()}\n${res.data!.url}` : res.data!.url));
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Tải ảnh lên thất bại');
		} finally {
			setUploadingImg(false);
		}
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');
		setSuccessMsg('');

		const imagesArray =
			loaiAcc === 'danh_muc'
				? imageUrlsText
						.split(/\r?\n/)
						.map((s) => s.trim())
						.filter(Boolean)
				: [];

		try {
			if (editingRow) {
				await apiRequest('/tai-khoan-game/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({
						id_tai_khoan_game: editingRow.id_tai_khoan_game,
						id_san_pham: selectedProductId,
						ten_dang_nhap_ma_hoa: editUsername || undefined,
						mat_khau_ma_hoa: editPassword || undefined,
						gia_nhap: giaNhap,
						ghi_chu: ghiChu,
						trang_thai: trangThai,
					}),
				});

				if (loaiAcc === 'danh_muc' && imagesArray.length > 0) {
					for (let i = 0; i < imagesArray.length; i++) {
						await apiRequest('/anh-tai-khoan-game/them', {
							method: 'POST',
							body: JSON.stringify({
								id_tai_khoan_game: editingRow.id_tai_khoan_game,
								duong_dan_anh: imagesArray[i],
								thu_tu: i + 1,
							}),
						});
					}
				}
				setSuccessMsg('Cập nhật tài khoản thành công');
				toast.success('Cập nhật tài khoản thành công');
			} else {
				const payload =
					productMode === 'new'
						? {
								id_tro_choi: selectedGameId,
								id_danh_muc: selectedCatId,
								ten_san_pham: tenSanPhamMoi.trim(),
								gia_ban: giaBanMoi,
								gia_goc: giaGocMoi || giaBanMoi,
								noi_dung_thong_tin: noiDungThongTin,
								danh_sach_tai_khoan: bulkText,
								gia_nhap: giaNhap,
								ghi_chu: ghiChu,
								trang_thai: trangThai,
								hinh_anh: imagesArray,
						  }
						: {
								id_san_pham: selectedProductId,
								noi_dung_thong_tin: noiDungThongTin,
								danh_sach_tai_khoan: bulkText,
								gia_nhap: giaNhap,
								ghi_chu: ghiChu,
								trang_thai: trangThai,
								hinh_anh: imagesArray,
						  };

				const res = await apiRequest('/tai-khoan-game/them-nhieu', {
					method: 'POST',
					body: JSON.stringify(payload),
				});
				setSuccessMsg(res.message);
				toast.success(res.message);
			}
			clearHomeCache();
			setModalOpen(false);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu dữ liệu thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (row: TaiKhoanItem) => {
		const confirmMsg =
			row.trang_thai === 'da_ban'
				? `Tài khoản #${row.id_tai_khoan_game} đã bán. Xóa khỏi kho sẽ vẫn giữ lại đơn hàng và thông tin tài khoản cho khách hàng. Bạn có chắc chắn muốn xóa?`
				: 'Bạn có chắc chắn muốn xóa tài khoản này?';
		if (!window.confirm(confirmMsg)) return;
		try {
			await apiRequest('/tai-khoan-game/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_tai_khoan_game: row.id_tai_khoan_game }),
			});
			toast.success(`Đã xóa tài khoản #${row.id_tai_khoan_game}`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const soldCount = accounts.filter((a) => a.trang_thai === 'da_ban').length;
	const inStockCount = accounts.filter((a) => a.trang_thai === 'trong_kho').length;

	const handleDeleteSold = async () => {
		if (soldCount === 0) return;
		if (
			!window.confirm(
				`Bạn có chắc chắn muốn xóa toàn bộ ${soldCount} tài khoản ĐÃ BÁN khỏi kho? Đơn hàng và thông tin tài khoản của khách hàng vẫn được giữ nguyên để khách xem lại.`,
			)
		) {
			return;
		}
		setDeletingSold(true);
		setError('');
		setSuccessMsg('');
		try {
			const res = await apiRequest<{ deleted_count: number; preserved_orders_count: number }>(
				'/tai-khoan-game/xoa-da-ban',
				{
					method: 'POST',
					body: JSON.stringify({}),
				},
			);
			const msg = res.message || `Đã xóa ${soldCount} tài khoản đã bán khỏi kho`;
			setSuccessMsg(msg);
			toast.success(msg);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa tài khoản đã bán thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setDeletingSold(false);
		}
	};

	const previewSpecLines = noiDungThongTin
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);

	const visibleAccounts = accounts.filter((a) => {
		if (statusFilter === 'trong_kho' && a.trang_thai !== 'trong_kho') return false;
		if (statusFilter === 'da_ban' && a.trang_thai !== 'da_ban') return false;
		if (statusFilter === 'other' && (a.trang_thai === 'trong_kho' || a.trang_thai === 'da_ban')) return false;
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		return (
			String(a.id_tai_khoan_game).includes(q) ||
			(a.san_pham?.ten_san_pham ?? '').toLowerCase().includes(q) ||
			(a.san_pham?.danh_muc?.ten_danh_muc ?? '').toLowerCase().includes(q) ||
			(a.ghi_chu ?? '').toLowerCase().includes(q)
		);
	});

	return (
		<AdminLayout title="Kho Tài khoản Game">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div className="admin-toolbar">
					<div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
						<input
							type="text"
							placeholder="Tìm theo ID, sản phẩm, danh mục..."
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							className="admin-search-input"
						/>

						<div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
							{[
								{ key: 'all', label: `Tất cả (${accounts.length})` },
								{ key: 'trong_kho', label: `Trong kho (${inStockCount})` },
								{ key: 'da_ban', label: `Đã bán (${soldCount})` },
								{
									key: 'other',
									label: `Khác (${Math.max(0, accounts.length - inStockCount - soldCount)})`,
								},
							].map((tab) => {
								const active = statusFilter === tab.key;
								return (
									<button
										key={tab.key}
										type="button"
										onClick={() => setStatusFilter(tab.key as typeof statusFilter)}
										style={{
											padding: '8px 12px',
											borderRadius: '8px',
											border: active ? 'none' : '1px solid var(--border)',
											background: active ? 'var(--gradient-primary)' : '#fffaf5',
											color: active ? '#fff' : 'var(--text)',
											fontWeight: 700,
											fontSize: '0.82rem',
											cursor: 'pointer',
										}}
									>
										{tab.label}
									</button>
								);
							})}
						</div>
					</div>

					<div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
						<button
							type="button"
							disabled={soldCount === 0 || deletingSold}
							onClick={handleDeleteSold}
							title="Xóa các acc đã bán khỏi kho nhưng vẫn giữ nguyên đơn hàng và thông tin acc cho khách hàng"
							style={{
								padding: '10px 16px',
								borderRadius: '10px',
								border: '1px solid #fecaca',
								background: soldCount === 0 ? '#f8fafc' : '#fef2f2',
								color: soldCount === 0 ? '#94a3b8' : '#b91c1c',
								fontWeight: 700,
								fontSize: '0.88rem',
								cursor: soldCount === 0 || deletingSold ? 'not-allowed' : 'pointer',
							}}
						>
							{deletingSold ? 'Đang xóa acc đã bán...' : `Xóa acc đã bán (${soldCount})`}
						</button>

						<button
							type="button"
							onClick={openBulkCreate}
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
							+ Nhập kho nhiều tài khoản
						</button>
					</div>
				</div>

				{successMsg && (
					<div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', fontWeight: 600, fontSize: '0.88rem' }}>
						{successMsg}
					</div>
				)}
				{error && (
					<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', fontWeight: 600, fontSize: '0.88rem' }}>
						{error}
					</div>
				)}

				{loading ? (
					<div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-light)' }}>
						Đang tải kho tài khoản...
					</div>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>Danh mục</th>
										<th>Sản phẩm</th>
										<th>Loại / Ảnh</th>
										<th>Giá nhập</th>
										<th>Trạng thái</th>
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{visibleAccounts.map((row) => {
										const imgCount = row.anh?.length ?? 0;
										return (
											<tr key={row.id_tai_khoan_game}>
												<td><strong>#{row.id_tai_khoan_game}</strong></td>
												<td>{row.san_pham?.danh_muc?.ten_danh_muc ?? '—'}</td>
												<td style={{ maxWidth: '280px', fontWeight: 600 }}>{row.san_pham?.ten_san_pham ?? `#${row.id_san_pham}`}</td>
												<td>
													<span className={`status-pill ${imgCount > 0 ? 'warning' : 'success'}`}>
														{imgCount > 0 ? `Acc Danh mục (${imgCount} ảnh)` : 'Acc Random'}
													</span>
												</td>
												<td>{formatCurrencyVND(Number(row.gia_nhap ?? 0))}</td>
												<td>
													{(() => {
														const st = ACCOUNT_STATUS_LABELS[row.trang_thai] ?? {
															label: row.trang_thai,
															tone: 'warning',
														};
														return <span className={`status-pill ${st.tone}`}>{st.label}</span>;
													})()}
												</td>
												<td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
													<button
														type="button"
														onClick={() => openEdit(row)}
														style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer', marginRight: '6px' }}
													>
														Sửa
													</button>
													<button
														type="button"
														onClick={() => handleDelete(row)}
														style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}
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
							{visibleAccounts.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
									Không có tài khoản nào phù hợp
								</div>
							) : (
								visibleAccounts.map((row) => {
									const imgCount = row.anh?.length ?? 0;
									const st = ACCOUNT_STATUS_LABELS[row.trang_thai] ?? {
										label: row.trang_thai,
										tone: 'warning',
									};
									return (
										<div key={row.id_tai_khoan_game} className="admin-mobile-card">
											<div className="admin-mobile-card-head">
												<div style={{ minWidth: 0 }}>
													<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>
														#{row.id_tai_khoan_game} • {row.san_pham?.danh_muc?.ten_danh_muc ?? '—'}
													</div>
													<div style={{ fontWeight: 700, fontSize: '0.9rem', wordBreak: 'break-word' }}>
														{row.san_pham?.ten_san_pham ?? `#${row.id_san_pham}`}
													</div>
												</div>
												<span className={`status-pill ${st.tone}`} style={{ flexShrink: 0 }}>
													{st.label}
												</span>
											</div>
											<div className="admin-mobile-card-rows">
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Loại</span>
													<span className={`status-pill ${imgCount > 0 ? 'warning' : 'success'}`}>
														{imgCount > 0 ? `Acc Danh mục (${imgCount} ảnh)` : 'Acc Random'}
													</span>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Giá nhập</span>
													<strong>{formatCurrencyVND(Number(row.gia_nhap ?? 0))}</strong>
												</div>
											</div>
											<div className="admin-mobile-card-actions">
												<button
													type="button"
													onClick={() => openEdit(row)}
													style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
												>
													Sửa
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

			{/* Modal Nhập kho nhiều tài khoản / Sửa tài khoản */}
			{modalOpen && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '680px' }}>
						<h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text)', marginBottom: '18px' }}>
							{editingRow ? `Cập nhật Tài khoản #${editingRow.id_tai_khoan_game}` : 'Nhập kho nhiều tài khoản'}
						</h2>

						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
							{/* Chọn Loại Acc */}
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
									Loại tài khoản
								</label>
								<div className="admin-grid-2">
									<button
										type="button"
										onClick={() => setLoaiAcc('random')}
										style={{
											padding: '10px',
											borderRadius: '10px',
											border: loaiAcc === 'random' ? '2px solid var(--primary)' : '1px solid var(--border)',
											background: loaiAcc === 'random' ? '#fff4e6' : '#fff',
											fontWeight: 700,
											cursor: 'pointer',
										}}
									>
										Acc Random (Không cần ảnh)
									</button>
									<button
										type="button"
										onClick={() => setLoaiAcc('danh_muc')}
										style={{
											padding: '10px',
											borderRadius: '10px',
											border: loaiAcc === 'danh_muc' ? '2px solid var(--primary)' : '1px solid var(--border)',
											background: loaiAcc === 'danh_muc' ? '#fff4e6' : '#fff',
											fontWeight: 700,
											cursor: 'pointer',
										}}
									>
										Acc Danh Mục (Kèm hình ảnh)
									</button>
								</div>
							</div>

							{/* Chế độ Sản phẩm khi Thêm mới: Tự ghi tên sản phẩm mới hoặc chọn SP có sẵn */}
							{!editingRow && (
								<div>
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
										<label style={{ fontWeight: 700, fontSize: '0.84rem' }}>Thông tin sản phẩm</label>
										<div style={{ display: 'flex', gap: '6px' }}>
											<button
												type="button"
												onClick={() => setProductMode('new')}
												style={{
													padding: '4px 10px',
													borderRadius: '6px',
													border: productMode === 'new' ? 'none' : '1px solid var(--border)',
													background: productMode === 'new' ? 'var(--gradient-primary)' : '#fff',
													color: productMode === 'new' ? '#fff' : 'var(--text)',
													fontSize: '0.78rem',
													fontWeight: 700,
													cursor: 'pointer',
												}}
											>
												Tự ghi tên sản phẩm
											</button>
											<button
												type="button"
												onClick={() => setProductMode('existing')}
												style={{
													padding: '4px 10px',
													borderRadius: '6px',
													border: productMode === 'existing' ? 'none' : '1px solid var(--border)',
													background: productMode === 'existing' ? 'var(--gradient-primary)' : '#fff',
													color: productMode === 'existing' ? '#fff' : 'var(--text)',
													fontSize: '0.78rem',
													fontWeight: 700,
													cursor: 'pointer',
												}}
											>
												Chọn sản phẩm có sẵn
											</button>
										</div>
									</div>

									{productMode === 'new' ? (
										<div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
											<div className="admin-grid-2">
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>Trò chơi</label>
													<select
														required
														value={selectedGameId}
														onChange={(e) => setSelectedGameId(Number(e.target.value))}
														style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
													>
														{games.map((g) => (
															<option key={g.id_tro_choi} value={g.id_tro_choi}>{g.ten_tro_choi}</option>
														))}
													</select>
												</div>
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>Danh mục Acc</label>
													<select
														required
														value={selectedCatId}
														onChange={(e) => setSelectedCatId(Number(e.target.value))}
														style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
													>
														{categories.map((c) => (
															<option key={c.id_danh_muc} value={c.id_danh_muc}>{c.ten_danh_muc}</option>
														))}
													</select>
												</div>
											</div>

											<div>
												<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>
													Tên sản phẩm (tự ghi)
												</label>
												<input
													type="text"
													required
													placeholder="VD: [LQM] Acc Cao Thủ 80 Tướng 120 Skin Trắng Thông Tin"
													value={tenSanPhamMoi}
													onChange={(e) => setTenSanPhamMoi(e.target.value)}
													style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
												/>
											</div>

											<div className="admin-grid-2">
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>Giá bán (VNĐ)</label>
													<input
														type="number"
														required
														min={0}
														value={giaBanMoi}
														onChange={(e) => setGiaBanMoi(Number(e.target.value))}
														style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
													/>
												</div>
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>Giá gốc (VNĐ)</label>
													<input
														type="number"
														min={0}
														value={giaGocMoi}
														onChange={(e) => setGiaGocMoi(Number(e.target.value))}
														style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
													/>
												</div>
											</div>
										</div>
									) : (
										<select
											value={selectedProductId}
											onChange={(e) => setSelectedProductId(Number(e.target.value))}
											style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
										>
											{products.map((p) => (
												<option key={p.id_san_pham} value={p.id_san_pham}>{p.ten_san_pham}</option>
											))}
										</select>
									)}
								</div>
							)}

							{/* Nếu đang Sửa -> Chọn sản phẩm */}
							{editingRow && (
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Sản phẩm</label>
									<select
										value={selectedProductId}
										onChange={(e) => setSelectedProductId(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										{products.map((p) => (
											<option key={p.id_san_pham} value={p.id_san_pham}>{p.ten_san_pham}</option>
										))}
									</select>
								</div>
							)}

							{/* Ghi chú nội dung thông tin hiển thị (dấu tích xanh ✔) */}
							{!editingRow && (
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Nội dung thông tin hiển thị trên thẻ Acc (mỗi dòng 1 mục ✔)
									</label>
									<textarea
										rows={4}
										placeholder={'Rank: Cao Thủ 15*\nSố Tướng: 80\nSố Skin: 120\nTình Trạng: Trắng thông tin'}
										value={noiDungThongTin}
										onChange={(e) => setNoiDungThongTin(e.target.value)}
										style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
									{previewSpecLines.length > 0 && (
										<div style={{ marginTop: '8px', padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
											<div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '6px' }}>
												Xem trước hiển thị trên trang chủ:
											</div>
											<ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
												{previewSpecLines.map((line, i) => (
													<li key={i} style={{ fontSize: '0.85rem', color: '#374151', display: 'flex', gap: '8px' }}>
														<span style={{ color: '#22c55e', fontWeight: 800 }}>✔</span>
														<span>{line}</span>
													</li>
												))}
											</ul>
										</div>
									)}
								</div>
							)}

							{/* Danh sách tài khoản taikhoan|matkhau + Chọn file .TXT */}
							{!editingRow ? (
								<div>
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
										<label style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--text)' }}>
											DANH SÁCH TÀI KHOẢN (taikhoan|matkhau hoặc taikhoan|matkhau|gmail|matkhau_gmail)
										</label>
										<input ref={fileInputRef} type="file" accept=".txt" onChange={handleTxtUpload} style={{ display: 'none' }} />
										<button
											type="button"
											onClick={() => fileInputRef.current?.click()}
											style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fffaf5', color: 'var(--text)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
										>
											Chọn file .TXT
										</button>
									</div>
									<textarea
										rows={5}
										required
										placeholder={'taikhoan1|matkhau1|mail1@gmail.com|passmail1\ntaikhoan2|matkhau2'}
										value={bulkText}
										onChange={(e) => setBulkText(e.target.value)}
										style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1.5px solid var(--border)', fontFamily: 'monospace', fontSize: '0.9rem', boxSizing: 'border-box' }}
									/>
								</div>
							) : (
								<div className="admin-grid-2">
									<div>
										<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Tên đăng nhập mới</label>
										<input
											type="text"
											value={editUsername}
											onChange={(e) => setEditUsername(e.target.value)}
											style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
										/>
									</div>
									<div>
										<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Mật khẩu mới</label>
										<input
											type="text"
											value={editPassword}
											onChange={(e) => setEditPassword(e.target.value)}
											style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
										/>
									</div>
								</div>
							)}

							{/* Nếu là Acc Danh mục -> Thêm hình ảnh (URL hoặc tải file ảnh lên) */}
							{loaiAcc === 'danh_muc' && (
								<div>
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
										<label style={{ fontWeight: 700, fontSize: '0.84rem' }}>
											Hình ảnh tài khoản (mỗi dòng 1 link ảnh)
										</label>
										<label style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--primary)', background: '#fff4e6', color: 'var(--primary-dark)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}>
											{uploadingImg ? 'Đang tải...' : 'Tải file ảnh lên'}
											<input
												type="file"
												accept="image/*"
												disabled={uploadingImg}
												onChange={(e) => {
													handleUploadImageFile(e.target.files?.[0]);
													e.target.value = '';
												}}
												style={{ display: 'none' }}
											/>
										</label>
									</div>
									<textarea
										rows={3}
										placeholder={'https://...\n(hoặc bấm Tải file ảnh lên)'}
										value={imageUrlsText}
										onChange={(e) => setImageUrlsText(e.target.value)}
										style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
							)}

							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Giá nhập</label>
									<input
										type="number"
										value={giaNhap}
										onChange={(e) => setGiaNhap(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Trạng thái</label>
									<select
										value={trangThai}
										onChange={(e) => setTrangThai(e.target.value)}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										<option value="trong_kho">Trong kho</option>
										<option value="da_dat">Đã đặt</option>
										<option value="da_ban">Đã bán</option>
										<option value="an">Ẩn</option>
										<option value="loi">Lỗi</option>
									</select>
								</div>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Ghi chú nội bộ</label>
								<input
									type="text"
									value={ghiChu}
									onChange={(e) => setGhiChu(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
								<button
									type="button"
									onClick={() => setModalOpen(false)}
									style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', color: 'var(--text)', fontWeight: 600, cursor: 'pointer' }}
								>
									Hủy
								</button>
								<button
									type="submit"
									disabled={saving}
									style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' }}
								>
									{saving ? 'Đang lưu...' : editingRow ? 'Cập nhật' : 'Thêm vào kho'}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</AdminLayout>
	);
}
