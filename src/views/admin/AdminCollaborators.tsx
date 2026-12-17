'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest } from '../../services/api';
import { formatCurrencyVND } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface UserSummary {
	id_nguoi_dung: number;
	ten_dang_nhap: string;
	email: string;
	so_dien_thoai?: string;
	ho_so?: { ho_ten?: string };
	vi_tien?: { so_du?: number };
	vai_tro?: { id_vai_tro: number; ten_vai_tro: string }[];
}

interface ChietKhauItem {
	id_chiet_khau_nguoi_dung: number;
	id_nguoi_dung: number;
	ten_chiet_khau?: string;
	loai_chiet_khau: 'phan_tram' | 'tien_mat';
	gia_tri: number;
	trang_thai: boolean;
	nguoi_dung?: UserSummary;
}

interface VaiTroItem {
	id_vai_tro: number;
	ten_vai_tro: string;
}

export default function AdminCollaborators(): JSX.Element {
	const [collaborators, setCollaborators] = useState<ChietKhauItem[]>([]);
	const [users, setUsers] = useState<UserSummary[]>([]);
	const [roles, setRoles] = useState<VaiTroItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');

	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<ChietKhauItem | null>(null);
	const [idNguoiDung, setIdNguoiDung] = useState<number>(0);
	const [tenChietKhau, setTenChietKhau] = useState('Chiết khấu Cộng tác viên');
	const [loaiChietKhau, setLoaiChietKhau] = useState<'phan_tram' | 'tien_mat'>('phan_tram');
	const [giaTri, setGiaTri] = useState<number>(5);
	const [trangThai, setTrangThai] = useState<boolean>(true);
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const [ckRes, userRes, roleRes] = await Promise.all([
				apiRequest<ChietKhauItem[]>('/chiet-khau-nguoi-dung?all=1'),
				apiRequest<UserSummary[]>('/nguoi-dung?all=1'),
				apiRequest<VaiTroItem[]>('/vai-tro?all=1'),
			]);
			setCollaborators(Array.isArray(ckRes.data) ? ckRes.data : []);
			setUsers(Array.isArray(userRes.data) ? userRes.data : []);
			setRoles(Array.isArray(roleRes.data) ? roleRes.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải danh sách cộng tác viên');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const openCreate = () => {
		setEditingRow(null);
		setIdNguoiDung(users[0]?.id_nguoi_dung ?? 0);
		setTenChietKhau('Chiết khấu Cộng tác viên');
		setLoaiChietKhau('phan_tram');
		setGiaTri(5);
		setTrangThai(true);
		setModalOpen(true);
	};

	const openEdit = (row: ChietKhauItem) => {
		setEditingRow(row);
		setIdNguoiDung(row.id_nguoi_dung);
		setTenChietKhau(row.ten_chiet_khau ?? '');
		setLoaiChietKhau(row.loai_chiet_khau);
		setGiaTri(Number(row.gia_tri ?? 0));
		setTrangThai(Boolean(row.trang_thai));
		setModalOpen(true);
	};

	const handleToggleStatus = async (row: ChietKhauItem) => {
		const next = !row.trang_thai;
		try {
			await apiRequest('/chiet-khau-nguoi-dung/cap-nhat', {
				method: 'POST',
				body: JSON.stringify({
					id_chiet_khau_nguoi_dung: row.id_chiet_khau_nguoi_dung,
					trang_thai: next,
				}),
			});
			setCollaborators((prev) =>
				prev.map((item) =>
					item.id_chiet_khau_nguoi_dung === row.id_chiet_khau_nguoi_dung
						? { ...item, trang_thai: next }
						: item,
				),
			);
			toast.success(next ? 'Đã bật cộng tác viên Hoạt động' : 'Đã tạm tắt cộng tác viên');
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
				id_nguoi_dung: idNguoiDung,
				ten_chiet_khau: tenChietKhau.trim(),
				loai_chiet_khau: loaiChietKhau,
				gia_tri: giaTri,
				trang_thai: trangThai,
			};

			if (editingRow) {
				await apiRequest('/chiet-khau-nguoi-dung/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({
						id_chiet_khau_nguoi_dung: editingRow.id_chiet_khau_nguoi_dung,
						...payload,
					}),
				});
			} else {
				await apiRequest('/chiet-khau-nguoi-dung/them', {
					method: 'POST',
					body: JSON.stringify(payload),
				});

				// Tự động gán vai trò DaiLy nếu có
				const agencyRole = roles.find((r) => r.ten_vai_tro === 'DaiLy');
				const targetUser = users.find((u) => u.id_nguoi_dung === idNguoiDung);
				if (agencyRole && targetUser) {
					const existingRoleIds = (targetUser.vai_tro ?? []).map((r) => r.id_vai_tro);
					if (!existingRoleIds.includes(agencyRole.id_vai_tro)) {
						await apiRequest('/nguoi-dung/gan-vai-tro', {
							method: 'POST',
							body: JSON.stringify({
								id_nguoi_dung: idNguoiDung,
								id_vai_tro_list: [...existingRoleIds, agencyRole.id_vai_tro],
							}),
						});
					}
				}
			}

			setModalOpen(false);
			setSuccessMsg('Lưu cộng tác viên thành công');
			toast.success('Lưu cộng tác viên thành công');
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu cộng tác viên thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (row: ChietKhauItem) => {
		if (!window.confirm('Xóa quyền chiết khấu cộng tác viên này?')) return;
		try {
			await apiRequest('/chiet-khau-nguoi-dung/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_chiet_khau_nguoi_dung: row.id_chiet_khau_nguoi_dung }),
			});
			toast.success('Đã xóa chiết khấu cộng tác viên');
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	return (
		<AdminLayout title="Quản lý Cộng tác viên / Đại lý">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div className="admin-toolbar">
					<div>
						<div style={{ fontWeight: 700, color: 'var(--text)' }}>Danh sách Cộng tác viên & Mức chiết khấu</div>
						<div style={{ fontSize: '0.84rem', color: 'var(--text-light)' }}>
							Quản lý đại lý, CTV được hưởng hoa hồng / chiết khấu riêng khi mua acc
						</div>
					</div>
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
							cursor: 'pointer',
							boxShadow: '0 4px 12px var(--shadow-lg)',
						}}
					>
						+ Thêm cộng tác viên
					</button>
				</div>

				{successMsg && (
					<div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontWeight: 600, fontSize: '0.88rem' }}>
						{successMsg}
					</div>
				)}
				{error && (
					<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontWeight: 600, fontSize: '0.88rem' }}>
						{error}
					</div>
				)}

				{loading ? (
					<div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-light)' }}>Đang tải...</div>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>Cộng tác viên</th>
										<th>Chương trình chiết khấu</th>
										<th>Mức chiết khấu</th>
										<th>Số dư ví</th>
										<th>Trạng thái</th>
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{collaborators.length === 0 ? (
										<tr>
											<td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
												Chưa có cộng tác viên nào
											</td>
										</tr>
									) : (
										collaborators.map((row) => {
											const u = row.nguoi_dung ?? users.find((x) => x.id_nguoi_dung === row.id_nguoi_dung);
											return (
												<tr key={row.id_chiet_khau_nguoi_dung}>
													<td><strong>#{row.id_chiet_khau_nguoi_dung}</strong></td>
													<td>
														<div style={{ fontWeight: 700 }}>{u?.ho_so?.ho_ten || u?.ten_dang_nhap || `#${row.id_nguoi_dung}`}</div>
														<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>@{u?.ten_dang_nhap ?? '—'} • {u?.email ?? ''}</div>
													</td>
													<td>{row.ten_chiet_khau || 'Chiết khấu CTV'}</td>
													<td style={{ fontWeight: 800, color: 'var(--primary-dark)' }}>
														{row.loai_chiet_khau === 'phan_tram'
															? `${Number(row.gia_tri)}%`
															: formatCurrencyVND(Number(row.gia_tri))}
													</td>
													<td style={{ fontWeight: 700, color: 'var(--success)' }}>
														{formatCurrencyVND(Number(u?.vi_tien?.so_du ?? 0))}
													</td>
													<td>
														<button
															type="button"
															onClick={() => handleToggleStatus(row)}
															style={{
																padding: '6px 14px',
																borderRadius: '999px',
																border: row.trang_thai ? '1px solid #10b981' : '1px solid #d1d5db',
																background: row.trang_thai ? '#d1fae5' : '#f3f4f6',
																color: row.trang_thai ? '#065f46' : '#6b7280',
																fontWeight: 700,
																fontSize: '0.8rem',
																cursor: 'pointer',
															}}
														>
															{row.trang_thai ? 'Hoạt động' : 'Tạm tắt'}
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
										})
									)}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{collaborators.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
									Chưa có cộng tác viên nào
								</div>
							) : (
								collaborators.map((row) => {
									const u = row.nguoi_dung ?? users.find((x) => x.id_nguoi_dung === row.id_nguoi_dung);
									return (
										<div key={row.id_chiet_khau_nguoi_dung} className="admin-mobile-card">
											<div className="admin-mobile-card-head">
												<div style={{ minWidth: 0 }}>
													<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>
														#{row.id_chiet_khau_nguoi_dung} • @{u?.ten_dang_nhap ?? '—'}
													</div>
													<div style={{ fontWeight: 700 }}>
														{u?.ho_so?.ho_ten || u?.ten_dang_nhap || `#${row.id_nguoi_dung}`}
													</div>
												</div>
												<button
													type="button"
													onClick={() => handleToggleStatus(row)}
													style={{
														padding: '4px 10px',
														borderRadius: '999px',
														border: row.trang_thai ? '1px solid #10b981' : '1px solid #d1d5db',
														background: row.trang_thai ? '#d1fae5' : '#f3f4f6',
														color: row.trang_thai ? '#065f46' : '#6b7280',
														fontWeight: 700,
														fontSize: '0.74rem',
														cursor: 'pointer',
														flexShrink: 0,
													}}
												>
													{row.trang_thai ? 'Hoạt động' : 'Tạm tắt'}
												</button>
											</div>
											<div className="admin-mobile-card-rows">
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Chương trình</span>
													<span>{row.ten_chiet_khau || 'Chiết khấu CTV'}</span>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Mức chiết khấu</span>
													<strong style={{ color: 'var(--primary-dark)' }}>
														{row.loai_chiet_khau === 'phan_tram'
															? `${Number(row.gia_tri)}%`
															: formatCurrencyVND(Number(row.gia_tri))}
													</strong>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Số dư ví</span>
													<strong style={{ color: 'var(--success)' }}>
														{formatCurrencyVND(Number(u?.vi_tien?.so_du ?? 0))}
													</strong>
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

			{/* Modal Thêm / Sửa CTV */}
			{modalOpen && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '500px' }}>
						<h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '16px' }}>
							{editingRow ? 'Cập nhật Cộng tác viên' : 'Thêm Cộng tác viên mới'}
						</h2>
						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Chọn thành viên</label>
								<select
									value={idNguoiDung}
									onChange={(e) => setIdNguoiDung(Number(e.target.value))}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
								>
									{users.map((u) => (
										<option key={u.id_nguoi_dung} value={u.id_nguoi_dung}>
											{u.ho_so?.ho_ten ? `${u.ho_so.ho_ten} (@${u.ten_dang_nhap})` : u.ten_dang_nhap}
										</option>
									))}
								</select>
							</div>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Tên gói chiết khấu</label>
								<input
									type="text"
									required
									value={tenChietKhau}
									onChange={(e) => setTenChietKhau(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>
							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Loại chiết khấu</label>
									<select
										value={loaiChietKhau}
										onChange={(e) => setLoaiChietKhau(e.target.value as 'phan_tram' | 'tien_mat')}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										<option value="phan_tram">Phần trăm (%)</option>
										<option value="tien_mat">Tiền mặt (VNĐ)</option>
									</select>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Giá trị</label>
									<input
										type="number"
										required
										min={0}
										value={giaTri}
										onChange={(e) => setGiaTri(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
							</div>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Trạng thái</label>
								<select
									value={trangThai ? '1' : '0'}
									onChange={(e) => setTrangThai(e.target.value === '1')}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
								>
									<option value="1">Hoạt động</option>
									<option value="0">Tạm tắt</option>
								</select>
							</div>
							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
								<button type="button" onClick={() => setModalOpen(false)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>
									Hủy
								</button>
								<button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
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
