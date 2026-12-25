'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import { useAuth, UserProfile } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function Login(): JSX.Element {
	const [tenDangNhap, setTenDangNhap] = useState('');
	const [matKhau, setMatKhau] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const { login } = useAuth();
	const toast = useToast();
	const router = useRouter();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');
		setLoading(true);

		try {
			const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/dang-nhap', {
				method: 'POST',
				body: JSON.stringify({
					ten_dang_nhap: tenDangNhap.trim(),
					mat_khau: matKhau,
				}),
			});

			if (res.data) {
				login(res.data.user, res.data.token);
				toast.success(`Chào mừng ${res.data.user.ho_ten} quay trở lại!`, 'Đăng nhập thành công');
				router.push('/');
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Đăng nhập thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setLoading(false);
		}
	};

	return (
		<UserLayout>
			<div className="page-container page-container--sm">
				<div className="page-card auth-card">
					<div style={{ marginBottom: '26px' }}>
						<h1 className="page-title" style={{ fontSize: '1.6rem', marginBottom: '6px' }}>
							Đăng nhập
						</h1>
						<p className="page-subtitle" style={{ marginBottom: 0 }}>
							Đăng nhập vào tài khoản ShopAcc.VN của bạn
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

					<form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
						<div>
							<label
								style={{
									display: 'block',
									fontWeight: 700,
									fontSize: '0.86rem',
									marginBottom: '6px',
									color: 'var(--text)',
								}}
							>
								Tên đăng nhập hoặc Email
							</label>
							<input
								type="text"
								required
								placeholder="Nhập tên đăng nhập hoặc email"
								value={tenDangNhap}
								onChange={(e) => setTenDangNhap(e.target.value)}
								style={{
									width: '100%',
									padding: '11px 14px',
									borderRadius: '10px',
									border: '1.5px solid var(--border)',
									fontSize: '0.94rem',
									outline: 'none',
									background: '#fffcf9',
									boxSizing: 'border-box',
								}}
							/>
						</div>

						<div>
							<div
								style={{
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'space-between',
									marginBottom: '6px',
								}}
							>
								<label
									style={{
										fontWeight: 700,
										fontSize: '0.86rem',
										color: 'var(--text)',
									}}
								>
									Mật khẩu
								</label>
								<Link
									href="/quen-mat-khau"
									style={{
										fontSize: '0.84rem',
										fontWeight: 700,
										color: 'var(--primary)',
										textDecoration: 'none',
									}}
								>
									Quên mật khẩu?
								</Link>
							</div>
							<input
								type="password"
								required
								autoComplete="current-password"
								placeholder="Nhập mật khẩu"
								value={matKhau}
								onChange={(e) => setMatKhau(e.target.value)}
								style={{
									width: '100%',
									padding: '11px 14px',
									borderRadius: '10px',
									border: '1.5px solid var(--border)',
									fontSize: '0.94rem',
									outline: 'none',
									background: '#fffcf9',
									boxSizing: 'border-box',
								}}
							/>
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
							{loading ? 'Đang xử lý...' : 'Đăng nhập'}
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
						Chưa có tài khoản?{' '}
						<Link href="/register" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
							Đăng ký ngay
						</Link>
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
