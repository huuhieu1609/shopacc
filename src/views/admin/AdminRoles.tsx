'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface QuyenHanItem {
	id_quyen_han: number;
	ten_quyen_han: string;
	ma_quyen_han: string;
	mo_ta?: string;
}

interface VaiTroItem {
	id_vai_tro: number;
	ten_vai_tro: string;
	mo_ta?: string;
	quyen_han?: QuyenHanItem[];
}

interface UserItem {
	id_nguoi_dung: number;
	ten_dang_nhap: string;
	email: string;
	ho_so?: { ho_ten?: string };
	vai_tro?: VaiTroItem[];
}

export default function AdminRoles(): JSX.Element {
	const [tab, setTab] = useState<'roles' | 'users'>('roles');
	const [roles, setRoles] = useState<VaiTroItem[]>([]);
	const [permissions, setPermissions] = useState<QuyenHanItem[]>([]);
	const [users, setUsers] = useState<UserItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');

	// Role Modal
	const [roleModalOpen, setRoleModalOpen] = useState(false);
	const [editingRole, setEditingRole] = useState<VaiTroItem | null>(null);
	const [tenVaiTro, setTenVaiTro] = useState('');
	const [moTa, setMoTa] = useState('');

	// Assign Permissions Modal
	const [permRole, setPermRole] = useState<VaiTroItem | null>(null);
	const [selectedPermIds, setSelectedPermIds] = useState<number[]>([]);
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const [roleRes, permRes, userRes] = await Promise.all([
				apiRequest<VaiTroItem[]>('/vai-tro?all=1'),
				apiRequest<QuyenHanItem[]>('/quyen-han?all=1'),
				apiRequest<UserItem[]>('/nguoi-dung?all=1'),
			]);
			setRoles(Array.isArray(roleRes.data) ? roleRes.data : []);
			setPermissions(Array.isArray(permRes.data) ? permRes.data : []);
			setUsers(Array.isArray(userRes.data) ? userRes.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân quyền');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const openCreateRole = () => {
		setEditingRole(null);
		setTenVaiTro('');
		setMoTa('');
		setRoleModalOpen(true);
	};

	const openEditRole = (r: VaiTroItem) => {
		setEditingRole(r);
		setTenVaiTro(r.ten_vai_tro);
		setMoTa(r.mo_ta ?? '');
		setRoleModalOpen(true);
	};

	const handleSaveRole = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');
		try {
			if (editingRole) {
				await apiRequest('/vai-tro/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({
						id_vai_tro: editingRole.id_vai_tro,
						ten_vai_tro: tenVaiTro.trim(),
						mo_ta: moTa,
					}),
				});
			} else {
				await apiRequest('/vai-tro/them', {
					method: 'POST',
					body: JSON.stringify({
						ten_vai_tro: tenVaiTro.trim(),
						mo_ta: moTa,
					}),
				});
			}
			setRoleModalOpen(false);
			setSuccessMsg('Lưu vai trò thành công');
			toast.success('Lưu vai trò thành công');
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu vai trò thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDeleteRole = async (r: VaiTroItem) => {
		if (!window.confirm(`Xóa vai trò "${r.ten_vai_tro}"?`)) return;
		try {
			await apiRequest('/vai-tro/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_vai_tro: r.id_vai_tro }),
			});
			toast.success(`Đã xóa vai trò "${r.ten_vai_tro}"`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa vai trò thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const openAssignPermissions = (r: VaiTroItem) => {
		setPermRole(r);
		setSelectedPermIds((r.quyen_han ?? []).map((p) => p.id_quyen_han));
	};

	const togglePerm = (id: number) => {
		setSelectedPermIds((prev) =>
			prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
		);
	};

	const handleSavePermissions = async () => {
		if (!permRole) return;
		setSaving(true);
		setError('');
		try {
			await apiRequest('/vai-tro/gan-quyen', {
				method: 'POST',
				body: JSON.stringify({
					id_vai_tro: permRole.id_vai_tro,
					id_quyen_han_list: selectedPermIds,
				}),
			});
			setPermRole(null);
			setSuccessMsg(`Đã cập nhật quyền hạn cho vai trò ${permRole.ten_vai_tro}`);
			toast.success(`Đã cập nhật quyền hạn cho vai trò ${permRole.ten_vai_tro}`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Cập nhật quyền thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleToggleUserRole = async (user: UserItem, roleId: number) => {
		const currentIds = (user.vai_tro ?? []).map((r) => r.id_vai_tro);
		const nextIds = currentIds.includes(roleId)
			? currentIds.filter((id) => id !== roleId)
			: [...currentIds, roleId];

		try {
			await apiRequest('/nguoi-dung/gan-vai-tro', {
				method: 'POST',
				body: JSON.stringify({
					id_nguoi_dung: user.id_nguoi_dung,
					id_vai_tro_list: nextIds,
				}),
			});
			setSuccessMsg(`Đã cập nhật vai trò cho ${user.ten_dang_nhap}`);
			toast.success(`Đã cập nhật vai trò cho ${user.ten_dang_nhap}`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Gán vai trò thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	return (
		<AdminLayout title="Quản lý Phân quyền">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				{/* Tabs */}
				<div className="admin-toolbar">
					<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
						<button
							type="button"
							onClick={() => setTab('roles')}
							style={{
								padding: '9px 18px',
								borderRadius: '10px',
								border: tab === 'roles' ? 'none' : '1px solid var(--border)',
								background: tab === 'roles' ? 'var(--gradient-primary)' : '#fffaf5',
								color: tab === 'roles' ? '#fff' : 'var(--text)',
								fontWeight: 700,
								cursor: 'pointer',
							}}
						>
							Vai trò & Quyền hạn ({roles.length})
						</button>
						<button
							type="button"
							onClick={() => setTab('users')}
							style={{
								padding: '9px 18px',
								borderRadius: '10px',
								border: tab === 'users' ? 'none' : '1px solid var(--border)',
								background: tab === 'users' ? 'var(--gradient-primary)' : '#fffaf5',
								color: tab === 'users' ? '#fff' : 'var(--text)',
								fontWeight: 700,
								cursor: 'pointer',
							}}
						>
							Gán vai trò thành viên ({users.length})
						</button>
					</div>

					{tab === 'roles' && (
						<button
							type="button"
							onClick={openCreateRole}
							style={{
								padding: '10px 18px',
								borderRadius: '10px',
								border: 'none',
								background: 'var(--gradient-primary)',
								color: '#fff',
								fontWeight: 700,
								cursor: 'pointer',
							}}
						>
							+ Thêm vai trò
						</button>
					)}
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
				) : tab === 'roles' ? (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>Tên vai trò</th>
										<th>Mô tả</th>
										<th>Quyền hạn hiện có</th>
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{roles.map((r) => (
										<tr key={r.id_vai_tro}>
											<td><strong>#{r.id_vai_tro}</strong></td>
											<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>{r.ten_vai_tro}</td>
											<td>{r.mo_ta ?? '—'}</td>
											<td>
												<div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
													{(r.quyen_han ?? []).length === 0 ? (
														<span style={{ color: 'var(--text-light)', fontSize: '0.82rem' }}>Chưa gán quyền</span>
													) : (
														r.quyen_han!.map((p) => (
															<span
																key={p.id_quyen_han}
																style={{
																	background: '#fff4e6',
																	border: '1px solid var(--border)',
																	color: 'var(--text)',
																	padding: '2px 8px',
																	borderRadius: '6px',
																	fontSize: '0.76rem',
																	fontWeight: 600,
																}}
															>
																{p.ten_quyen_han}
															</span>
														))
													)}
												</div>
											</td>
											<td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
												<button
													type="button"
													onClick={() => openAssignPermissions(r)}
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: '1px solid #0284c7',
														background: '#f0f9ff',
														color: '#0369a1',
														fontWeight: 600,
														fontSize: '0.82rem',
														cursor: 'pointer',
														marginRight: '6px',
													}}
												>
													Phân quyền
												</button>
												<button
													type="button"
													onClick={() => openEditRole(r)}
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
													onClick={() => handleDeleteRole(r)}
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
									))}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{roles.map((r) => (
								<div key={r.id_vai_tro} className="admin-mobile-card">
									<div className="admin-mobile-card-head">
										<div>
											<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>#{r.id_vai_tro}</div>
											<div style={{ fontWeight: 800, color: 'var(--primary-dark)' }}>{r.ten_vai_tro}</div>
										</div>
									</div>
									{r.mo_ta && <div style={{ fontSize: '0.83rem', color: 'var(--text-light)' }}>{r.mo_ta}</div>}
									<div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
										{(r.quyen_han ?? []).length === 0 ? (
											<span style={{ color: 'var(--text-light)', fontSize: '0.8rem' }}>Chưa gán quyền</span>
										) : (
											r.quyen_han!.map((p) => (
												<span
													key={p.id_quyen_han}
													style={{
														background: '#fff4e6',
														border: '1px solid var(--border)',
														color: 'var(--text)',
														padding: '2px 8px',
														borderRadius: '6px',
														fontSize: '0.74rem',
														fontWeight: 600,
													}}
												>
													{p.ten_quyen_han}
												</span>
											))
										)}
									</div>
									<div className="admin-mobile-card-actions">
										<button
											type="button"
											onClick={() => openAssignPermissions(r)}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #0284c7', background: '#f0f9ff', color: '#0369a1', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											Phân quyền
										</button>
										<button
											type="button"
											onClick={() => openEditRole(r)}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											Sửa
										</button>
										<button
											type="button"
											onClick={() => handleDeleteRole(r)}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											Xóa
										</button>
									</div>
								</div>
							))}
						</div>
					</>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>Thành viên</th>
										<th>Email</th>
										<th>Vai trò (Bấm để bật / tắt)</th>
									</tr>
								</thead>
								<tbody>
									{users.map((u) => {
										const userRoleIds = (u.vai_tro ?? []).map((r) => r.id_vai_tro);
										return (
											<tr key={u.id_nguoi_dung}>
												<td><strong>#{u.id_nguoi_dung}</strong></td>
												<td>
													<div style={{ fontWeight: 700 }}>{u.ho_so?.ho_ten || u.ten_dang_nhap}</div>
													<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>@{u.ten_dang_nhap}</div>
												</td>
												<td>{u.email}</td>
												<td>
													<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
														{roles.map((r) => {
															const active = userRoleIds.includes(r.id_vai_tro);
															return (
																<button
																	key={r.id_vai_tro}
																	type="button"
																	onClick={() => handleToggleUserRole(u, r.id_vai_tro)}
																	style={{
																		padding: '6px 12px',
																		borderRadius: '999px',
																		border: active ? '1px solid var(--primary)' : '1px solid #d1d5db',
																		background: active ? 'var(--gradient-primary)' : '#f9fafb',
																		color: active ? '#fff' : '#6b7280',
																		fontWeight: 700,
																		fontSize: '0.8rem',
																		cursor: 'pointer',
																	}}
																>
																	{r.ten_vai_tro}
																</button>
															);
														})}
													</div>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{users.map((u) => {
								const userRoleIds = (u.vai_tro ?? []).map((r) => r.id_vai_tro);
								return (
									<div key={u.id_nguoi_dung} className="admin-mobile-card">
										<div className="admin-mobile-card-head">
											<div style={{ minWidth: 0 }}>
												<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>
													#{u.id_nguoi_dung} • @{u.ten_dang_nhap}
												</div>
												<div style={{ fontWeight: 700 }}>{u.ho_so?.ho_ten || u.ten_dang_nhap}</div>
												<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', wordBreak: 'break-all' }}>{u.email}</div>
											</div>
										</div>
										<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
											{roles.map((r) => {
												const active = userRoleIds.includes(r.id_vai_tro);
												return (
													<button
														key={r.id_vai_tro}
														type="button"
														onClick={() => handleToggleUserRole(u, r.id_vai_tro)}
														style={{
															padding: '6px 12px',
															borderRadius: '999px',
															border: active ? '1px solid var(--primary)' : '1px solid #d1d5db',
															background: active ? 'var(--gradient-primary)' : '#f9fafb',
															color: active ? '#fff' : '#6b7280',
															fontWeight: 700,
															fontSize: '0.8rem',
															cursor: 'pointer',
														}}
													>
														{r.ten_vai_tro}
													</button>
												);
											})}
										</div>
									</div>
								);
							})}
						</div>
					</>
				)}
			</div>

			{/* Modal Thêm / Sửa Vai trò */}
			{roleModalOpen && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '460px' }}>
						<h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '16px' }}>
							{editingRole ? `Sửa vai trò #${editingRole.id_vai_tro}` : 'Thêm vai trò mới'}
						</h2>
						<form onSubmit={handleSaveRole} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Tên vai trò</label>
								<input
									type="text"
									required
									value={tenVaiTro}
									onChange={(e) => setTenVaiTro(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Mô tả</label>
								<textarea
									rows={3}
									value={moTa}
									onChange={(e) => setMoTa(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>
							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
								<button type="button" onClick={() => setRoleModalOpen(false)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>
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

			{/* Modal Gán Quyền hạn */}
			{permRole && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '560px' }}>
						<h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px' }}>
							Phân quyền cho vai trò: {permRole.ten_vai_tro}
						</h2>
						<p style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginBottom: '16px' }}>
							Chọn các quyền hạn được phép thực hiện với vai trò này.
						</p>
						<div className="admin-grid-2" style={{ marginBottom: '20px' }}>
							{permissions.map((p) => {
								const checked = selectedPermIds.includes(p.id_quyen_han);
								return (
									<label
										key={p.id_quyen_han}
										style={{
											display: 'flex',
											alignItems: 'flex-start',
											gap: '10px',
											padding: '10px 12px',
											borderRadius: '10px',
											border: checked ? '1.5px solid var(--primary)' : '1px solid var(--border)',
											background: checked ? '#fff4e6' : '#fff',
											cursor: 'pointer',
										}}
									>
										<input
											type="checkbox"
											checked={checked}
											onChange={() => togglePerm(p.id_quyen_han)}
											style={{ marginTop: '3px' }}
										/>
										<div>
											<div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{p.ten_quyen_han}</div>
											<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>{p.ma_quyen_han}</div>
										</div>
									</label>
								);
							})}
						</div>
						<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
							<button type="button" onClick={() => setPermRole(null)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>
								Hủy
							</button>
							<button type="button" disabled={saving} onClick={handleSavePermissions} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
								{saving ? 'Đang lưu...' : 'Lưu phân quyền'}
							</button>
						</div>
					</div>
				</div>
			)}
		</AdminLayout>
	);
}
