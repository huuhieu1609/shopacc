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
					ho_ten: hoTen.trim(),
					ten_dang_nhap: tenDangNhap.trim(),
					email: email.trim(),
					so_dien_thoai: soDienThoai.trim() || null,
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
			<div className="page-container" style={{ maxWidth: '520px', margin: '40px auto' }}>
				<div
					className="page-card"
					style={{
						padding: '36px 32px',
						borderTop: '4px solid var(--primary)',
						borderRadius: '18px',
					}}
				>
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
							<label style={labelStyle}>Họ và tên</label>
							<input
								type="text"
								required
								placeholder="Ví dụ: Lê Hoàng Nam"
								value={hoTen}
								onChange={(e) => setHoTen(e.target.value)}
								style={inputStyle}
							/>
						</div>

						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
							<div>
								<label style={labelStyle}>Tên đăng nhập</label>
								<input
									type="text"
									required
									placeholder="namgamer"
									value={tenDangNhap}
									onChange={(e) => setTenDangNhap(e.target.value)}
									style={inputStyle}
								/>
							</div>

							<div>
								<label style={labelStyle}>Số điện thoại</label>
								<input
									type="text"
									placeholder="09xxxxxxxx"
									value={soDienThoai}
									onChange={(e) => setSoDienThoai(e.target.value)}
									style={inputStyle}
								/>
							</div>
						</div>

						<div>
							<label style={labelStyle}>Email</label>
							<input
								type="email"
								required
								placeholder="example@gmail.com"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								style={inputStyle}
							/>
						</div>

						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
							<div>
								<label style={labelStyle}>Mật khẩu</label>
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
								<label style={labelStyle}>Xác nhận mật khẩu</label>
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
