'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest } from '../../services/api';
import { formatCurrencyVND } from '../../context/AuthContext';

interface DashboardStats {
	doanh_thu: {
		tong: number;
		hom_nay: number;
		tong_nap: number;
		tong_so_du_vi: number;
	};
	don_hang: {
		tong: number;
		hoan_thanh: number;
		cho_thanh_toan: number;
		dang_xu_ly: number;
		huy_hoan: number;
	};
	kho_tai_khoan: {
		tong: number;
		trong_kho: number;
		da_ban: number;
		loi: number;
	};
	he_thong: {
		tro_choi: number;
		danh_muc: number;
		san_pham: number;
		san_pham_dang_ban: number;
		nguoi_dung: number;
		cong_tac_vien: number;
	};
	don_hang_gan_nhat: {
		id_don_hang: number;
		ma_don_hang: string;
		tien_phai_tra: number;
		trang_thai: string;
		ngay_tao?: string;
		nguoi_dung?: { ten_dang_nhap: string; ho_so?: { ho_ten?: string } };
	}[];
	nap_tien_gan_nhat: {
		id_nap_tien: number;
		ma_giao_dich: string;
		so_tien: number;
		trang_thai: string;
		ngay_tao?: string;
		nguoi_dung?: { ten_dang_nhap: string; ho_so?: { ho_ten?: string } };
		phuong_thuc?: { ten_phuong_thuc?: string };
	}[];
}

const MODULES = [
	{ to: '/admin/tro-choi', title: 'Trò chơi', desc: 'Quản lý các tựa game trên shop' },
	{ to: '/admin/danh-muc', title: 'Danh mục', desc: 'Quản lý danh mục tài khoản game' },
	{ to: '/admin/san-pham', title: 'Sản phẩm', desc: 'Chọn trò chơi/danh mục, bật tắt trạng thái' },
	{ to: '/admin/tai-khoan-game', title: 'Kho Tài khoản', desc: 'Nhập kho nhiều acc Random / Danh mục' },
	{ to: '/admin/don-hang', title: 'Đơn hàng', desc: 'Xem chi tiết đơn hàng & tên khách hàng' },
	{ to: '/admin/nap-tien', title: 'Nạp tiền', desc: 'Quản lý giao dịch nạp tiền vào ví' },
	{ to: '/admin/so-du', title: 'Số dư thành viên', desc: 'Cộng / trừ tiền trực tiếp & biến động ví' },
	{ to: '/admin/nguoi-dung', title: 'Người dùng', desc: 'Quản lý tài khoản khách hàng' },
	{ to: '/admin/phan-quyen', title: 'Phân quyền', desc: 'Vai trò, quyền hạn & gán quyền' },
	{ to: '/admin/cong-tac-vien', title: 'Cộng tác viên', desc: 'Quản lý đại lý & mức chiết khấu' },
	{ to: '/admin/cau-hinh', title: 'Cấu hình Website', desc: 'Đổi tên TopCore & tải ảnh Banner' },
];

const ADMIN_STATS_CACHE_KEY = 'shopacc_admin_stats_v1';

