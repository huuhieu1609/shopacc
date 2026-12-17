'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../../services/api';
import { clearHomeCache } from '../../services/homeCache';
import { useToast } from '../../context/ToastContext';
import { AdminLayout } from './AdminLayout';

export interface CrudColumn {
	key: string;
	label: string;
	render?: (row: Record<string, unknown>) => React.ReactNode;
}

export interface CrudField {
	key: string;
	label: string;
	type?: 'text' | 'number' | 'textarea' | 'select' | 'password';
	required?: boolean;
	options?: { value: string; label: string }[];
	defaultValue?: string | number;
	getValue?: (row: Record<string, unknown>) => string | number;
}

interface StatusToggleConfig {
	key: string;
	activeValue: string;
	inactiveValue: string;
	activeLabel?: string;
	inactiveLabel?: string;
}

interface AdminCrudPageProps {
	title: string;
	resource: string;
	primaryKey: string;
	columns: CrudColumn[];
	fields: CrudField[];
	statusToggle?: StatusToggleConfig;
}

export function AdminCrudPage({
	title,
	resource,
	primaryKey,
	columns,
	fields,
	statusToggle,
}: AdminCrudPageProps): JSX.Element {
	const [rows, setRows] = useState<Record<string, unknown>[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [search, setSearch] = useState('');
	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
	const [formData, setFormData] = useState<Record<string, string | number>>({});
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fetchRows = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const res = await apiRequest<Record<string, unknown>[]>(`/${resource}?all=1`);
			setRows(Array.isArray(res.data) ? res.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu');
		} finally {
			setLoading(false);
		}
	}, [resource]);

	useEffect(() => {
		fetchRows();
	}, [fetchRows]);

	const openCreate = () => {
		setEditingRow(null);
		const initial: Record<string, string | number> = {};
		fields.forEach((f) => {
			initial[f.key] = f.defaultValue ?? '';
		});
		setFormData(initial);
		setModalOpen(true);
	};

	const openEdit = (row: Record<string, unknown>) => {
		setEditingRow(row);
		const initial: Record<string, string | number> = {};
		fields.forEach((f) => {
			if (f.getValue) {
				initial[f.key] = f.getValue(row);
			} else {
				initial[f.key] = f.type === 'password' ? '' : ((row[f.key] as string | number) ?? '');
			}
		});
		setFormData(initial);
		setModalOpen(true);
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');

		try {
			if (editingRow) {
				await apiRequest(`/${resource}/cap-nhat`, {
					method: 'POST',
					body: JSON.stringify({
						[primaryKey]: editingRow[primaryKey],
						...formData,
					}),
				});
				toast.success(`Cập nhật ${title} thành công`);
			} else {
				await apiRequest(`/${resource}/them`, {
					method: 'POST',
					body: JSON.stringify(formData),
				});
				toast.success(`Thêm mới ${title} thành công`);
			}
			clearHomeCache();
			setModalOpen(false);
			await fetchRows();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu dữ liệu thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (row: Record<string, unknown>) => {
		if (!window.confirm('Bạn có chắc chắn muốn xóa bản ghi này?')) return;
		try {
			await apiRequest(`/${resource}/xoa`, {
				method: 'POST',
				body: JSON.stringify({ [primaryKey]: row[primaryKey] }),
			});
			clearHomeCache();
			toast.success(`Đã xóa bản ghi khỏi ${title}`);
			await fetchRows();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const handleToggleStatus = async (row: Record<string, unknown>) => {
		if (!statusToggle) return;
		const isActive = String(row[statusToggle.key] ?? '') === statusToggle.activeValue;
		const nextVal = isActive ? statusToggle.inactiveValue : statusToggle.activeValue;
		try {
			await apiRequest(`/${resource}/cap-nhat`, {
				method: 'POST',
				body: JSON.stringify({
					[primaryKey]: row[primaryKey],
					[statusToggle.key]: nextVal,
				}),
			});
			clearHomeCache();
			setRows((prev) =>
				prev.map((item) =>
					item[primaryKey] === row[primaryKey] ? { ...item, [statusToggle.key]: nextVal } : item,
				),
			);
			toast.success(nextVal === statusToggle.activeValue ? 'Đã chuyển sang Hoạt động' : 'Đã chuyển sang Tạm tắt');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const filteredRows = rows.filter((r) => {
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
	});

	return (
		<AdminLayout title={title}>
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				{/* Toolbar */}
				<div className="admin-toolbar">
					<input
						type="text"
						placeholder="Tìm kiếm nhanh..."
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
						+ Thêm mới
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
						Đang tải dữ liệu...
					</div>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										{columns.map((col) => (
											<th key={col.key}>{col.label}</th>
										))}
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{filteredRows.length === 0 ? (
										<tr>
											<td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
												Không có dữ liệu
											</td>
										</tr>
									) : (
										filteredRows.map((row) => (
											<tr key={String(row[primaryKey])}>
												{columns.map((col) => {
													if (statusToggle && col.key === statusToggle.key) {
														const isActive = String(row[statusToggle.key] ?? '') === statusToggle.activeValue;
														return (
															<td key={col.key}>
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
																	}}
																>
																	{isActive
																		? (statusToggle.activeLabel ?? 'Hoạt động')
																		: (statusToggle.inactiveLabel ?? 'Tạm tắt')}
																</button>
															</td>
														);
													}
													return (
														<td key={col.key}>
															{col.render ? col.render(row) : String(row[col.key] ?? '')}
														</td>
													);
												})}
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
										))
									)}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{filteredRows.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
									Không có dữ liệu
								</div>
							) : (
								filteredRows.map((row) => {
									const isActive = statusToggle
										? String(row[statusToggle.key] ?? '') === statusToggle.activeValue
										: false;
									return (
										<div key={String(row[primaryKey])} className="admin-mobile-card">
											<div className="admin-mobile-card-head">
												<strong style={{ color: 'var(--primary-dark)' }}>
													#{String(row[primaryKey])}
												</strong>
												{statusToggle && (
													<button
														type="button"
														onClick={() => handleToggleStatus(row)}
														style={{
															padding: '4px 12px',
															borderRadius: '999px',
															border: isActive ? '1px solid #10b981' : '1px solid #d1d5db',
															background: isActive ? '#d1fae5' : '#f3f4f6',
															color: isActive ? '#065f46' : '#6b7280',
															fontWeight: 700,
															fontSize: '0.76rem',
															cursor: 'pointer',
														}}
													>
														{isActive
															? (statusToggle.activeLabel ?? 'Hoạt động')
															: (statusToggle.inactiveLabel ?? 'Tạm tắt')}
													</button>
												)}
											</div>
											<div className="admin-mobile-card-rows">
												{columns
													.filter((col) => col.key !== primaryKey && (!statusToggle || col.key !== statusToggle.key))
													.map((col) => (
														<div key={col.key} className="admin-mobile-card-row">
															<span className="admin-mobile-card-label">{col.label}</span>
															<span style={{ textAlign: 'right', wordBreak: 'break-word', fontWeight: 600 }}>
																{col.render ? col.render(row) : String(row[col.key] ?? '—')}
															</span>
														</div>
													))}
											</div>
											<div className="admin-mobile-card-actions">
												<button
													type="button"
													onClick={() => openEdit(row)}
													style={{
														padding: '8px 12px',
														borderRadius: '8px',
														border: '1px solid var(--primary)',
														background: '#fff',
														color: 'var(--primary)',
														fontWeight: 700,
														fontSize: '0.84rem',
														cursor: 'pointer',
													}}
												>
													Sửa
												</button>
												<button
													type="button"
													onClick={() => handleDelete(row)}
													style={{
														padding: '8px 12px',
														borderRadius: '8px',
														border: '1px solid #fecaca',
														background: '#fef2f2',
														color: '#b91c1c',
														fontWeight: 700,
														fontSize: '0.84rem',
														cursor: 'pointer',
													}}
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

			{/* Modal Thêm / Sửa */}
			{modalOpen && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '520px' }}>
						<h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', marginBottom: '18px' }}>
							{editingRow ? `Cập nhật ${title}` : `Thêm mới ${title}`}
						</h2>

						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
							{fields.map((field) => (
								<div key={field.key}>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px', color: 'var(--text)' }}>
										{field.label}
									</label>
									{field.type === 'textarea' ? (
										<textarea
											rows={3}
											required={field.required && !editingRow}
											value={formData[field.key] ?? ''}
											onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
											style={{
												width: '100%',
												padding: '9px 12px',
												borderRadius: '8px',
												border: '1.5px solid var(--border)',
												boxSizing: 'border-box',
											}}
										/>
									) : field.type === 'select' ? (
										<select
											value={formData[field.key] ?? ''}
											onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
											style={{
												width: '100%',
												padding: '9px 12px',
												borderRadius: '8px',
												border: '1.5px solid var(--border)',
												boxSizing: 'border-box',
											}}
										>
											{field.options?.map((opt) => (
												<option key={opt.value} value={opt.value}>
													{opt.label}
												</option>
											))}
										</select>
									) : (
										<input
											type={field.type ?? 'text'}
											required={field.required && !editingRow}
											value={formData[field.key] ?? ''}
											onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
											style={{
												width: '100%',
												padding: '9px 12px',
												borderRadius: '8px',
												border: '1.5px solid var(--border)',
												boxSizing: 'border-box',
											}}
										/>
									)}
								</div>
							))}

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
