'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { useAuth, formatCurrencyVND } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

const QUICK_AMOUNTS = [2000, 10000, 20000, 50000, 100000, 500000];

interface SePayInfo {
	bank_name: string;
	bank_display: string;
	account_number: string;
	account_name: string;
	min_amount: number;
}

const DEFAULT_SEPAY: SePayInfo = {
	bank_name: 'MBBank',
	bank_display: 'MB Bank (Ngân hàng TMCP Quân Đội)',
	account_number: '0342211914',
	account_name: 'TRAN MINH QUAN',
	min_amount: 2000,
};

export default function Deposit(): JSX.Element {
	const { user, isAuthenticated, updateBalance } = useAuth();
	const toast = useToast();

	const [sepay, setSepay] = useState<SePayInfo>(DEFAULT_SEPAY);
	const [amountInput, setAmountInput] = useState<string>('50000');
	const [activeOrderCode, setActiveOrderCode] = useState<string>('');
	const [copied, setCopied] = useState<string>('');
	const [submitting, setSubmitting] = useState(false);
	const [checking, setChecking] = useState(false);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');

	useEffect(() => {
		apiRequest<SePayInfo>('/sepay/thong-tin')
			.then((res) => {
				if (res.data) {
					setSepay(res.data);
				}
			})
			.catch(() => {});
	}, []);

	const minDepositAmount = Math.max(2000, sepay.min_amount || 2000);
	const numericAmount = Number(amountInput);
	const isAmountValid = Number.isFinite(numericAmount) && numericAmount >= minDepositAmount;

	const defaultMemo = user ? `SHOPACC ${user.ten_dang_nhap.toUpperCase()}` : 'SHOPACC NAPTIEN';
	const transferContent = activeOrderCode || defaultMemo;

	// Mã QR chính thức của SePay (tự động điền STK MB Bank, số tiền & nội dung)
	const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(sepay.account_number)}&bank=${encodeURIComponent(
		sepay.bank_name,
	)}&amount=${isAmountValid ? numericAmount : sepay.min_amount}&des=${encodeURIComponent(transferContent)}`;

	const handleCopy = (text: string, label: string) => {
		navigator.clipboard?.writeText(text);
		setCopied(label);
		toast.success(label === 'stk' ? 'Đã sao chép số tài khoản MB Bank' : 'Đã sao chép nội dung chuyển khoản');
		setTimeout(() => setCopied(''), 1800);
	};

	const handleCheckSePay = useCallback(
		async (silent = false) => {
			if (!isAuthenticated || !user) {
				if (!silent) toast.warning('Vui lòng đăng nhập để kiểm tra nạp tiền');
				return;
			}
			if (!silent) setChecking(true);
			try {
				const res = await apiRequest<{
					matched_count: number;
					credited_amount: number;
					so_du_moi: number;
				}>('/sepay/kiem-tra', { method: 'POST' });

				if (res.data && res.data.matched_count > 0) {
					updateBalance(res.data.so_du_moi);
					setActiveOrderCode('');
					const msg = `Nạp tiền thành công +${formatCurrencyVND(res.data.credited_amount)} vào ví qua SePay MB Bank!`;
					setSuccessMsg(msg);
					toast.success(msg, 'Nạp tiền thành công');
				} else if (!silent) {
					toast.info(res.message || 'Chưa nhận được chuyển khoản mới, vui lòng thử lại sau vài giây.');
				}
			} catch (err) {
				if (!silent) {
					const msg = err instanceof Error ? err.message : 'Kiểm tra giao dịch SePay thất bại';
					toast.error(msg);
				}
			} finally {
				if (!silent) setChecking(false);
			}
		},
		[isAuthenticated, user, updateBalance, toast],
	);

	// Chỉ tự động kiểm tra SePay khi đã bấm Tạo lệnh nạp, đang mở tab trên màn hình (tối đa 15 phút để tiết kiệm quota DB)
	useEffect(() => {
		if (!isAuthenticated || !activeOrderCode) return;
		handleCheckSePay(true);
		const startedAt = Date.now();
		const timer = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			if (Date.now() - startedAt > 15 * 60 * 1000) {
				clearInterval(timer);
				return;
			}
			handleCheckSePay(true);
		}, 10000);
		return () => clearInterval(timer);
	}, [isAuthenticated, activeOrderCode, handleCheckSePay]);

	const handleCreateDeposit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');
		setSuccessMsg('');

		if (!isAuthenticated || !user) {
			setError('Vui lòng đăng nhập để tạo lệnh nạp tiền.');
			toast.warning('Vui lòng đăng nhập để nạp tiền');
			return;
		}

		if (!Number.isFinite(numericAmount) || numericAmount < minDepositAmount) {
			setError(`Số tiền nạp tối thiểu là ${formatCurrencyVND(minDepositAmount)}.`);
			toast.error(`Số tiền nạp tối thiểu là ${formatCurrencyVND(minDepositAmount)}`);
			return;
		}

		setSubmitting(true);
		try {
			const res = await apiRequest<{ ma_giao_dich: string }>('/nap-tien/them', {
				method: 'POST',
				body: JSON.stringify({
					id_nguoi_dung: user.id_nguoi_dung,
					id_phuong_thuc_thanh_toan: 2,
					so_tien: numericAmount,
					noi_dung_chuyen_khoan: defaultMemo,
					trang_thai: 'cho_xu_ly',
				}),
			});
			const code = res.data?.ma_giao_dich || defaultMemo;
			setActiveOrderCode(code);
			const msg = `Đã tạo lệnh nạp ${formatCurrencyVND(numericAmount)} (Mã: ${code}). Hệ thống đang tự động kiểm tra SePay mỗi 6 giây!`;
			setSuccessMsg(msg);
			toast.success(msg, 'Tạo lệnh nạp thành công');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Tạo lệnh nạp tiền thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<UserLayout>
			<div className="page-container page-container--lg">
				<div className="deposit-grid">
					{/* Cột trái: Nhập số tiền muốn nạp qua MB Bank (SePay) */}
					<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
						<h1 className="page-title">Nạp tiền tự động MB Bank (SePay)</h1>
						<p className="page-subtitle">
							Hệ thống tích hợp <strong>SePay MB Bank</strong> tự động cộng tiền 24/7. Số tiền nạp tối thiểu là{' '}
							<strong>{formatCurrencyVND(sepay.min_amount)}</strong>.
						</p>

						<form onSubmit={handleCreateDeposit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
							<div>
								<label
									style={{
										display: 'block',
										fontWeight: 700,
										fontSize: '0.88rem',
										color: 'var(--text)',
										marginBottom: '8px',
									}}
								>
									Nhập số tiền muốn nạp (VNĐ — tối thiểu 2.000đ)
								</label>
								<input
									type="number"
									min={minDepositAmount}
									step={1000}
									required
									placeholder="Nhập số tiền, ví dụ: 50000"
									value={amountInput}
									onKeyDown={(e) => {
										if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
											e.preventDefault();
										}
									}}
									onChange={(e) => {
										const val = e.target.value;
										if (val.startsWith('-')) return;
										setAmountInput(val);
									}}
									style={{
										width: '100%',
										padding: '12px 14px',
										borderRadius: '10px',
										border: isAmountValid ? '1.5px solid var(--border)' : '1.5px solid #ef4444',
										fontSize: '1.1rem',
										fontWeight: 800,
										color: 'var(--primary-dark)',
										background: '#fffcf9',
										boxSizing: 'border-box',
										outline: 'none',
									}}
								/>
								{!isAmountValid && (
									<div style={{ color: '#dc2626', fontSize: '0.82rem', fontWeight: 600, marginTop: '6px' }}>
										Vui lòng nhập số tiền từ {formatCurrencyVND(minDepositAmount)} trở lên (không chấp nhận số âm hoặc dưới 2.000đ).
									</div>
								)}
							</div>

							<div>
								<div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text)', marginBottom: '8px' }}>
									Hoặc chọn nhanh mệnh giá
								</div>
								<div className="deposit-amounts-grid">
									{QUICK_AMOUNTS.map((amt) => {
										const active = numericAmount === amt;
										return (
											<button
												key={amt}
												type="button"
												onClick={() => setAmountInput(String(amt))}
												style={{
													padding: '10px',
													borderRadius: '10px',
													border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
													background: active ? 'var(--gradient-primary)' : '#fffaf5',
													color: active ? '#ffffff' : 'var(--text)',
													fontWeight: 700,
													fontSize: '0.88rem',
													cursor: 'pointer',
												}}
											>
												{formatCurrencyVND(amt)}
											</button>
										);
									})}
								</div>
							</div>

							{error && (
								<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: 600 }}>
									{error}
								</div>
							)}

							{successMsg && (
								<div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: 600 }}>
									{successMsg}{' '}
									<Link href="/lich-su-nap-tien" style={{ color: '#047857', fontWeight: 800 }}>
										Xem lịch sử nạp
									</Link>
								</div>
							)}

							<div className="deposit-actions-grid">
								<button
									type="submit"
									disabled={submitting || !isAmountValid}
									style={{
										padding: '12px',
										borderRadius: '10px',
										border: 'none',
										background: 'var(--gradient-primary)',
										color: '#fff',
										fontWeight: 800,
										fontSize: '0.92rem',
										cursor: submitting || !isAmountValid ? 'not-allowed' : 'pointer',
										opacity: submitting || !isAmountValid ? 0.65 : 1,
										boxShadow: '0 4px 14px var(--shadow-lg)',
									}}
								>
									{submitting ? 'Đang tạo lệnh...' : 'Tạo lệnh nạp'}
								</button>

								<button
									type="button"
									disabled={checking}
									onClick={() => handleCheckSePay(false)}
									style={{
										padding: '12px',
										borderRadius: '10px',
										border: '1.5px solid #0284c7',
										background: '#f0f9ff',
										color: '#0369a1',
										fontWeight: 800,
										fontSize: '0.92rem',
										cursor: checking ? 'not-allowed' : 'pointer',
									}}
								>
									{checking ? 'Đang kiểm tra SePay...' : 'Đã chuyển? Kiểm tra ngay'}
								</button>
							</div>
						</form>

						{/* Thông tin chuyển khoản thủ công */}
						<div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
							<div style={{ fontWeight: 800, color: 'var(--text)' }}>Thông tin tài khoản MB Bank (SePay)</div>

							<div className="deposit-info-row" style={{ background: '#fffcf9', border: '1px solid var(--border)' }}>
								<div>
									<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>Số tài khoản {sepay.bank_name}</div>
									<div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary-dark)' }}>{sepay.account_number}</div>
								</div>
								<button
									type="button"
									onClick={() => handleCopy(sepay.account_number, 'stk')}
									style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', flexShrink: 0 }}
								>
									{copied === 'stk' ? 'Đã chép' : 'Sao chép'}
								</button>
							</div>

							<div style={{ padding: '10px 12px', background: '#fffcf9', border: '1px solid var(--border)', borderRadius: '10px' }}>
								<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>Ngân hàng</div>
								<div style={{ fontWeight: 700 }}>{sepay.bank_display}</div>
							</div>

							<div className="deposit-info-row" style={{ background: '#fff4e6', border: '1.5px dashed var(--primary)' }}>
								<div style={{ minWidth: 0 }}>
									<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>Nội dung chuyển khoản (bắt buộc nhập đúng)</div>
									<div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)', wordBreak: 'break-word' }}>{transferContent}</div>
								</div>
								<button
									type="button"
									onClick={() => handleCopy(transferContent, 'nd')}
									style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', flexShrink: 0 }}
								>
									{copied === 'nd' ? 'Đã chép' : 'Sao chép'}
								</button>
							</div>
						</div>
					</div>

					{/* Cột phải: Mã QR SePay MB Bank */}
					<div className="page-card" style={{ textAlign: 'center', background: '#fffcf9', borderTop: '4px solid #0284c7' }}>
						<div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text)', marginBottom: '6px' }}>
							Quét mã QR SePay — MB Bank
						</div>
						<p style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginBottom: '16px' }}>
							Mở app ngân hàng quét mã QR bên dưới để tự động điền số tài khoản <strong>{sepay.account_number}</strong>, số tiền và nội dung chuyển khoản.
						</p>

						<div
							style={{
								background: '#ffffff',
								padding: '14px',
								borderRadius: '16px',
								border: '1.5px solid var(--border)',
								display: 'inline-block',
								boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
								marginBottom: '14px',
							}}
						>
							<img
								src={qrUrl}
								alt="Mã QR SePay MB Bank"
								style={{ width: '100%', maxWidth: '280px', height: 'auto', display: 'block', borderRadius: '10px' }}
							/>
						</div>

						<div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text)' }}>
							Số tiền trên QR:{' '}
							<span style={{ color: 'var(--primary-dark)', fontSize: '1.05rem' }}>
								{formatCurrencyVND(isAmountValid ? numericAmount : sepay.min_amount)}
							</span>
						</div>
						<div style={{ fontSize: '0.82rem', color: 'var(--text-light)', marginTop: '4px' }}>
							Nội dung: <strong>{transferContent}</strong>
						</div>

						{isAuthenticated && (
							<div
								style={{
									marginTop: '14px',
									padding: '10px 12px',
									borderRadius: '10px',
									background: '#f0f9ff',
									border: '1px solid #bae6fd',
									color: '#0369a1',
									fontSize: '0.82rem',
									fontWeight: 600,
								}}
							>
								Đang tự động kiểm tra giao dịch SePay mỗi 5 giây cho nội dung <strong>{transferContent}</strong>...
							</div>
						)}
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