export default function AdminDashboard(): JSX.Element {
	const [stats, setStats] = useState<DashboardStats | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	useEffect(() => {
		try {
			const raw = sessionStorage.getItem(ADMIN_STATS_CACHE_KEY);
			if (raw) {
				setStats(JSON.parse(raw) as DashboardStats);
				setLoading(false);
			}
		} catch {
			// Ignore
		}
		let mounted = true;
		apiRequest<DashboardStats>('/thong-ke/tong-quan')
			.then((res) => {
				if (mounted && res.data) {
					setStats(res.data);
					try {
						sessionStorage.setItem(ADMIN_STATS_CACHE_KEY, JSON.stringify(res.data));
					} catch {
						// Ignore
					}
				}
			})
			.catch((err) => {
				if (mounted) {
					setError(err instanceof Error ? err.message : 'Không thể tải thống kê');
				}
			})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, []);

	return (
		<AdminLayout title="Tổng quan & Thống kê hệ thống">
			{error && (
				<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '12px', marginBottom: '18px', fontWeight: 600 }}>
					{error}
				</div>
			)}

			{loading || !stats ? (
				<div className="page-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
					Đang tổng hợp dữ liệu thống kê toàn hệ thống...
				</div>
			) : (
				<>
					{/* Hàng 1: Thống kê Tài chính */}
					<div className="admin-dashboard-kpis">
						<div className="page-card" style={{ borderTop: '4px solid var(--primary)', padding: '20px' }}>
							<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 700 }}>TỔNG DOANH THU</div>
							<div style={{ fontSize: 'clamp(1.2rem, 4vw, 1.65rem)', fontWeight: 800, color: 'var(--primary-dark)', marginTop: '6px' }}>
								{formatCurrencyVND(stats.doanh_thu.tong)}
							</div>
							<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: '4px' }}>
								Hôm nay: <strong>{formatCurrencyVND(stats.doanh_thu.hom_nay)}</strong>
							</div>
						</div>

						<div className="page-card" style={{ borderTop: '4px solid #10b981', padding: '20px' }}>
							<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 700 }}>TỔNG TIỀN NẠP THÀNH CÔNG</div>
							<div style={{ fontSize: 'clamp(1.2rem, 4vw, 1.65rem)', fontWeight: 800, color: '#059669', marginTop: '6px' }}>
								{formatCurrencyVND(stats.doanh_thu.tong_nap)}
							</div>
							<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: '4px' }}>
								Tổng số dư ví khách: <strong>{formatCurrencyVND(stats.doanh_thu.tong_so_du_vi)}</strong>
							</div>
						</div>

						<div className="page-card" style={{ borderTop: '4px solid #0284c7', padding: '20px' }}>
							<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 700 }}>ĐƠN HÀNG ({stats.don_hang.tong})</div>
							<div style={{ fontSize: 'clamp(1.2rem, 4vw, 1.65rem)', fontWeight: 800, color: '#0369a1', marginTop: '6px' }}>
								{stats.don_hang.hoan_thanh} hoàn thành
							</div>
							<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: '4px' }}>
								Chờ TT: <strong>{stats.don_hang.cho_thanh_toan}</strong> • Hủy/Hoàn: <strong>{stats.don_hang.huy_hoan}</strong>
							</div>
						</div>

						<div className="page-card" style={{ borderTop: '4px solid #f59e0b', padding: '20px' }}>
							<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 700 }}>KHO TÀI KHOẢN ({stats.kho_tai_khoan.tong})</div>
							<div style={{ fontSize: 'clamp(1.2rem, 4vw, 1.65rem)', fontWeight: 800, color: '#d97706', marginTop: '6px' }}>
								{stats.kho_tai_khoan.trong_kho} trong kho
							</div>
							<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: '4px' }}>
								Đã bán: <strong>{stats.kho_tai_khoan.da_ban}</strong> • Lỗi: <strong>{stats.kho_tai_khoan.loi}</strong>
							</div>
						</div>
					</div>

					{/* Hàng 2: Thống kê Hệ thống chi tiết */}
					<div className="admin-dashboard-mini">
						{[
							{ label: 'Trò chơi', val: stats.he_thong.tro_choi },
							{ label: 'Danh mục', val: stats.he_thong.danh_muc },
							{ label: 'Tổng sản phẩm', val: stats.he_thong.san_pham },
							{ label: 'SP đang bán', val: stats.he_thong.san_pham_dang_ban },
							{ label: 'Thành viên', val: stats.he_thong.nguoi_dung },
							{ label: 'Cộng tác viên', val: stats.he_thong.cong_tac_vien },
						].map((m) => (
							<div
								key={m.label}
								style={{
									background: '#ffffff',
									border: '1px solid var(--border)',
									borderRadius: '14px',
									padding: '14px 16px',
								}}
							>
								<div style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 600 }}>{m.label}</div>
								<div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text)', marginTop: '4px' }}>{m.val}</div>
							</div>
						))}
					</div>

					{/* Hàng 3: Đơn hàng gần nhất & Nạp tiền gần nhất */}
					<div className="admin-dashboard-tables">
						<div className="page-card" style={{ padding: '20px' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
								<h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>Đơn hàng gần nhất</h2>
								<Link href="/admin/don-hang" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>
									Xem tất cả →
								</Link>
							</div>
							<div className="admin-desktop-table data-table-wrap">
								<table className="data-table">
									<thead>
										<tr>
											<th>Mã đơn</th>
											<th>Khách hàng</th>
											<th>Số tiền</th>
											<th>Trạng thái</th>
										</tr>
									</thead>
									<tbody>
										{stats.don_hang_gan_nhat.map((o) => (
											<tr key={o.id_don_hang}>
												<td><strong>{o.ma_don_hang}</strong></td>
												<td>{o.nguoi_dung?.ho_so?.ho_ten || o.nguoi_dung?.ten_dang_nhap || '—'}</td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>{formatCurrencyVND(Number(o.tien_phai_tra))}</td>
												<td><span className="status-pill warning">{o.trang_thai}</span></td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
							<div className="admin-mobile-cards">
								{stats.don_hang_gan_nhat.map((o) => (
									<div key={o.id_don_hang} className="admin-mobile-card">
										<div className="admin-mobile-card-head">
											<strong>{o.ma_don_hang}</strong>
											<span className="status-pill warning">{o.trang_thai}</span>
										</div>
										<div className="admin-mobile-card-rows">
											<div className="admin-mobile-card-row">
												<span className="admin-mobile-card-label">Khách hàng</span>
												<span>{o.nguoi_dung?.ho_so?.ho_ten || o.nguoi_dung?.ten_dang_nhap || '—'}</span>
											</div>
											<div className="admin-mobile-card-row">
												<span className="admin-mobile-card-label">Số tiền</span>
												<strong style={{ color: 'var(--primary-dark)' }}>{formatCurrencyVND(Number(o.tien_phai_tra))}</strong>
											</div>
										</div>
									</div>
								))}
							</div>
						</div>

						<div className="page-card" style={{ padding: '20px' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
								<h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>Lệnh nạp tiền gần nhất</h2>
								<Link href="/admin/nap-tien" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>
									Xem tất cả →
								</Link>
							</div>
							<div className="admin-desktop-table data-table-wrap">
								<table className="data-table">
									<thead>
										<tr>
											<th>Mã GD</th>
											<th>Thành viên</th>
											<th>Số tiền</th>
											<th>Trạng thái</th>
										</tr>
									</thead>
									<tbody>
										{stats.nap_tien_gan_nhat.map((d) => (
											<tr key={d.id_nap_tien}>
												<td><strong>{d.ma_giao_dich}</strong></td>
												<td>{d.nguoi_dung?.ho_so?.ho_ten || d.nguoi_dung?.ten_dang_nhap || '—'}</td>
												<td style={{ fontWeight: 700, color: 'var(--success)' }}>+{formatCurrencyVND(Number(d.so_tien))}</td>
												<td>
													<span className={`status-pill ${d.trang_thai === 'thanh_cong' ? 'success' : 'warning'}`}>
														{d.trang_thai}
													</span>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
							<div className="admin-mobile-cards">
								{stats.nap_tien_gan_nhat.map((d) => (
									<div key={d.id_nap_tien} className="admin-mobile-card">
										<div className="admin-mobile-card-head">
											<strong style={{ wordBreak: 'break-all' }}>{d.ma_giao_dich}</strong>
											<span className={`status-pill ${d.trang_thai === 'thanh_cong' ? 'success' : 'warning'}`}>
												{d.trang_thai}
											</span>
										</div>
										<div className="admin-mobile-card-rows">
											<div className="admin-mobile-card-row">
												<span className="admin-mobile-card-label">Thành viên</span>
												<span>{d.nguoi_dung?.ho_so?.ho_ten || d.nguoi_dung?.ten_dang_nhap || '—'}</span>
											</div>
											<div className="admin-mobile-card-row">
												<span className="admin-mobile-card-label">Số tiền</span>
												<strong style={{ color: 'var(--success)' }}>+{formatCurrencyVND(Number(d.so_tien))}</strong>
											</div>
										</div>
									</div>
								))}
							</div>
						</div>
					</div>
				</>
			)}

			{/* Truy cập nhanh các phân hệ */}
			<div className="page-card">
				<h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text)', marginBottom: '14px' }}>
					Truy cập nhanh phân hệ quản trị
				</h2>
				<div className="admin-dashboard-modules">
					{MODULES.map((m) => (
						<Link
							key={m.to}
							href={m.to}
							style={{
								padding: '14px',
								borderRadius: '12px',
								border: '1px solid var(--border)',
								background: '#fffaf5',
								textDecoration: 'none',
								color: 'var(--text)',
							}}
						>
							<div style={{ fontWeight: 800, fontSize: '0.96rem', color: 'var(--primary-dark)', marginBottom: '4px' }}>
								{m.title}
							</div>
							<div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{m.desc}</div>
						</Link>
					))}
				</div>
			</div>
		</AdminLayout>
	);
}
