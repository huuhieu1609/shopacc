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
}

interface OrderDetailItem {
	id_chi_tiet_don_hang: number;
	ten_san_pham_snapshot: string;
	so_luong: number;
	don_gia: number;
	thanh_tien: number;
	tai_khoan_don_hang?: { id_tai_khoan_don_hang: number; id_tai_khoan_game: number | null; gia_ban: number }[];
}

interface OrderItem {
	id_don_hang: number;
	id_nguoi_dung: number;
	ma_don_hang: string;
	tong_tien: number;
	tien_giam: number;
	tien_phai_tra: number;
	phuong_thuc_thanh_toan?: string;
	trang_thai: string;
	ghi_chu?: string;
	ngay_tao?: string;
	nguoi_dung?: UserSummary;
	chi_tiet_don_hang?: OrderDetailItem[];
	giao_hang?: {
		trang_thai: string;
		noi_dung_giao_hang?: string;
		ngay_giao?: string;
	};
	lich_su?: {
		id_lich_su_don_hang: number;
		trang_thai_cu?: string;
		trang_thai_moi?: string;
		noi_dung?: string;
		ngay_tao?: string;
	}[];
}

const ORDER_STATUS_LABELS: Record<string, { label: string; tone: string }> = {
	cho_thanh_toan: { label: 'Chờ thanh toán', tone: 'warning' },
	da_thanh_toan: { label: 'Đã thanh toán', tone: 'success' },
	dang_xu_ly: { label: 'Đang xử lý', tone: 'warning' },
	hoan_thanh: { label: 'Hoàn thành', tone: 'success' },
	da_huy: { label: 'Đã hủy', tone: 'danger' },
	hoan_tien: { label: 'Hoàn tiền', tone: 'danger' },
};

