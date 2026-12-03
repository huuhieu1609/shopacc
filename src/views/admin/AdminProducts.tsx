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
		setError('');
		setModalOpen(true);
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
				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
						flexWrap: 'wrap',
						gap: '12px',
						marginBottom: '20px',
					}}
				>
					<input
						type="text"
						placeholder="Tìm sản phẩm, trò chơi, danh mục..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						style={{
							padding: '9px 14px',
							borderRadius: '10px',
							border: '1.5px solid var(--border)',
							minWidth: '280px',
							outline: 'none',
						}}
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
					<div className="data-table-wrap">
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
				)}
			</div>

			{/* Modal Thêm / Sửa Sản phẩm */}
			{modalOpen && (
				<div
					style={{
						position: 'fixed',
						inset: 0,
						background: 'rgba(0,0,0,0.45)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						zIndex: 2000,
						padding: '20px',
					}}
				>
					<div
						style={{
							background: '#ffffff',
							borderRadius: '16px',
							width: '100%',
							maxWidth: '580px',
							maxHeight: '92vh',
							overflowY: 'auto',
							padding: '26px',
							boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
						}}
					>
						<h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', marginBottom: '18px' }}>
							{editingRow ? `Cập nhật sản phẩm #${editingRow.id_san_pham}` : 'Thêm mới sản phẩm'}
						</h2>

						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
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

							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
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
