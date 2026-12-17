'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest } from '../../services/api';
import { formatCurrencyVND } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface GiaoDichItem {
	id_giao_dich_vi: number;
	loai_giao_dich: string;
	so_tien: number;
	so_du_truoc: number;
	so_du_sau: number;
	ma_tham_chieu?: string;
	mo_ta?: string;
	trang_thai: string;
	ngay_tao?: string;
}

interface ViTienItem {
	id_vi_tien: number;
	id_nguoi_dung: number;
	so_du: number;
	trang_thai: string;
	nguoi_dung?: {
		ten_dang_nhap: string;
		email: string;
		ho_so?: { ho_ten?: string };
	};
	giao_dich?: GiaoDichItem[];
}

export default function AdminWallets(): JSX.Element {
	const [wallets, setWallets] = useState<ViTienItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');
	const [search, setSearch] = useState('');

	// Adjust Balance Modal
	const [adjustWallet, setAdjustWallet] = useState<ViTienItem | null>(null);
	const [hanhDong, setHanhDong] = useState<'cong' | 'tru'>('cong');
	const [soTien, setSoTien] = useState<number>(100000);
	const [moTa, setMoTa] = useState('');
	const [saving, setSaving] = useState(false);
	const toast = useToast();

	// History Modal
	const [historyWallet, setHistoryWallet] = useState<ViTienItem | null>(null);

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError('');
		try {
			const res = await apiRequest<ViTienItem[]>('/vi-tien?all=1');
			setWallets(Array.isArray(res.data) ? res.data : []);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể tải danh sách ví tiền');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const openAdjust = (w: ViTienItem, action: 'cong' | 'tru') => {
		setAdjustWallet(w);
		setHanhDong(action);
		setSoTien(100000);
		setMoTa(action === 'cong' ? 'Admin cộng tiền vào tài khoản' : 'Admin trừ tiền tài khoản');
		setError('');
	};

	const handleAdjustSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!adjustWallet) return;
		setSaving(true);
		setError('');
		setSuccessMsg('');

		try {
			const res = await apiRequest('/vi-tien/dieu-chinh', {
				method: 'POST',
				body: JSON.stringify({
					id_vi_tien: adjustWallet.id_vi_tien,
					hanh_dong: hanhDong,
					so_tien: soTien,
					mo_ta: moTa,
				}),
			});
			setSuccessMsg(res.message);
			toast.success(res.message, hanhDong === 'cong' ? 'Cộng tiền thành công' : 'Trừ tiền thành công');
			setAdjustWallet(null);
			await fetchData();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Điều chỉnh số dư thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	const visibleWallets = wallets.filter((w) => {
		if (!search.trim()) return true;
		const q = search.toLowerCase();
		return (
			(w.nguoi_dung?.ho_so?.ho_ten ?? '').toLowerCase().includes(q) ||
			(w.nguoi_dung?.ten_dang_nhap ?? '').toLowerCase().includes(q) ||
			(w.nguoi_dung?.email ?? '').toLowerCase().includes(q)
		);
	});

	const totalSystemBalance = wallets.reduce((sum, w) => sum + Number(w.so_du ?? 0), 0);

	return (
		<AdminLayout title="Quản lý Số dư thành viên">
			<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
				<div className="admin-toolbar">
					<input
						type="text"
						placeholder="Tìm tên thành viên, username, email..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="admin-search-input"
					/>

					<div
						style={{
							background: '#fff4e6',
							border: '1px solid var(--border)',
							padding: '8px 16px',
							borderRadius: '10px',
							fontSize: '0.9rem',
							color: 'var(--text)',
						}}
					>
						Tổng số dư toàn hệ thống:{' '}
						<strong style={{ color: 'var(--primary-dark)', fontSize: '1.05rem' }}>
							{formatCurrencyVND(totalSystemBalance)}
						</strong>
					</div>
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
										<th>ID Ví</th>
										<th>Thành viên</th>
										<th>Email</th>
										<th>Số dư hiện tại</th>
										<th>Trạng thái</th>
										<th style={{ textAlign: 'right' }}>Điều chỉnh số dư</th>
									</tr>
								</thead>
								<tbody>
									{visibleWallets.map((w) => (
										<tr key={w.id_vi_tien}>
											<td><strong>#{w.id_vi_tien}</strong></td>
											<td>
												<div style={{ fontWeight: 700 }}>{w.nguoi_dung?.ho_so?.ho_ten || w.nguoi_dung?.ten_dang_nhap || `#${w.id_nguoi_dung}`}</div>
												<div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>@{w.nguoi_dung?.ten_dang_nhap ?? '—'}</div>
											</td>
											<td>{w.nguoi_dung?.email ?? '—'}</td>
											<td style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--success)' }}>
												{formatCurrencyVND(Number(w.so_du ?? 0))}
											</td>
											<td>
												<span className="status-pill success">{w.trang_thai}</span>
											</td>
											<td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
												<button
													type="button"
													onClick={() => openAdjust(w, 'cong')}
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: '1px solid #10b981',
														background: '#ecfdf5',
														color: '#065f46',
														fontWeight: 700,
														fontSize: '0.82rem',
														cursor: 'pointer',
														marginRight: '6px',
													}}
												>
													+ Cộng tiền
												</button>
												<button
													type="button"
													onClick={() => openAdjust(w, 'tru')}
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: '1px solid #fecaca',
														background: '#fef2f2',
														color: '#b91c1c',
														fontWeight: 700,
														fontSize: '0.82rem',
														cursor: 'pointer',
														marginRight: '6px',
													}}
												>
													- Trừ tiền
												</button>
												<button
													type="button"
													onClick={() => setHistoryWallet(w)}
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: '1px solid #0284c7',
														background: '#f0f9ff',
														color: '#0369a1',
														fontWeight: 600,
														fontSize: '0.82rem',
														cursor: 'pointer',
													}}
												>
													Lịch sử ({w.giao_dich?.length ?? 0})
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>

						<div className="admin-mobile-cards">
							{visibleWallets.map((w) => (
								<div key={w.id_vi_tien} className="admin-mobile-card">
									<div className="admin-mobile-card-head">
										<div style={{ minWidth: 0 }}>
											<div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-light)' }}>
												Ví #{w.id_vi_tien} • @{w.nguoi_dung?.ten_dang_nhap ?? '—'}
											</div>
											<div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
												{w.nguoi_dung?.ho_so?.ho_ten || w.nguoi_dung?.ten_dang_nhap || `#${w.id_nguoi_dung}`}
											</div>
										</div>
										<span className="status-pill success">{w.trang_thai}</span>
									</div>
									<div className="admin-mobile-card-rows">
										<div className="admin-mobile-card-row">
											<span className="admin-mobile-card-label">Email</span>
											<span style={{ wordBreak: 'break-all' }}>{w.nguoi_dung?.email ?? '—'}</span>
										</div>
										<div className="admin-mobile-card-row">
											<span className="admin-mobile-card-label">Số dư hiện tại</span>
											<strong style={{ color: 'var(--success)', fontSize: '1rem' }}>
												{formatCurrencyVND(Number(w.so_du ?? 0))}
											</strong>
										</div>
									</div>
									<div className="admin-mobile-card-actions">
										<button
											type="button"
											onClick={() => openAdjust(w, 'cong')}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #10b981', background: '#ecfdf5', color: '#065f46', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											+ Cộng tiền
										</button>
										<button
											type="button"
											onClick={() => openAdjust(w, 'tru')}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											- Trừ tiền
										</button>
										<button
											type="button"
											onClick={() => setHistoryWallet(w)}
											style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #0284c7', background: '#f0f9ff', color: '#0369a1', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
										>
											Lịch sử ({w.giao_dich?.length ?? 0})
										</button>
									</div>
								</div>
							))}
						</div>
					</>
				)}
			</div>

			{/* Modal Cộng / Trừ tiền */}
			{adjustWallet && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '460px' }}>
						<h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px' }}>
							{hanhDong === 'cong' ? 'Cộng tiền vào ví' : 'Trừ tiền từ ví'}
						</h2>
						<p style={{ fontSize: '0.86rem', color: 'var(--text-light)', marginBottom: '16px' }}>
							Thành viên: <strong>{adjustWallet.nguoi_dung?.ho_so?.ho_ten || adjustWallet.nguoi_dung?.ten_dang_nhap}</strong> — Số dư hiện tại:{' '}
							<strong>{formatCurrencyVND(Number(adjustWallet.so_du))}</strong>
						</p>

						<form onSubmit={handleAdjustSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
								<button
									type="button"
									onClick={() => setHanhDong('cong')}
									style={{
										padding: '9px',
										borderRadius: '8px',
										border: hanhDong === 'cong' ? '2px solid #10b981' : '1px solid var(--border)',
										background: hanhDong === 'cong' ? '#d1fae5' : '#fff',
										color: hanhDong === 'cong' ? '#065f46' : 'var(--text-light)',
										fontWeight: 700,
										cursor: 'pointer',
									}}
								>
									Cộng tiền (+)
								</button>
								<button
									type="button"
									onClick={() => setHanhDong('tru')}
									style={{
										padding: '9px',
										borderRadius: '8px',
										border: hanhDong === 'tru' ? '2px solid #ef4444' : '1px solid var(--border)',
										background: hanhDong === 'tru' ? '#fee2e2' : '#fff',
										color: hanhDong === 'tru' ? '#991b1b' : 'var(--text-light)',
										fontWeight: 700,
										cursor: 'pointer',
									}}
								>
									Trừ tiền (-)
								</button>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Số tiền (VNĐ)</label>
								<input
									type="number"
									required
									min={1000}
									value={soTien}
									onChange={(e) => setSoTien(Number(e.target.value))}
									style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box', fontWeight: 700 }}
								/>
							</div>

							<div>
								<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>Lý do / Ghi chú giao dịch</label>
								<input
									type="text"
									required
									value={moTa}
									onChange={(e) => setMoTa(e.target.value)}
									style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
								/>
							</div>

							<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
								<button type="button" onClick={() => setAdjustWallet(null)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>
									Hủy
								</button>
								<button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
									{saving ? 'Đang xử lý...' : 'Xác nhận'}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Modal Lịch sử giao dịch ví */}
			{historyWallet && (
				<div className="admin-modal-overlay" style={{ zIndex: 2100 }}>
					<div className="admin-modal-card" style={{ maxWidth: '720px' }}>
						<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
							<h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
								Biến động số dư: {historyWallet.nguoi_dung?.ho_so?.ho_ten || historyWallet.nguoi_dung?.ten_dang_nhap}
							</h2>
							<button type="button" onClick={() => setHistoryWallet(null)} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>
								Đóng
							</button>
						</div>

						<div className="data-table-wrap">
							<table className="data-table">
								<thead>
									<tr>
										<th>Loại</th>
										<th>Số tiền</th>
										<th>Trước GD</th>
										<th>Sau GD</th>
										<th>Nội dung</th>
										<th>Thời gian</th>
									</tr>
								</thead>
								<tbody>
									{(historyWallet.giao_dich ?? []).length === 0 ? (
										<tr>
											<td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-light)' }}>Chưa có giao dịch nào</td>
										</tr>
									) : (
										historyWallet.giao_dich!.map((gd) => (
											<tr key={gd.id_giao_dich_vi}>
												<td><strong>{gd.loai_giao_dich}</strong></td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>{formatCurrencyVND(Number(gd.so_tien))}</td>
												<td>{formatCurrencyVND(Number(gd.so_du_truoc))}</td>
												<td style={{ fontWeight: 700 }}>{formatCurrencyVND(Number(gd.so_du_sau))}</td>
												<td>{gd.mo_ta ?? '—'}</td>
												<td style={{ fontSize: '0.8rem' }}>{gd.ngay_tao ?? '—'}</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			)}
		</AdminLayout>
	);
}
