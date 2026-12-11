'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { formatCurrencyVND, useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface DepositRow {
	id_nap_tien: number;
	ma_giao_dich: string;
	so_tien: number;
	noi_dung_chuyen_khoan?: string;
	trang_thai: string;
	ngay_tao?: string;
	phuong_thuc?: { ten_phuong_thuc?: string };
}

export default function DepositHistory(): JSX.Element {
	const { isAuthenticated } = useAuth();
	const [rows, setRows] = useState<DepositRow[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!isAuthenticated) {
			setLoading(false);
			return;
		}
		let mounted = true;
		apiRequest<DepositRow[]>('/nap-tien/cua-toi')
			.then((res) => {
				if (mounted && Array.isArray(res.data)) {
					setRows(res.data);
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

	return (
		<UserLayout>
			<div className="page-container">
				<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
						<div>
							<h1 className="page-title" style={{ marginBottom: '4px' }}>Lịch sử nạp tiền</h1>
							<p className="page-subtitle" style={{ marginBottom: 0 }}>
								Theo dõi các giao dịch nạp tiền MB Bank vào ví của bạn
							</p>
						</div>
						<Link href="/nap-tien" className="btn-topcore-register">
							Nạp tiền ngay
						</Link>
					</div>

					{!isAuthenticated ? (
						<div style={{ textAlign: 'center', padding: '32px' }}>
							<p style={{ color: 'var(--text-light)', marginBottom: '14px' }}>
								Vui lòng đăng nhập để xem lịch sử nạp tiền.
							</p>
							<Link href="/login" className="btn-topcore-register" style={{ display: 'inline-block' }}>
								Đăng nhập
							</Link>
						</div>
					) : loading ? (
						<div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-light)' }}>
							Đang tải lịch sử nạp tiền...
						</div>
					) : rows.length === 0 ? (
						<div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-light)' }}>
							Bạn chưa có giao dịch nạp tiền nào.
						</div>
					) : (
						<>
							<div className="data-table-wrap desktop-only-table">
								<table className="data-table">
									<thead>
										<tr>
											<th>Mã giao dịch</th>
											<th>Phương thức</th>
											<th>Nội dung CK</th>
											<th>Số tiền</th>
											<th>Trạng thái</th>
											<th>Thời gian</th>
										</tr>
									</thead>
									<tbody>
										{rows.map((row) => (
											<tr key={row.id_nap_tien}>
												<td><strong>{row.ma_giao_dich}</strong></td>
												<td>{row.phuong_thuc?.ten_phuong_thuc ?? 'MB Bank (VietQR)'}</td>
												<td>{row.noi_dung_chuyen_khoan ?? '—'}</td>
												<td style={{ fontWeight: 700, color: 'var(--success)' }}>
													+{formatCurrencyVND(Number(row.so_tien ?? 0))}
												</td>
												<td>
													<span className={`status-pill ${row.trang_thai === 'thanh_cong' ? 'success' : row.trang_thai === 'cho_xu_ly' ? 'warning' : 'danger'}`}>
														{row.trang_thai === 'thanh_cong'
															? 'Thành công'
															: row.trang_thai === 'cho_xu_ly'
																? 'Chờ xử lý'
																: row.trang_thai}
													</span>
												</td>
												<td>{row.ngay_tao ?? '—'}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>

							<div className="mobile-card-list">
								{rows.map((row) => (
									<div key={row.id_nap_tien} className="mobile-data-card">
										<div className="mobile-data-row">
											<strong style={{ color: 'var(--text)' }}>{row.ma_giao_dich}</strong>
											<span className={`status-pill ${row.trang_thai === 'thanh_cong' ? 'success' : row.trang_thai === 'cho_xu_ly' ? 'warning' : 'danger'}`}>
												{row.trang_thai === 'thanh_cong'
													? 'Thành công'
													: row.trang_thai === 'cho_xu_ly'
														? 'Chờ xử lý'
														: row.trang_thai}
											</span>
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Số tiền</span>
											<strong style={{ color: 'var(--success)', fontSize: '0.96rem' }}>
												+{formatCurrencyVND(Number(row.so_tien ?? 0))}
											</strong>
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Phương thức</span>
											<span>{row.phuong_thuc?.ten_phuong_thuc ?? 'MB Bank (VietQR)'}</span>
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Nội dung CK</span>
											<span style={{ wordBreak: 'break-word', textAlign: 'right' }}>{row.noi_dung_chuyen_khoan ?? '—'}</span>
										</div>
										<div className="mobile-data-row">
											<span className="mobile-data-label">Thời gian</span>
											<span style={{ fontSize: '0.82rem', color: 'var(--text-light)' }}>{row.ngay_tao ?? '—'}</span>
										</div>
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