export default function AdminOrders(): JSX.Element {
	const [orders, setOrders] = useState<OrderItem[]>([]);
	const [users, setUsers] = useState<UserSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [search, setSearch] = useState('');

	// Detail Modal
	const [detailOrder, setDetailOrder] = useState<OrderItem | null>(null);
	const [updatingStatus, setUpdatingStatus] = useState(false);

	// Create / Edit Modal
	const [modalOpen, setModalOpen] = useState(false);
	const [editingRow, setEditingRow] = useState<OrderItem | null>(null);
	const [idNguoiDung, setIdNguoiDung] = useState<number>(0);
	const [tongTien, setTongTien] = useState<number>(0);
	const [tienGiam, setTienGiam] = useState<number>(0);
	const [phuongThuc, setPhuongThuc] = useState('vi_noi_bo');
	const [trangThai, setTrangThai] = useState('cho_thanh_toan');
	const [ghiChu, setGhiChu] = useState('');
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const [orderRes, userRes] = await Promise.all([
				apiRequest<OrderItem[]>('/don-hang?all=1'),
				apiRequest<UserSummary[]>('/nguoi-dung?all=1'),
			]);
			setOrders(Array.isArray(orderRes.data) ? orderRes.data : []);
			setUsers(Array.isArray(userRes.data) ? userRes.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const getCustomerDisplay = (order: OrderItem) => {
		const u = order.nguoi_dung ?? users.find((x) => x.id_nguoi_dung === order.id_nguoi_dung);
		const name = u?.ho_so?.ho_ten || u?.ten_dang_nhap || `Khách #${order.id_nguoi_dung}`;
		return {
			name,
			username: u?.ten_dang_nhap ?? '',
			email: u?.email ?? '',
			phone: u?.so_dien_thoai ?? '',
		};
	};

	const openCreate = () => {
		setEditingRow(null);
		setIdNguoiDung(users[0]?.id_nguoi_dung ?? 0);
		setTongTien(0);
		setTienGiam(0);
		setPhuongThuc('vi_noi_bo');
		setTrangThai('cho_thanh_toan');
		setGhiChu('');
		setModalOpen(true);
	};

	const openEdit = (row: OrderItem) => {
		setEditingRow(row);
		setIdNguoiDung(row.id_nguoi_dung);
		setTongTien(Number(row.tong_tien ?? 0));
		setTienGiam(Number(row.tien_giam ?? 0));
		setPhuongThuc(row.phuong_thuc_thanh_toan ?? 'vi_noi_bo');
		setTrangThai(row.trang_thai);
		setGhiChu(row.ghi_chu ?? '');
		setModalOpen(true);
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');
		try {
			const payload = {
				id_nguoi_dung: idNguoiDung,
				tong_tien: tongTien,
				tien_giam: tienGiam,
				tien_phai_tra: Math.max(0, tongTien - tienGiam),
				phuong_thuc_thanh_toan: phuongThuc,
				trang_thai: trangThai,
				ghi_chu: ghiChu,
			};

			if (editingRow) {
				await apiRequest('/don-hang/cap-nhat', {
					method: 'POST',
					body: JSON.stringify({ id_don_hang: editingRow.id_don_hang, ...payload }),
				});
				toast.success('Cập nhật đơn hàng thành công');
			} else {
				await apiRequest('/don-hang/them', {
					method: 'POST',
					body: JSON.stringify(payload),
				});
				toast.success('Tạo đơn hàng mới thành công');
			}

			setModalOpen(false);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu đơn hàng thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const handleQuickStatusUpdate = async (order: OrderItem, nextStatus: string) => {
		setUpdatingStatus(true);
		try {
			const res = await apiRequest<OrderItem>('/don-hang/cap-nhat', {
				method: 'POST',
				body: JSON.stringify({
					id_don_hang: order.id_don_hang,
					trang_thai: nextStatus,
				}),
			});
			if (res.data) {
				setDetailOrder(res.data);
			}
			toast.success(`Đã cập nhật trạng thái đơn ${order.ma_don_hang}`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setUpdatingStatus(false);
		}
	};

	const handleDelete = async (row: OrderItem) => {
		if (!window.confirm(`Xóa đơn hàng ${row.ma_don_hang}?`)) return;
		try {
			await apiRequest('/don-hang/xoa', {
				method: 'POST',
				body: JSON.stringify({ id_don_hang: row.id_don_hang }),
			});
			toast.success(`Đã xóa đơn hàng ${row.ma_don_hang}`);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Xóa đơn hàng thất bại';
			setError(msg);
			toast.error(msg);
		}
	};

	const visibleOrders = orders.filter((o) => {
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		const cust = getCustomerDisplay(o);
		return (
			o.ma_don_hang.toLowerCase().includes(q) ||
			cust.name.toLowerCase().includes(q) ||
			cust.username.toLowerCase().includes(q)
		);
	});

	return (
		<AdminLayout title="Quản lý Đơn hàng">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div className="admin-toolbar">
					<input
						type="text"
						placeholder="Tìm mã đơn, tên khách hàng..."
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
						+ Tạo đơn hàng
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
						Đang tải danh sách đơn hàng...
					</div>
				) : (
					<>
						<div className="admin-desktop-table data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>Mã đơn</th>
										<th>Khách hàng</th>
										<th>Số SP</th>
										<th>Phải trả</th>
										<th>Thanh toán</th>
										<th>Trạng thái</th>
										<th style={{ textAlign: 'right' }}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{visibleOrders.map((row) => {
										const cust = getCustomerDisplay(row);
										const st = ORDER_STATUS_LABELS[row.trang_thai] ?? { label: row.trang_thai, tone: 'warning' };
										return (
											<tr key={row.id_don_hang}>
												<td><strong>{row.ma_don_hang}</strong></td>
												<td>
													<div style={{ fontWeight: 700, color: 'var(--text)' }}>{cust.name}</div>
													<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>
														#{row.id_nguoi_dung} {cust.username ? `• @${cust.username}` : ''}
													</div>
												</td>
												<td>{row.chi_tiet_don_hang?.length ?? 0}</td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>
													{formatCurrencyVND(Number(row.tien_phai_tra ?? 0))}
												</td>
												<td>{row.phuong_thuc_thanh_toan ?? '—'}</td>
												<td>
													<span className={`status-pill ${st.tone}`}>{st.label}</span>
												</td>
												<td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
													<button
														type="button"
														onClick={() => setDetailOrder(row)}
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
														Chi tiết
													</button>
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
							{visibleOrders.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
									Không có đơn hàng nào phù hợp
								</div>
							) : (
								visibleOrders.map((row) => {
									const cust = getCustomerDisplay(row);
									const st = ORDER_STATUS_LABELS[row.trang_thai] ?? { label: row.trang_thai, tone: 'warning' };
									return (
										<div key={row.id_don_hang} className="admin-mobile-card">
											<div className="admin-mobile-card-head">
												<div style={{ minWidth: 0 }}>
													<strong style={{ color: 'var(--primary-dark)' }}>{row.ma_don_hang}</strong>
													<div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: '2px' }}>
														{cust.name}
													</div>
													<div style={{ fontSize: '0.74rem', color: 'var(--text-light)' }}>
														#{row.id_nguoi_dung} {cust.username ? `• @${cust.username}` : ''}
													</div>
												</div>
												<span className={`status-pill ${st.tone}`} style={{ flexShrink: 0 }}>
													{st.label}
												</span>
											</div>
											<div className="admin-mobile-card-rows">
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Số sản phẩm</span>
													<strong>{row.chi_tiet_don_hang?.length ?? 0}</strong>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Phải trả</span>
													<strong style={{ color: 'var(--primary-dark)' }}>
														{formatCurrencyVND(Number(row.tien_phai_tra ?? 0))}
													</strong>
												</div>
												<div className="admin-mobile-card-row">
													<span className="admin-mobile-card-label">Thanh toán</span>
													<span>{row.phuong_thuc_thanh_toan ?? '—'}</span>
												</div>
											</div>
											<div className="admin-mobile-card-actions">
												<button
													type="button"
													onClick={() => setDetailOrder(row)}
													style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #0284c7', background: '#f0f9ff', color: '#0369a1', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
												>
													Chi tiết
												</button>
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

			{/* Modal Chi tiết Đơn hàng */}
			{detailOrder && (
				<div className="admin-modal-overlay" style={{ zIndex: 2100 }}>
					<div className="admin-modal-card" style={{ maxWidth: '760px' }}>
						<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '18px' }}>
							<div style={{ minWidth: 0 }}>
								<h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)', margin: 0, wordBreak: 'break-word' }}>
									Chi tiết đơn hàng {detailOrder.ma_don_hang}
								</h2>
								<div style={{ fontSize: '0.82rem', color: 'var(--text-light)' }}>
									Ngày tạo: {detailOrder.ngay_tao ?? '—'}
								</div>
							</div>
							<button
								type="button"
								onClick={() => setDetailOrder(null)}
								style={{
									padding: '6px 12px',
									borderRadius: '8px',
									border: '1px solid var(--border)',
									background: '#fff',
									fontWeight: 700,
									cursor: 'pointer',
									flexShrink: 0,
								}}
							>
								Đóng
							</button>
						</div>

						{/* Thông tin khách hàng & Tổng quan tiền */}
						<div className="admin-grid-2" style={{ marginBottom: '18px' }}>
							<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
								<div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--primary-dark)', marginBottom: '6px' }}>
									THÔNG TIN KHÁCH HÀNG
								</div>
								{(() => {
									const c = getCustomerDisplay(detailOrder);
									return (
										<div style={{ fontSize: '0.88rem', lineHeight: 1.6 }}>
											<div>Họ tên: <strong>{c.name}</strong> (ID #{detailOrder.id_nguoi_dung})</div>
											<div>Tài khoản: <strong>@{c.username || '—'}</strong></div>
											<div>Email: {c.email || '—'}</div>
											<div>SĐT: {c.phone || '—'}</div>
										</div>
									);
								})()}
							</div>

							<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
								<div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--primary-dark)', marginBottom: '6px' }}>
									THANH TOÁN & TRẠNG THÁI
								</div>
								<div style={{ fontSize: '0.88rem', lineHeight: 1.6 }}>
									<div>Tổng tiền: <strong>{formatCurrencyVND(Number(detailOrder.tong_tien))}</strong></div>
									<div>Tiền giảm: <strong>-{formatCurrencyVND(Number(detailOrder.tien_giam ?? 0))}</strong></div>
									<div>
										Phải trả:{' '}
										<strong style={{ color: 'var(--primary-dark)', fontSize: '1rem' }}>
											{formatCurrencyVND(Number(detailOrder.tien_phai_tra))}
										</strong>
									</div>
									<div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
										<span>Trạng thái:</span>
										<select
											disabled={updatingStatus}
											value={detailOrder.trang_thai}
											onChange={(e) => handleQuickStatusUpdate(detailOrder, e.target.value)}
											style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid var(--primary)', fontWeight: 700 }}
										>
											{Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
												<option key={k} value={k}>{v.label}</option>
											))}
										</select>
									</div>
								</div>
							</div>
						</div>

						{/* Bảng sản phẩm trong đơn */}
						<div style={{ marginBottom: '18px' }}>
							<div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: '8px', color: 'var(--text)' }}>
								Sản phẩm trong đơn hàng
							</div>
							<div className="data-table-wrap">
								<table className="data-table">
									<thead>
										<tr>
											<th>Sản phẩm</th>
											<th>SL</th>
											<th>Đơn giá</th>
											<th>Thành tiền</th>
											<th>Tài khoản đã gán</th>
										</tr>
									</thead>
									<tbody>
										{(detailOrder.chi_tiet_don_hang ?? []).length === 0 ? (
											<tr>
												<td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-light)' }}>
													Chưa có chi tiết sản phẩm
												</td>
											</tr>
										) : (
											(detailOrder.chi_tiet_don_hang ?? []).map((item) => (
												<tr key={item.id_chi_tiet_don_hang}>
													<td>{item.ten_san_pham_snapshot}</td>
													<td>{item.so_luong}</td>
													<td>{formatCurrencyVND(Number(item.don_gia))}</td>
													<td style={{ fontWeight: 700 }}>{formatCurrencyVND(Number(item.thanh_tien))}</td>
													<td>
														{(item.tai_khoan_don_hang ?? []).length > 0
															? item.tai_khoan_don_hang!
																	.map((t) =>
																		t.id_tai_khoan_game
																			? `Acc #${t.id_tai_khoan_game}`
																			: `Đã giao #${t.id_tai_khoan_don_hang} (đã xóa khỏi kho)`,
																	)
																	.join(', ')
															: 'Chưa gán'}
													</td>
												</tr>
											))
										)}
									</tbody>
								</table>
							</div>
						</div>

						{/* Thông tin giao hàng & Lịch sử */}
						{detailOrder.giao_hang && (
							<div style={{ padding: '12px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', marginBottom: '14px', fontSize: '0.86rem' }}>
								<strong>Giao hàng ({detailOrder.giao_hang.trang_thai}):</strong>{' '}
								{detailOrder.giao_hang.noi_dung_giao_hang ?? '—'}
							</div>
						)}

						{(detailOrder.lich_su ?? []).length > 0 && (
							<div>
								<div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: '6px' }}>Lịch sử trạng thái</div>
								<div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
									{detailOrder.lich_su!.map((h) => (
										<div key={h.id_lich_su_don_hang} style={{ fontSize: '0.82rem', padding: '8px 12px', background: '#f8fafc', borderRadius: '8px' }}>
											<strong>{h.trang_thai_cu || 'Mới'} → {h.trang_thai_moi}</strong>: {h.noi_dung}
										</div>
									))}
								</div>
							</div>
						)}
					</div>
				</div>
			)}

			{/* Modal Thêm / Sửa Đơn hàng */}
			{modalOpen && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '520px' }}>
						<h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '16px' }}>
							{editingRow ? `Cập nhật đơn hàng ${editingRow.ma_don_hang}` : 'Tạo đơn hàng mới'}
						</h2>
						<form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Khách hàng
								</label>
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

							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Tổng tiền
									</label>
									<input
										type="number"
										required
										value={tongTien}
										onChange={(e) => setTongTien(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Tiền giảm
									</label>
									<input
										type="number"
										value={tienGiam}
										onChange={(e) => setTienGiam(Number(e.target.value))}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
							</div>

							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Phương thức thanh toán
									</label>
									<input
										type="text"
										value={phuongThuc}
										onChange={(e) => setPhuongThuc(e.target.value)}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
										Trạng thái
									</label>
									<select
										value={trangThai}
										onChange={(e) => setTrangThai(e.target.value)}
										style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)' }}
									>
										{Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
											<option key={k} value={k}>{v.label}</option>
										))}
									</select>
								</div>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
									Ghi chú
								</label>
								<textarea
									rows={2}
									value={ghiChu}
									onChange={(e) => setGhiChu(e.target.value)}
									style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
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
