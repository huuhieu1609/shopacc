'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isUserAdmin, useAuth, UserProfile } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../services/api';

export default function AdminLogin(): JSX.Element {
	const [tenDangNhap, setTenDangNhap] = useState('');
	const [matKhau, setMatKhau] = useState('');
	const [maAdmin, setMaAdmin] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const { hydrated, isAuthenticated, isAdmin, login } = useAuth();
	const toast = useToast();
	const router = useRouter();

	useEffect(() => {
		if (hydrated && isAuthenticated && isAdmin) {
			router.replace('/admin');
		}
	}, [hydrated, isAuthenticated, isAdmin, router]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');
		setLoading(true);

		try {
			const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/admin-dang-nhap', {
				method: 'POST',
				body: JSON.stringify({
					ten_dang_nhap: tenDangNhap.trim(),
					mat_khau: matKhau,
					ma_admin: maAdmin.trim(),
				}),
			});

			if (res.data) {
				if (!isUserAdmin(res.data.user)) {
					const msg = 'Tài khoản này chưa được cấp quyền Quản trị (Admin).';
					setError(msg);
					toast.error(msg);
					return;
				}
				login(res.data.user, res.data.token);
				toast.success(`Chào mừng quản trị viên ${res.data.user.ho_ten}!`, 'Đăng nhập quản trị thành công');
				router.replace('/admin');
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
		<div
			style={{
				minHeight: '100vh',
				background: 'linear-gradient(135deg, #2b1b12 0%, #462b1c 100%)',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				padding: '16px',
			}}
		>
			<div
				style={{
					background: '#ffffff',
					borderRadius: '18px',
					width: '100%',
					maxWidth: '420px',
					padding: '28px 22px',
					borderTop: '4px solid var(--primary)',
					boxShadow: '0 20px 50px rgba(0,0,0,0.35)',
					boxSizing: 'border-box',
				}}
			>
				<div style={{ marginBottom: '24px' }}>
					<div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '4px' }}>
						HỆ THỐNG QUẢN TRỊ
					</div>
					<h1 style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 6px' }}>
						Đăng nhập Admin
					</h1>
					<p style={{ fontSize: '0.88rem', color: 'var(--text-light)', margin: 0 }}>
						Quản lý toàn bộ dữ liệu ShopAcc.VN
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
							fontSize: '0.86rem',
							fontWeight: 600,
							marginBottom: '16px',
						}}
					>
						{error}
					</div>
				)}

				<form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
					<div>
						<label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>
							Tài khoản quản trị
						</label>
						<input
							type="text"
							required
							placeholder="admin"
							value={tenDangNhap}
							onChange={(e) => setTenDangNhap(e.target.value)}
							style={{
								width: '100%',
								padding: '11px 14px',
								borderRadius: '10px',
								border: '1.5px solid var(--border)',
								fontSize: '0.94rem',
								outline: 'none',
								boxSizing: 'border-box',
							}}
						/>
					</div>

					<div>
						<label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>
							Mật khẩu
						</label>
						<input
							type="password"
							required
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
								boxSizing: 'border-box',
							}}
						/>
					</div>

					<div>
						<label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>
							Mã Admin
						</label>
						<input
							type="password"
							name="admin_access_code"
							autoComplete="off"
							required
							placeholder="Nhập mã bảo mật Admin"
							value={maAdmin}
							onChange={(e) => setMaAdmin(e.target.value)}
							style={{
								width: '100%',
								padding: '11px 14px',
								borderRadius: '10px',
								border: '1.5px solid var(--border)',
								fontSize: '0.94rem',
								outline: 'none',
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
							fontSize: '0.96rem',
							cursor: loading ? 'not-allowed' : 'pointer',
							boxShadow: '0 4px 14px var(--shadow-lg)',
						}}
					>
						{loading ? 'Đang xác thực...' : 'Đăng nhập vào Admin'}
					</button>
				</form>

				<div style={{ marginTop: '20px', textAlign: 'center', fontSize: '0.84rem' }}>
					<Link href="/" style={{ color: 'var(--text-light)', textDecoration: 'none', fontWeight: 600 }}>
						Quay lại trang chủ
					</Link>
				</div>
			</div>
		</div>
	);
}
