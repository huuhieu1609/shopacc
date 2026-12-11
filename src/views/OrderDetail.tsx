'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import { apiRequest } from '../services/api';
import { formatCurrencyVND } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface PurchasedAccount {
	id_tai_khoan_don_hang?: number;
	id_tai_khoan_game: number | null;
	ten_san_pham: string;
	gia_ban: number;
	raw: string;
	tai_khoan: string;
	mat_khau: string;
	gmail: string;
	mat_khau_gmail: string;
	thong_tin_khac: string;
	ghi_chu?: string;
}

interface OrderDetailResponse {
	id_don_hang: number;
	ma_don_hang: string;
	tong_tien: number;
	tien_giam: number;
	tien_phai_tra: number;
	phuong_thuc_thanh_toan: string;
	trang_thai: string;
	ngay_tao?: string;
	khach_hang: {
		ho_ten: string;
		ten_dang_nhap: string;
		email: string;
	};
	tai_khoan_da_mua: PurchasedAccount[];
}

export default function OrderDetail(): JSX.Element {
	const { id } = useParams() as { id: string };
	const searchParams = useSearchParams();
	const isJustBought = searchParams.get('new') === '1';

	const [order, setOrder] = useState<OrderDetailResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [copiedKey, setCopiedKey] = useState('');
	const toast = useToast();

	useEffect(() => {
		if (!id) return;
		let mounted = true;
		setLoading(true);
		setError('');

		apiRequest<OrderDetailResponse>('/don-hang/chi-tiet-cua-toi', {
			method: 'POST',
			body: JSON.stringify({ id_don_hang: Number(id) }),
		})
			.then((res) => {
				if (mounted && res.data) {
					setOrder(res.data);
				}
			})
			.catch((err) => {
				if (mounted) {
					setError(err instanceof Error ? err.message : 'Không thể tải thông tin tài khoản đơn hàng');
				}
			})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, [id]);

	const copyText = (val: string, key: string) => {
		if (!val) return;
		if (navigator.clipboard?.writeText) {
			navigator.clipboard.writeText(val).catch(() => {});
		} else {
			const textarea = document.createElement('textarea');
			textarea.value = val;
			textarea.style.position = 'fixed';
			textarea.style.opacity = '0';
			document.body.appendChild(textarea);
			textarea.select();
			document.execCommand('copy');
			document.body.removeChild(textarea);
		}
		setCopiedKey(key);
		toast.success('Đã sao chép vào bộ nhớ tạm');
		setTimeout(() => setCopiedKey(''), 1800);
	};

	const renderCopyCell = (value: string, key: string) => {
		if (!value) {
			return <span style={{ color: 'var(--muted)' }}>—</span>;
		}
		return (
			<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minWidth: 0 }}>
				<code
					style={{
						background: '#fff8f1',
						padding: '4px 8px',
						borderRadius: '6px',
						border: '1px solid var(--border)',
						fontWeight: 700,
						color: 'var(--text)',
						fontSize: '0.86rem',
						wordBreak: 'break-all',
					}}
				>
					{value}
				</code>
				<button
					type="button"
					onClick={() => copyText(value, key)}
					style={{
						padding: '4px 8px',
						borderRadius: '6px',
						border: '1px solid var(--primary)',
						background: copiedKey === key ? 'var(--primary)' : '#fff',
						color: copiedKey === key ? '#fff' : 'var(--primary)',
						fontWeight: 700,
						fontSize: '0.74rem',
						cursor: 'pointer',
						flexShrink: 0,
					}}
				>
					{copiedKey === key ? 'Đã chép' : 'Chép'}
				</button>
			</div>
		);
	};

	return (
		<UserLayout>
			<div className="page-container" style={{ maxWidth: '1160px' }}>
				<div style={{ marginBottom: '16px', fontSize: '0.88rem', color: 'var(--text-light)' }}>
					<Link href="/" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
						Trang chủ
					</Link>
					{' / '}
					<Link href="/lich-su-don-hang" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
						Lịch sử đơn hàng
					</Link>
					{order && ` / ${order.ma_don_hang}`}
				</div>

				{isJustBought && order && (
					<div
						style={{
							background: '#ecfdf5',
							border: '1px solid #10b981',
							color: '#065f46',
							padding: '16px 20px',
							borderRadius: '14px',
							marginBottom: '20px',
							fontWeight: 700,
						}}
					>
						Mua tài khoản thành công! Dưới đây là thông tin tài khoản của đơn hàng {order.ma_don_hang}. Vui lòng lưu lại và đổi mật khẩu ngay sau khi đăng nhập.
					</div>
				)}

				{loading ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px' }}>
						Đang tải thông tin tài khoản đã mua...
					</div>
				) : error || !order ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px' }}>
						<h2 style={{ color: '#b91c1c', marginBottom: '12px' }}>{error || 'Không tìm thấy đơn hàng'}</h2>
						<Link href="/lich-su-don-hang" className="btn-topcore-register" style={{ display: 'inline-block' }}>
							Về lịch sử đơn hàng
						</Link>
					</div>
				) : (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
						{/* Tổng quan đơn hàng */}
						<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
								<div>
									<h1 className="page-title" style={{ marginBottom: '4px' }}>
										Chi tiết tài khoản đơn hàng {order.ma_don_hang}
									</h1>
									<div style={{ fontSize: '0.86rem', color: 'var(--text-light)' }}>
										Thời gian mua: {order.ngay_tao ?? '—'} • Khách hàng: <strong>{order.khach_hang.ho_ten}</strong>
									</div>
								</div>
								<span className="status-pill success">
									{order.trang_thai === 'hoan_thanh' ? 'Hoàn thành' : order.trang_thai}
								</span>
							</div>

							<div className="order-summary-grid">
								<div style={{ padding: '12px 14px', borderRadius: '10px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>Tổng thanh toán</div>
									<div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary-dark)' }}>
										{formatCurrencyVND(order.tien_phai_tra)}
									</div>
								</div>
								<div style={{ padding: '12px 14px', borderRadius: '10px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>Số lượng tài khoản</div>
									<div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)' }}>
										{order.tai_khoan_da_mua.length} tài khoản
									</div>
								</div>
								<div style={{ padding: '12px 14px', borderRadius: '10px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>Phương thức</div>
									<div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)' }}>
										{order.phuong_thuc_thanh_toan === 'vi_noi_bo' ? 'Ví ShopAcc' : order.phuong_thuc_thanh_toan}
									</div>
								</div>
							</div>
						</div>

						{/* Bảng thông tin tài khoản tách cột theo | */}
						<div className="page-card" style={{ borderTop: '4px solid #10b981' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
								<div>
									<h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>
										Thông tin tài khoản đã nhận
									</h2>
									<div style={{ fontSize: '0.84rem', color: 'var(--text-light)' }}>
										Mỗi trường thông tin đã được tách sẵn thành từng cột riêng để bạn dễ dàng sao chép.
									</div>
								</div>

								{order.tai_khoan_da_mua.length > 0 && (
									<button
										type="button"
										onClick={() =>
											copyText(
												order.tai_khoan_da_mua.map((a) => a.raw).join('\n'),
												'copy-all',
											)
										}
										style={{
											padding: '9px 16px',
											borderRadius: '10px',
											border: 'none',
											background: 'var(--gradient-primary)',
											color: '#fff',
											fontWeight: 700,
											fontSize: '0.86rem',
											cursor: 'pointer',
										}}
									>
										{copiedKey === 'copy-all' ? 'Đã sao chép tất cả!' : 'Sao chép tất cả (định dạng gốc)'}
									</button>
								)}
							</div>

							<div className="data-table-wrap desktop-only-table">
								<table className="data-table">
									<thead>
										<tr>
											<th>#</th>
											<th>Tài khoản</th>
											<th>Mật khẩu</th>
											<th>Gmail</th>
											<th>Mật khẩu Gmail</th>
											<th>Khác</th>
										</tr>
									</thead>
									<tbody>
										{order.tai_khoan_da_mua.length === 0 ? (
											<tr>
												<td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-light)' }}>
													Đơn hàng này chưa có tài khoản nào được bàn giao.
												</td>
											</tr>
										) : (
											order.tai_khoan_da_mua.map((acc, idx) => {
												const rawParts = (acc.raw || '').split('|').map((s) => s.trim());
												const uVal = acc.tai_khoan || rawParts[0] || '';
												const pVal = acc.mat_khau || rawParts[1] || '';
												const gVal = acc.gmail || rawParts[2] || '';
												const gpVal = acc.mat_khau_gmail || rawParts[3] || '';
												const oVal = acc.thong_tin_khac || (rawParts.length > 4 ? rawParts.slice(4).join(' | ') : '');
												return (
													<tr key={acc.id_tai_khoan_don_hang ?? acc.id_tai_khoan_game ?? idx}>
														<td><strong>{idx + 1}</strong></td>
														<td>{renderCopyCell(uVal, `u-${idx}`)}</td>
														<td>{renderCopyCell(pVal, `p-${idx}`)}</td>
														<td>{renderCopyCell(gVal, `g-${idx}`)}</td>
														<td>{renderCopyCell(gpVal, `gp-${idx}`)}</td>
														<td>{renderCopyCell(oVal, `o-${idx}`)}</td>
													</tr>
												);
											})
										)}
									</tbody>
								</table>
							</div>

							<div className="mobile-card-list">
								{order.tai_khoan_da_mua.length === 0 ? (
									<div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-light)' }}>
										Đơn hàng này chưa có tài khoản nào được bàn giao.
									</div>
								) : (
									order.tai_khoan_da_mua.map((acc, idx) => {
										const rawParts = (acc.raw || '').split('|').map((s) => s.trim());
										const uVal = acc.tai_khoan || rawParts[0] || '';
										const pVal = acc.mat_khau || rawParts[1] || '';
										const gVal = acc.gmail || rawParts[2] || '';
										const gpVal = acc.mat_khau_gmail || rawParts[3] || '';
										const oVal = acc.thong_tin_khac || (rawParts.length > 4 ? rawParts.slice(4).join(' | ') : '');
										const fields = [
											{ label: 'Tài khoản', val: uVal, key: `mu-${idx}` },
											{ label: 'Mật khẩu', val: pVal, key: `mp-${idx}` },
											...(gVal ? [{ label: 'Gmail', val: gVal, key: `mg-${idx}` }] : []),
											...(gpVal ? [{ label: 'MK Gmail', val: gpVal, key: `mgp-${idx}` }] : []),
											...(oVal ? [{ label: 'Khác', val: oVal, key: `mo-${idx}` }] : []),
										];
										return (
											<div key={acc.id_tai_khoan_don_hang ?? acc.id_tai_khoan_game ?? idx} className="mobile-data-card">
												<div className="mobile-data-row">
													<strong>Tài khoản #{idx + 1}</strong>
													<button
														type="button"
														onClick={() => copyText(acc.raw, `m-raw-${idx}`)}
														style={{
															padding: '4px 10px',
															borderRadius: '6px',
															border: 'none',
															background: 'var(--gradient-primary)',
															color: '#fff',
															fontWeight: 700,
															fontSize: '0.74rem',
															cursor: 'pointer',
														}}
													>
														{copiedKey === `m-raw-${idx}` ? 'Đã chép' : 'Chép dòng'}
													</button>
												</div>
												{fields.map((f) => (
													<div key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
														<span className="mobile-data-label">{f.label}</span>
														{renderCopyCell(f.val, f.key)}
													</div>
												))}
											</div>
										);
									})
								)}
							</div>
						</div>
					</div>
				)}
			</div>
		</UserLayout>
	);
}
