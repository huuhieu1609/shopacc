'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import { useAuth, UserProfile } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function Register(): JSX.Element {
	const [hoTen, setHoTen] = useState('');
	const [tenDangNhap, setTenDangNhap] = useState('');
	const [email, setEmail] = useState('');
	const [soDienThoai, setSoDienThoai] = useState('');
	const [matKhau, setMatKhau] = useState('');
	const [matKhauConfirmation, setMatKhauConfirmation] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const { login } = useAuth();
	const toast = useToast();
	const router = useRouter();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');

		const cleanName = hoTen.trim();
		const cleanUser = tenDangNhap.trim();
		const cleanPhone = soDienThoai.trim();
		const cleanEmail = email.trim();

		if (!cleanName || cleanName.length < 2) {
			const msg = 'Vui lòng nhập đầy đủ họ và tên (ít nhất 2 ký tự)';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (!cleanUser || cleanUser.length < 3) {
			const msg = 'Tên đăng nhập phải có ít nhất 3 ký tự';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (!/^\d{10}$/.test(cleanPhone)) {
			const msg = 'Số điện thoại phải là số và đủ 10 chữ số';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
			const msg = 'Vui lòng nhập địa chỉ email hợp lệ';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (matKhau.length < 6) {
			const msg = 'Mật khẩu phải có ít nhất 6 ký tự';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (matKhau !== matKhauConfirmation) {
			setError('Xác nhận mật khẩu không khớp');
			toast.error('Xác nhận mật khẩu không khớp');
			return;
		}

		setLoading(true);
		try {
			const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/dang-ky', {
				method: 'POST',
				body: JSON.stringify({
					ho_ten: cleanName,
					ten_dang_nhap: cleanUser,
					email: cleanEmail,
					so_dien_thoai: cleanPhone,
					mat_khau: matKhau,
					mat_khau_confirmation: matKhauConfirmation,
				}),
			});

			if (res.data) {
				login(res.data.user, res.data.token);
				toast.success('Tạo tài khoản thành công! Chào mừng bạn đến với ShopAcc.', 'Đăng ký thành công');
				router.push('/');
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Đăng ký thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setLoading(false);
		}
	};

	const inputStyle: React.CSSProperties = {
		width: '100%',
		padding: '11px 14px',
		borderRadius: '10px',
		border: '1.5px solid var(--border)',
		fontSize: '0.94rem',
		outline: 'none',
		background: '#fffcf9',
		boxSizing: 'border-box',
	};

	const labelStyle: React.CSSProperties = {
		display: 'block',
		fontWeight: 700,
		fontSize: '0.86rem',
		marginBottom: '6px',
		color: 'var(--text)',
	};

	return (
		<UserLayout>
			<div className="page-container page-container--md">
				<div className="page-card auth-card">
					<div style={{ marginBottom: '24px' }}>
						<h1 className="page-title" style={{ fontSize: '1.6rem', marginBottom: '6px' }}>
							Đăng ký tài khoản
						</h1>
						<p className="page-subtitle" style={{ marginBottom: 0 }}>
							Tạo tài khoản ShopAcc.VN để bắt đầu mua sắm
						</p>
					</div>

					{error && (
						<div
							style={{
								background: '#fef2f2',
								border: '1px solid #fecaca',
								color: '#b91c1c',
								padding: '10px 14px',
								borderRadius: '10px',
								fontSize: '0.88rem',
								fontWeight: 600,
								marginBottom: '18px',
							}}
						>
							{error}
						</div>
					)}

					<form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
						<div>
							<label style={labelStyle}>
								Họ và tên <span style={{ color: '#ef4444' }}>*</span>
							</label>
							<input
								type="text"
								required
								placeholder="Ví dụ: Lê Hoàng Nam"
								value={hoTen}
								onChange={(e) => setHoTen(e.target.value)}
								style={inputStyle}
							/>
						</div>

						<div className="auth-grid-2">
							<div>
								<label style={labelStyle}>
									Tên đăng nhập <span style={{ color: '#ef4444' }}>*</span>
								</label>
								<input
									type="text"
									required
									minLength={3}
									placeholder="namgamer"
									value={tenDangNhap}
									onChange={(e) => setTenDangNhap(e.target.value)}
									style={inputStyle}
								/>
							</div>

							<div>
								<label style={labelStyle}>
									Số điện thoại (10 số) <span style={{ color: '#ef4444' }}>*</span>
								</label>
								<input
									type="tel"
									inputMode="numeric"
									pattern="[0-9]{10}"
									maxLength={10}
									required
									placeholder="09xxxxxxxx"
									value={soDienThoai}
									onChange={(e) => setSoDienThoai(e.target.value.replace(/\D/g, '').slice(0, 10))}
									style={inputStyle}
								/>
							</div>
						</div>

						<div>
							<label style={labelStyle}>
								Email <span style={{ color: '#ef4444' }}>*</span>
							</label>
							<input
								type="email"
								required
								placeholder="example@gmail.com"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								style={inputStyle}
							/>
						</div>

						<div className="auth-grid-2">
							<div>
								<label style={labelStyle}>
									Mật khẩu <span style={{ color: '#ef4444' }}>*</span>
								</label>
								<input
									type="password"
									required
									minLength={6}
									placeholder="Tối thiểu 6 ký tự"
									value={matKhau}
									onChange={(e) => setMatKhau(e.target.value)}
									style={inputStyle}
								/>
							</div>

							<div>
								<label style={labelStyle}>
									Xác nhận mật khẩu <span style={{ color: '#ef4444' }}>*</span>
								</label>
								<input
									type="password"
									required
									minLength={6}
									placeholder="Nhập lại mật khẩu"
									value={matKhauConfirmation}
									onChange={(e) => setMatKhauConfirmation(e.target.value)}
									style={inputStyle}
								/>
							</div>
						</div>

						<button
							type="submit"
							disabled={loading}
							style={{
								marginTop: '6px',
								width: '100%',
								padding: '12px',
								borderRadius: '10px',
								border: 'none',
								background: 'var(--gradient-primary)',
								color: '#fff',
								fontWeight: 700,
								fontSize: '0.98rem',
								cursor: loading ? 'not-allowed' : 'pointer',
								opacity: loading ? 0.75 : 1,
								boxShadow: '0 4px 14px var(--shadow-lg)',
							}}
						>
							{loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}
						</button>
					</form>

					<div
						style={{
							textAlign: 'center',
							marginTop: '22px',
							paddingTop: '18px',
							borderTop: '1px solid var(--border)',
							fontSize: '0.9rem',
							color: 'var(--text-light)',
						}}
					>
						Đã có tài khoản?{' '}
						<Link href="/login" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
							Đăng nhập
						</Link>
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
