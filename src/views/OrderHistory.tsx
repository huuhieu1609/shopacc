'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { formatCurrencyVND, useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface UserOrder {
	id_don_hang: number;
	ma_don_hang: string;
	tien_phai_tra: number;
	trang_thai: string;
	ngay_tao?: string;
	chi_tiet_don_hang?: {
		ten_san_pham_snapshot: string;
		so_luong: number;
	}[];
}

export default function OrderHistory(): JSX.Element {
	const { isAuthenticated } = useAuth();
	const [orders, setOrders] = useState<UserOrder[]>([]);
	const [loading, setLoading] = useState(true);
	const [filter, setFilter] = useState<'all' | 'hoan_thanh' | 'cho_thanh_toan'>('all');

	useEffect(() => {
		if (!isAuthenticated) {
			setLoading(false);
			return;
		}
		let mounted = true;
		apiRequest<UserOrder[]>('/don-hang/cua-toi')
			.then((res) => {
				if (mounted && Array.isArray(res.data)) {
					setOrders(res.data);
				}
			})
			.catch(() => {})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, [isAuthenticated]);

	const rows =
		filter === 'all' ? orders : orders.filter((o) => o.trang_thai === filter);

	return (
		<UserLayout>
			<div className="page-container">
				<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
					<div
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							flexWrap: 'wrap',
							gap: '14px',
							marginBottom: '22px',
						}}
					>
						<div>
							<h1 className="page-title" style={{ marginBottom: '4px' }}>Lịch sử đơn hàng</h1>
							<p className="page-subtitle" style={{ marginBottom: 0 }}>
								Danh sách tài khoản game bạn đã đặt mua trên hệ thống
							</p>
						</div>

						<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
							{[
								{ key: 'all', label: 'Tất cả' },
								{ key: 'hoan_thanh', label: 'Hoàn thành' },
								{ key: 'cho_thanh_toan', label: 'Chờ thanh toán' },
							].map((tab) => {
								const active = filter === tab.key;
								return (
									<button
										key={tab.key}
										type="button"
										onClick={() => setFilter(tab.key as typeof filter)}
										style={{
											padding: '8px 14px',
											borderRadius: '8px',
											border: active ? 'none' : '1px solid var(--border)',
											background: active ? 'var(--gradient-primary)' : '#fffaf5',
											color: active ? '#fff' : 'var(--text)',
											fontWeight: 700,
											fontSize: '0.84rem',
											cursor: 'pointer',
										}}
									>
										{tab.label}
									</button>
								);
							})}
						</div>
					</div>

					{!isAuthenticated ? (
						<div style={{ textAlign: 'center', padding: '32px' }}>
							<p style={{ color: 'var(--text-light)', marginBottom: '14px' }}>
								Vui lòng đăng nhập để xem lịch sử đơn hàng và thông tin tài khoản đã mua.
							</p>
							<Link href="/login" className="btn-topcore-register" style={{ display: 'inline-block' }}>
								Đăng nhập ngay
							</Link>
						</div>
					) : loading ? (
						<div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-light)' }}>
							Đang tải lịch sử đơn hàng...
						</div>
					) : rows.length === 0 ? (
						<div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-light)' }}>
							Bạn chưa có đơn hàng nào.
						</div>
					) : (
						<>
							<div className="data-table-wrap desktop-only-table">
								<table className="data-table">
									<thead>
										<tr>
											<th>Mã đơn</th>
											<th>Sản phẩm</th>
											<th>Thanh toán</th>
											<th>Trạng thái</th>
											<th>Ngày mua</th>
											<th style={{ textAlign: 'right' }}>Thao tác</th>
										</tr>
									</thead>
									<tbody>
										{rows.map((row) => (
											<tr key={row.id_don_hang}>
												<td><strong>{row.ma_don_hang}</strong></td>
												<td>
													{row.chi_tiet_don_hang?.[0]?.ten_san_pham_snapshot ?? 'Tài khoản game'}
													{(row.chi_tiet_don_hang?.[0]?.so_luong ?? 1) > 1 && (
														<span style={{ color: 'var(--primary)', fontWeight: 700 }}>
															{' '}x{row.chi_tiet_don_hang![0].so_luong}
														</span>
													)}
												</td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>
													{formatCurrencyVND(Number(row.tien_phai_tra ?? 0))}
												</td>
												<td>
													<span className={`status-pill ${row.trang_thai === 'hoan_thanh' ? 'success' : 'warning'}`}>
														{row.trang_thai === 'hoan_thanh' ? 'Hoàn thành' : row.trang_thai}
													</span>
												</td>
												<td>{row.ngay_tao ?? '—'}</td>
												<td style={{ textAlign: 'right' }}>
													<Link
														href={`/don-hang/${row.id_don_hang}`}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															background: 'var(--gradient-primary)',
															color: '#fff',
															fontWeight: 700,
															fontSize: '0.8rem',
															textDecoration: 'none',
														}}
													>
														Xem tài khoản
													</Link>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>

							<div className="mobile-card-list">
								{rows.map((row) => (
									<div key={row.id_don_hang} className="mobile-data-card">
										<div className="mobile-data-row">
											<strong>{row.ma_don_hang}</strong>
											<span className={`status-pill ${row.trang_thai === 'hoan_thanh' ? 'success' : 'warning'}`}>
												{row.trang_thai === 'hoan_thanh' ? 'Hoàn thành' : row.trang_thai}
											</span>
										</div>
										<div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text)' }}>
											{row.chi_tiet_don_hang?.[0]?.ten_san_pham_snapshot ?? 'Tài khoản game'}
											{(row.chi_tiet_don_hang?.[0]?.so_luong ?? 1) > 1 && (
												<span style={{ color: 'var(--primary)' }}> x{row.chi_tiet_don_hang![0].so_luong}</span>
											)}
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Thanh toán</span>
											<strong style={{ color: 'var(--primary-dark)' }}>
												{formatCurrencyVND(Number(row.tien_phai_tra ?? 0))}
											</strong>
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Ngày mua</span>
											<span style={{ fontSize: '0.82rem', color: 'var(--text-light)' }}>{row.ngay_tao ?? '—'}</span>
										</div>
										<Link
											href={`/don-hang/${row.id_don_hang}`}
											style={{
												display: 'block',
												textAlign: 'center',
												padding: '9px 12px',
												borderRadius: '9px',
												background: 'var(--gradient-primary)',
												color: '#fff',
												fontWeight: 700,
												fontSize: '0.86rem',
												textDecoration: 'none',
											}}
										>
											Xem thông tin tài khoản
										</Link>
									</div>
								))}
							</div>
						</>
					)}
				</div>
			</div>
		</UserLayout>
	);
}
