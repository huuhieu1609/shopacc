'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function ForgotPassword(): JSX.Element {
	const [step, setStep] = useState<'request' | 'reset'>('request');
	const [email, setEmail] = useState('');
	const [code, setCode] = useState('');
	const [matKhau, setMatKhau] = useState('');
	const [matKhauConfirm, setMatKhauConfirm] = useState('');
	const [cooldown, setCooldown] = useState(0);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');
	const toast = useToast();
	const router = useRouter();

	useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setInterval(() => {
			setCooldown((c) => (c > 0 ? c - 1 : 0));
		}, 1000);
		return () => clearInterval(timer);
	}, [cooldown]);

	const handleSendCode = async (e?: React.FormEvent) => {
		if (e) e.preventDefault();
		setError('');
		setSuccessMsg('');

		const trimmedEmail = email.trim();
		if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
			const msg = 'Vui lòng nhập địa chỉ email hợp lệ';
			setError(msg);
			toast.error(msg);
			return;
		}

		setLoading(true);
		try {
			const res = await apiRequest<{ email: string }>('/auth/quen-mat-khau', {
				method: 'POST',
				body: JSON.stringify({ email: trimmedEmail }),
			});
			const msg = res.message || 'Mã xác nhận đã được gửi về email của bạn.';
			setSuccessMsg(msg);
			toast.success(msg, 'Đã gửi mã');
			setStep('reset');
			setCooldown(60);
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Không thể gửi mã xác nhận';
			setError(msg);
			toast.error(msg);
		} finally {
			setLoading(false);
		}
	};

	const handleResetPassword = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');
		setSuccessMsg('');

		if (!/^\d{6}$/.test(code.trim())) {
			const msg = 'Mã xác nhận phải gồm đúng 6 chữ số';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (matKhau.length < 6) {
			const msg = 'Mật khẩu mới phải có ít nhất 6 ký tự';
			setError(msg);
			toast.error(msg);
			return;
		}
		if (matKhau !== matKhauConfirm) {
			const msg = 'Xác nhận mật khẩu mới không khớp';
			setError(msg);
			toast.error(msg);
			return;
		}

		setLoading(true);
		try {
			const res = await apiRequest('/auth/dat-lai-mat-khau', {
				method: 'POST',
				body: JSON.stringify({
					email: email.trim(),
					ma_xac_thuc: code.trim(),
					mat_khau: matKhau,
					mat_khau_confirmation: matKhauConfirm,
				}),
			});
			const msg = res.message || 'Đổi mật khẩu thành công!';
			toast.success(msg, 'Thành công');
			router.push('/login');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Đổi mật khẩu thất bại';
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
			<div className="page-container page-container--sm">
				<div className="page-card auth-card">
					<div style={{ marginBottom: '22px' }}>
						<h1 className="page-title" style={{ fontSize: '1.55rem', marginBottom: '6px' }}>
							Quên mật khẩu
						</h1>
						<p className="page-subtitle" style={{ marginBottom: 0 }}>
							{step === 'request'
								? 'Nhập email đã đăng ký để nhận mã xác nhận 6 số đổi lại mật khẩu'
								: `Nhập mã 6 số đã gửi tới ${email.trim()} và mật khẩu mới`}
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
								marginBottom: '16px',
							}}
						>
							{error}
						</div>
					)}

					{successMsg && (
						<div
							style={{
								background: '#ecfdf5',
								border: '1px solid #a7f3d0',
								color: '#065f46',
								padding: '10px 14px',
								borderRadius: '10px',
								fontSize: '0.88rem',
								fontWeight: 600,
								marginBottom: '16px',
							}}
						>
							{successMsg}
						</div>
					)}

					{step === 'request' ? (
						<form onSubmit={handleSendCode} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
							<div>
								<label style={labelStyle}>Email tài khoản</label>
								<input
									type="email"
									required
									placeholder="example@gmail.com"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									style={inputStyle}
								/>
							</div>

							<button
								type="submit"
								disabled={loading}
								style={{
									marginTop: '4px',
									width: '100%',
									padding: '12px',
									borderRadius: '10px',
									border: 'none',
									background: 'var(--gradient-primary)',
									color: '#fff',
									fontWeight: 700,
									fontSize: '0.96rem',
									cursor: loading ? 'not-allowed' : 'pointer',
									opacity: loading ? 0.75 : 1,
									boxShadow: '0 4px 14px var(--shadow-lg)',
								}}
							>
								{loading ? 'Đang gửi mã...' : 'Gửi mã xác nhận về Email'}
							</button>
						</form>
					) : (
						<form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
							<div>
								<label style={labelStyle}>Email tài khoản</label>
								<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
									<input type="email" value={email} disabled style={{ ...inputStyle, background: '#f5f0eb', color: '#6b564b' }} />
									<button
										type="button"
										onClick={() => {
											setStep('request');
											setError('');
											setSuccessMsg('');
										}}
										style={{
											padding: '10px 12px',
											borderRadius: '10px',
											border: '1px solid var(--border)',
											background: '#fff',
											fontWeight: 700,
											fontSize: '0.82rem',
											cursor: 'pointer',
											whiteSpace: 'nowrap',
										}}
									>
										Đổi email
									</button>
								</div>
							</div>

							<div>
								<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
									<label style={{ ...labelStyle, marginBottom: 0 }}>Mã xác nhận (6 chữ số)</label>
									<button
										type="button"
										disabled={cooldown > 0 || loading}
										onClick={() => handleSendCode()}
										style={{
											background: 'none',
											border: 'none',
											padding: 0,
											fontSize: '0.82rem',
											fontWeight: 700,
											color: cooldown > 0 ? 'var(--text-light)' : 'var(--primary)',
											cursor: cooldown > 0 || loading ? 'not-allowed' : 'pointer',
										}}
									>
										{cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
									</button>
								</div>
								<input
									type="text"
									inputMode="numeric"
									maxLength={6}
									required
									placeholder="Nhập 6 số từ email"
									value={code}
									onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
									style={{ ...inputStyle, letterSpacing: '4px', fontWeight: 800, fontSize: '1.05rem' }}
								/>
							</div>

							<div>
								<label style={labelStyle}>Mật khẩu mới</label>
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
								<label style={labelStyle}>Xác nhận mật khẩu mới</label>
								<input
									type="password"
									required
									minLength={6}
									placeholder="Nhập lại mật khẩu mới"
									value={matKhauConfirm}
									onChange={(e) => setMatKhauConfirm(e.target.value)}
									style={inputStyle}
								/>
							</div>

							<button
								type="submit"
								disabled={loading}
								style={{
									marginTop: '4px',
									width: '100%',
									padding: '12px',
									borderRadius: '10px',
									border: 'none',
									background: 'var(--gradient-primary)',
									color: '#fff',
									fontWeight: 700,
									fontSize: '0.96rem',
									cursor: loading ? 'not-allowed' : 'pointer',
									opacity: loading ? 0.75 : 1,
									boxShadow: '0 4px 14px var(--shadow-lg)',
								}}
							>
								{loading ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
							</button>
						</form>
					)}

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
						Nhớ mật khẩu rồi?{' '}
						<Link href="/login" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
							Quay lại đăng nhập
						</Link>
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
