'use client';

import React from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { useAuth, formatCurrencyVND } from '../context/AuthContext';

export default function Profile(): JSX.Element {
	const { user, isAuthenticated } = useAuth();

	return (
		<UserLayout>
			<div className="page-container" style={{ maxWidth: '1000px' }}>
				{!isAuthenticated || !user ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
						<h1 className="page-title">Thông tin cá nhân</h1>
						<p className="page-subtitle">Vui lòng đăng nhập để xem và quản lý thông tin tài khoản của bạn.</p>
						<Link href="/login" className="btn-topcore-register" style={{ display: 'inline-block' }}>
							Đăng nhập ngay
						</Link>
					</div>
				) : (
					<div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 1fr)', gap: '20px' }}>
						{/* Cột trái: Thông tin tài khoản */}
						<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
							<div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginBottom: '24px' }}>
								<img
									src={user.anh_dai_dien}
									alt={user.ho_ten}
									style={{
										width: '72px',
										height: '72px',
										borderRadius: '50%',
										border: '3px solid var(--primary)',
										objectFit: 'cover',
									}}
								/>
								<div>
									<h1 className="page-title" style={{ marginBottom: '2px', fontSize: '1.35rem' }}>
										{user.ho_ten}
									</h1>
									<div style={{ fontSize: '0.9rem', color: 'var(--text-light)', marginBottom: '6px' }}>
										@{user.ten_dang_nhap}
									</div>
									<span className="status-pill success">{user.vai_tro ?? 'KhachHang'}</span>
								</div>
							</div>

							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
								<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Email</div>
									<div style={{ fontWeight: 700, color: 'var(--text)', wordBreak: 'break-word' }}>{user.email}</div>
								</div>
								<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Số điện thoại</div>
									<div style={{ fontWeight: 700, color: 'var(--text)' }}>{user.so_dien_thoai ?? 'Chưa cập nhật'}</div>
								</div>
								<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Mã người dùng</div>
									<div style={{ fontWeight: 700, color: 'var(--text)' }}>#{user.id_nguoi_dung}</div>
								</div>
								<div style={{ padding: '14px', borderRadius: '12px', background: '#fffaf5', border: '1px solid var(--border)' }}>
									<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Trạng thái</div>
									<div style={{ fontWeight: 700, color: 'var(--success)' }}>Đang hoạt động</div>
								</div>
							</div>
						</div>

						{/* Cột phải: Số dư ví & Truy cập nhanh */}
						<div className="page-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
							<div>
								<div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-light)', marginBottom: '6px' }}>
									SỐ DƯ VÍ HIỆN TẠI
								</div>
								<div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary-dark)', marginBottom: '18px' }}>
									{formatCurrencyVND(user.so_du)}
								</div>
								<Link
									href="/nap-tien"
									style={{
										display: 'block',
										textAlign: 'center',
										padding: '12px',
										borderRadius: '10px',
										background: 'var(--gradient-primary)',
										color: '#fff',
										fontWeight: 700,
										textDecoration: 'none',
										boxShadow: '0 4px 12px var(--shadow-lg)',
									}}
								>
									Nạp tiền vào ví
								</Link>
							</div>

							<div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
								<Link
									href="/lich-su-don-hang"
									style={{
										padding: '10px 14px',
										borderRadius: '10px',
										background: '#fff8f1',
										border: '1px solid var(--border)',
										color: 'var(--text)',
										fontWeight: 600,
										fontSize: '0.9rem',
										textDecoration: 'none',
									}}
								>
									Xem lịch sử đơn hàng
								</Link>
								<Link
									href="/lich-su-nap-tien"
									style={{
										padding: '10px 14px',
										borderRadius: '10px',
										background: '#fff8f1',
										border: '1px solid var(--border)',
										color: 'var(--text)',
										fontWeight: 600,
										fontSize: '0.9rem',
										textDecoration: 'none',
									}}
								>
									Xem lịch sử nạp tiền
								</Link>
							</div>
						</div>
					</div>
				)}
			</div>
		</UserLayout>
	);
}
