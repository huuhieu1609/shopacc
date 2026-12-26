'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { useAuth, formatCurrencyVND } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function Profile(): JSX.Element {
	const { user, isAuthenticated } = useAuth();
	const toast = useToast();

	const [oldPassword, setOldPassword] = useState('');
	const [newPassword, setNewPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [changingPass, setChangingPass] = useState(false);
	const [passError, setPassError] = useState('');
	const [passSuccess, setPassSuccess] = useState('');

	const handleChangePassword = async (e: React.FormEvent) => {
		e.preventDefault();
		setPassError('');
		setPassSuccess('');

		if (!oldPassword) {
			const msg = 'Vui lòng nhập mật khẩu hiện tại';
			setPassError(msg);
			toast.error(msg);
			return;
		}
		if (newPassword.length < 6) {
			const msg = 'Mật khẩu mới phải có ít nhất 6 ký tự';
			setPassError(msg);
			toast.error(msg);
			return;
		}
		if (newPassword !== confirmPassword) {
			const msg = 'Xác nhận mật khẩu mới không khớp';
			setPassError(msg);
			toast.error(msg);
			return;
		}
		if (oldPassword === newPassword) {
			const msg = 'Mật khẩu mới phải khác mật khẩu hiện tại';
			setPassError(msg);
			toast.error(msg);
			return;
		}

		setChangingPass(true);
		try {
			const res = await apiRequest('/auth/doi-mat-khau', {
				method: 'POST',
				body: JSON.stringify({
					mat_khau_cu: oldPassword,
					mat_khau_moi: newPassword,
					mat_khau_moi_confirmation: confirmPassword,
				}),
			});
			const msg = res.message || 'Đổi mật khẩu thành công!';
			setPassSuccess(msg);
			toast.success(msg, 'Thành công');
			setOldPassword('');
			setNewPassword('');
			setConfirmPassword('');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Đổi mật khẩu thất bại';
			setPassError(msg);
			toast.error(msg);
		} finally {
			setChangingPass(false);
		}
	};

	const inputStyle: React.CSSProperties = {
		width: '100%',
		padding: '10px 14px',
		borderRadius: '10px',
		border: '1.5px solid var(--border)',
		fontSize: '0.94rem',
		outline: 'none',
		background: '#f8faff',
		boxSizing: 'border-box',
	};

	const labelStyle: React.CSSProperties = {
		display: 'block',
		fontWeight: 700,
		fontSize: '0.84rem',
		marginBottom: '6px',
		color: 'var(--text)',
	};

	return (
		<UserLayout>
			<div className="page-container page-container--profile">
				{!isAuthenticated || !user ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
						<h1 className="page-title">Thông tin cá nhân</h1>
						<p className="page-subtitle">Vui lòng đăng nhập để xem và quản lý thông tin tài khoản của bạn.</p>
						<Link href="/login" className="btn-topcore-register" style={{ display: 'inline-block' }}>
							Đăng nhập ngay
						</Link>
					</div>
				) : (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
						<div className="profile-layout-grid">
							{/* Cột trái: Thông tin tài khoản */}
							<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
								<div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '24px' }}>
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

								<div className="profile-info-grid">
									<div style={{ padding: '14px', borderRadius: '12px', background: '#f8faff', border: '1px solid var(--border)' }}>
										<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Email</div>
										<div style={{ fontWeight: 700, color: 'var(--text)', wordBreak: 'break-word' }}>{user.email}</div>
									</div>
									<div style={{ padding: '14px', borderRadius: '12px', background: '#f8faff', border: '1px solid var(--border)' }}>
										<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Số điện thoại</div>
										<div style={{ fontWeight: 700, color: 'var(--text)' }}>{user.so_dien_thoai ?? 'Chưa cập nhật'}</div>
									</div>
									<div style={{ padding: '14px', borderRadius: '12px', background: '#f8faff', border: '1px solid var(--border)' }}>
										<div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '4px' }}>Mã người dùng</div>
										<div style={{ fontWeight: 700, color: 'var(--text)' }}>#{user.id_nguoi_dung}</div>
									</div>
									<div style={{ padding: '14px', borderRadius: '12px', background: '#f8faff', border: '1px solid var(--border)' }}>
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
											background: '#f8faff',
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
											background: '#f8faff',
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

						{/* Khối Đổi mật khẩu */}
						<div className="page-card" style={{ borderTop: '4px solid var(--secondary)' }}>
							<h2 className="page-title" style={{ fontSize: '1.18rem', marginBottom: '4px' }}>
								Đổi mật khẩu
							</h2>
							<p className="page-subtitle" style={{ marginBottom: '18px' }}>
								Nhập mật khẩu hiện tại và mật khẩu mới để cập nhật bảo mật cho tài khoản của bạn.
							</p>

							{passError && (
								<div
									style={{
										background: '#fef2f2',
										border: '1px solid #fecaca',
										color: '#b91c1c',
										padding: '10px 14px',
										borderRadius: '10px',
										fontSize: '0.88rem',
										fontWeight: 600,
										marginBottom: '14px',
									}}
								>
									{passError}
								</div>
							)}

							{passSuccess && (
								<div
									style={{
										background: '#ecfdf5',
										border: '1px solid #a7f3d0',
										color: '#065f46',
										padding: '10px 14px',
										borderRadius: '10px',
										fontSize: '0.88rem',
										fontWeight: 600,
										marginBottom: '14px',
									}}
								>
									{passSuccess}
								</div>
							)}

							<form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
								<div className="auth-grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
									<div>
										<label style={labelStyle}>Mật khẩu hiện tại</label>
										<input
											type="password"
											required
											autoComplete="current-password"
											placeholder="Nhập mật khẩu cũ"
											value={oldPassword}
											onChange={(e) => setOldPassword(e.target.value)}
											style={inputStyle}
										/>
									</div>
									<div>
										<label style={labelStyle}>Mật khẩu mới</label>
										<input
											type="password"
											required
											minLength={6}
											autoComplete="new-password"
											placeholder="Tối thiểu 6 ký tự"
											value={newPassword}
											onChange={(e) => setNewPassword(e.target.value)}
											style={inputStyle}
										/>
									</div>
									<div>
										<label style={labelStyle}>Xác nhận mật khẩu mới</label>
										<input
											type="password"
											required
											minLength={6}
											autoComplete="new-password"
											placeholder="Nhập lại mật khẩu mới"
											value={confirmPassword}
											onChange={(e) => setConfirmPassword(e.target.value)}
											style={inputStyle}
										/>
									</div>
								</div>

								<div style={{ display: 'flex', justifyContent: 'flex-end' }}>
									<button
										type="submit"
										disabled={changingPass}
										style={{
											padding: '11px 24px',
											borderRadius: '10px',
											border: 'none',
											background: 'var(--gradient-primary)',
											color: '#fff',
											fontWeight: 700,
											fontSize: '0.94rem',
											cursor: changingPass ? 'not-allowed' : 'pointer',
											opacity: changingPass ? 0.75 : 1,
											boxShadow: '0 4px 12px var(--shadow-lg)',
										}}
									>
										{changingPass ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
									</button>
								</div>
							</form>
						</div>
					</div>
				)}
			</div>
		</UserLayout>
	);
}
