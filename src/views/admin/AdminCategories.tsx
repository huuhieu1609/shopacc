'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface DanhMucItem {
	id_danh_muc: number;
	id_danh_muc_cha?: number | null;
	ten_danh_muc: string;
	slug: string;
	mo_ta?: string;
	thu_tu: number;
	trang_thai: string;
	danh_muc_cha?: { id_danh_muc: number; ten_danh_muc: string } | null;
}

export default function AdminCategories(): JSX.Element {
	const [categories, setCategories] = useState<DanhMucItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [search, setSearch] = useState('');

	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<DanhMucItem | null>(null);
	const [tenDanhMuc, setTenDanhMuc] = useState('');
	const [slug, setSlug] = useState('');
	const [idDanhMucCha, setIdDanhMucCha] = useState<string>('');
	const [thuTu, setThuTu] = useState<number>(0);
	const [moTa, setMoTa] = useState('');
	const [trangThai, setTrangThai] = useState<'hoat_dong' | 'tam_tat'>('hoat_dong');
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fetchCategories = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const res = await apiRequest<DanhMucItem[]>('/danh-muc?all=1');
			setCategories(Array.isArray(res.data) ? res.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải danh sách danh mục');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchCategories();
	}, [fetchCategories]);

	const openCreate = () => {
		setEditingRow(null);
		setTenDanhMuc('');
		setSlug('');
		setIdDanhMucCha('');
		setThuTu(0);
		setMoTa('');
		setTrangThai('hoat_dong');
		setError('');
		setModalOpen(true);
	};

	const openEdit = (row: DanhMucItem) => {
		setEditingRow(row);
		setTenDanhMuc(row.ten_danh_muc);
		setSlug(row.slug);
		setIdDanhMucCha(row.id_danh_muc_cha ? String(row.id_danh_muc_cha) : '');
		setThuTu(Number(row.thu_tu ?? 0));
		setMoTa(row.mo_ta ?? '');
		setTrangThai(row.trang_thai === 'hoat_dong' ? 'hoat_dong' : 'tam_tat');
		setError('');
		setModalOpen(true);
	};

	const handleToggleStatus = async (row: DanhMucItem) => {
		const next = row.trang_thai === 'hoat_dong' ? 'tam_tat' : 'hoat_dong';
		try {
			await apiRequest('/danh-muc/cap-nhat', {
				method: 'POST',
				body: JSON.stringify({
					id_danh_muc: row.id_danh_muc,
					trang_thai: next,
				}),
			});
			setCategories((prev) =>
				prev.map((c) => (c.id_danh_muc === row.id_danh_muc ? { ...c, trang_thai: next } : c)),
			);
			toast.success(next === 'hoat_dong' ? 'Đã bật danh mục Hoạt động' : 'Đã tạm tắt danh mục');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Đổi trạng thái thất bại';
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
				ten_danh_muc: tenDanhMuc.trim(),
				slug: slug.trim() || undefined,
				id_danh_muc_cha: idDanhMucCha ? Number(idDanhMucCha) : null,
				thu_tu: thuTu,
				mo_ta: moTa,
				trang_thai: trangThai,
			};

			if (editingRow) {
				await apiRequest('/danh-muc/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({ id_danh_muc: editingRow.id_danh_muc, ...payload }),
				});
				toast.success('Cập nhật danh mục thành công');
			} else {
				await apiRequest('/danh-muc/them', {
					method: 'POST',
					body: JSON.stringify(payload),
				});
				toast.success('Thêm danh mục mới thành công');
			}

			setModalOpen(false);
			await fetchCategories();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu danh mục thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (row: DanhMucItem) => {
		if (!window.confirm(`Xóa danh mục "${row.ten_danh_muc}"?`)) return;
		try {
			await apiRequest('/danh-muc/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_danh_muc: row.id_danh_muc }),
			});
			toast.success(`Đã xóa danh mục "${row.ten_danh_muc}"`);
			await fetchCategories();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa danh mục thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const getParentName = (row: DanhMucItem) => {
		if (!row.id_danh_muc_cha) return 'Danh mục gốc';
		return (
			row.danh_muc_cha?.ten_danh_muc ??
			categories.find((c) => c.id_danh_muc === row.id_danh_muc_cha)?.ten_danh_muc ??
			`#${row.id_danh_muc_cha}`
		);
	};

	const visibleRows = categories.filter((c) => {
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		return c.ten_danh_muc.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
	});

	return (
		<AdminLayout title="Quản lý Danh mục">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
					<input
						type="text"
						placeholder="Tìm tên danh mục, slug..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						style={{ padding: '9px 14px', borderRadius: '10px', border: '1.5px solid var(--border)', minWidth: '260px', outline: 'none' }}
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
						+ Thêm danh mục
					</button>
				</div>

				{error && (
					<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', fontSize: '0.88rem', fontWeight: 600 }}>
						{error}
					</div>
				)}

				{loading ? (
					<div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-light)' }}>Đang tải...</div>
				) : (
					<div className="data-table-wrap">
						<table className="data-table">
							<thead>
								<tr>
									<th>ID</th>
									<th>Tên danh mục</th>
									<th>Danh mục cha</th>
									<th>Slug</th>
									<th>Thứ tự</th>
									<th>Trạng thái</th>
									<th style={{ textAlign: 'right' }}>Thao tác</th>
								</tr>
							</thead>
							<tbody>
								{visibleRows.map((row) => {
									const isActive = row.trang_thai === 'hoat_dong';
									return (
										<tr key={row.id_danh_muc}>
											<td><strong>#{row.id_danh_muc}</strong></td>
											<td style={{ fontWeight: 700 }}>{row.ten_danh_muc}</td>
											<td>{getParentName(row)}</td>
											<td>{row.slug}</td>
											<td>{row.thu_tu}</td>
											<td>
												<button
													type="button"
													onClick={() => handleToggleStatus(row)}
													style={{
														padding: '6px 14px',
														borderRadius: '999px',
														border: isActive ? '1px solid #10b981' : '1px solid #d1d5db',
														background: isActive ? '#d1fae5' : '#f3f4f6',
														color: isActive ? '#065f46' : '#6b7280',
														fontWeight: 700,
														fontSize: '0.8rem',
														cursor: 'pointer',
													}}
												>
													{isActive ? 'Hoạt động' : 'Tạm tắt'}
												</button>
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
				)}
			</div>

			{/* Modal Thêm / Sửa Danh mục */}
			{modalOpen && (
				<div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }}>
					<div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '520px', padding: '24px' }}>
						<h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '16px' }}>
							{editingRow ? `Cập nhật danh mục #${editingRow.id_danh_muc}` : 'Thêm danh mục mới'}
						</h2>

						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Tên danh mục
								</label>
								<input
									type="text"
									required
									value={tenDanhMuc}
									onChange={(e) => setTenDanhMuc(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Danh mục cha (thuộc bảng Danh mục — chọn &ldquo;Không có&rdquo; nếu là danh mục gốc)
								</label>
								<select
									value={idDanhMucCha}
									onChange={(e) => setIdDanhMucCha(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
								>
									<option value="">-- Không có (Danh mục gốc) --</option>
									{categories
										.filter((c) => !editingRow || c.id_danh_muc !== editingRow.id_danh_muc)
										.map((c) => (
											<option key={c.id_danh_muc} value={String(c.id_danh_muc)}>
												#{c.id_danh_muc} — {c.ten_danh_muc}
											</option>
										))}
								</select>
							</div>

							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Slug (để trống tự tạo)
									</label>
									<input
										type="text"
										value={slug}
										onChange={(e) => setSlug(e.target.value)}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Thứ tự hiển thị
									</label>
									<input
										type="number"
										value={thuTu}
										onChange={(e) => setThuTu(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Mô tả
								</label>
								<textarea
									rows={2}
									value={moTa}
									onChange={(e) => setMoTa(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Trạng thái
								</label>
								<select
									value={trangThai}
									onChange={(e) => setTrangThai(e.target.value as 'hoat_dong' | 'tam_tat')}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
								>
									<option value="hoat_dong">Hoạt động</option>
									<option value="tam_tat">Tạm tắt</option>
								</select>
							</div>

							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
								<button
									type="button"
									onClick={() => setModalOpen(false)}
									style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}
								>
									Hủy
								</button>
								<button
									type="submit"
									disabled={saving}
									style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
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
