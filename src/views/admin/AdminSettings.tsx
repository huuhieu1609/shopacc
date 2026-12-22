'use client';

import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { apiRequest, apiUploadFile } from '../../services/api';
import { BannerSlide, SiteConfig, useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';

export default function AdminSettings(): JSX.Element {
	const { config, setConfigLocal } = useSiteConfig();
	const [siteName, setSiteName] = useState(config.site_name);
	const [siteSuffix, setSiteSuffix] = useState(config.site_suffix);
	const [hotline, setHotline] = useState(config.hotline);
	const [email, setEmail] = useState(config.email);
	const [noticeTitle, setNoticeTitle] = useState(config.notice_title ?? 'THÔNG BÁO QUAN TRỌNG');
	const [noticeContent, setNoticeContent] = useState(config.notice_content ?? '');
	const [banners, setBanners] = useState<BannerSlide[]>(config.banners);
	const [sepayBankName, setSepayBankName] = useState('MBBank');
	const [sepayBankAccount, setSepayBankAccount] = useState('0342211914');
	const [sepayAccountName, setSepayAccountName] = useState('SHOPACC MBBANK');
	const [sepayApiToken, setSepayApiToken] = useState('');
	const [sepayMaskedToken, setSepayMaskedToken] = useState('');
	const [toolApiUrl, setToolApiUrl] = useState('https://shopminhthien.com/api/v1');
	const [toolApiToken, setToolApiToken] = useState('');
	const [toolMaskedToken, setToolMaskedToken] = useState('');
	const [toolClientDomain, setToolClientDomain] = useState('');
	const [toolMarkupPercent, setToolMarkupPercent] = useState<number>(0);
	const [disabledTools, setDisabledTools] = useState<string[]>([]);
	const [syncedTools, setSyncedTools] = useState<
		{
			tool_id: string;
			tool_key: string;
			shortName: string;
			cost_price?: number;
			api_price: number;
			status: string;
			enabled?: boolean;
		}[]
	>([]);
	const [syncingTools, setSyncingTools] = useState(false);
	const [partnerInfo, setPartnerInfo] = useState<{
		username?: string;
		balance?: number;
		discount_percent?: number;
		status?: string;
	} | null>(null);
	const [checkingPartner, setCheckingPartner] = useState(false);
	const [saving, setSaving] = useState(false);
	const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
	const [error, setError] = useState('');
	const [successMsg, setSuccessMsg] = useState('');
	const toast = useToast();

	useEffect(() => {
		setSiteName(config.site_name);
		setSiteSuffix(config.site_suffix);
		setHotline(config.hotline);
		setEmail(config.email);
		setNoticeTitle(config.notice_title ?? 'THÔNG BÁO QUAN TRỌNG');
		setNoticeContent(config.notice_content ?? '');
		setBanners(config.banners);
	}, [config]);

	useEffect(() => {
		apiRequest<{
			bank_name: string;
			bank_account: string;
			account_name: string;
			masked_token: string;
		}>('/sepay/cau-hinh')
			.then((res) => {
				if (res.data) {
					setSepayBankName(res.data.bank_name || 'MBBank');
					setSepayBankAccount(res.data.bank_account || '0342211914');
					setSepayAccountName(res.data.account_name || 'SHOPACC MBBANK');
					setSepayMaskedToken(res.data.masked_token || '');
				}
			})
			.catch(() => {});
		apiRequest<{
			api_url: string;
			masked_token: string;
			client_domain: string;
			markup_percent: number;
			disabled_tools?: string[];
		}>('/tools/cau-hinh')
			.then((res) => {
				if (res.data) {
					setToolApiUrl(res.data.api_url || 'https://shopminhthien.com/api/v1');
					setToolMaskedToken(res.data.masked_token || '');
					setToolClientDomain(res.data.client_domain || '');
					setToolMarkupPercent(Number(res.data.markup_percent || 0));
					setDisabledTools(Array.isArray(res.data.disabled_tools) ? res.data.disabled_tools : []);
				}
			})
			.catch(() => {});
	}, []);

	const handleSyncTools = async () => {
		setSyncingTools(true);
		try {
			const res = await apiRequest<
				{
					tool_id: string;
					tool_key: string;
					shortName: string;
					cost_price?: number;
					api_price: number;
					status: string;
					enabled?: boolean;
				}[]
			>('/tools/sync', { method: 'POST' });
			if (Array.isArray(res.data)) {
				setSyncedTools(res.data);
				toast.success(res.message || `Đã đồng bộ ${res.data.length} công cụ`);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Đồng bộ danh sách Tool thất bại');
		} finally {
			setSyncingTools(false);
		}
	};

	const toggleToolEnabled = (toolKey: string) => {
		setDisabledTools((prev) =>
			prev.includes(toolKey) ? prev.filter((k) => k !== toolKey) : [...prev, toolKey],
		);
	};

	const handleTestPartnerApi = async () => {
		setCheckingPartner(true);
		try {
			const res = await apiRequest<{
				username?: string;
				balance?: number;
				discount_percent?: number;
				status?: string;
			}>('/tools/partner-info');
			if (res.data) {
				setPartnerInfo(res.data);
				toast.success(
					`Kết nối thành công! Tài khoản: ${res.data.username || 'Đối tác'} • Số dư: ${Number(res.data.balance ?? 0).toLocaleString('vi-VN')}đ`,
				);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Kiểm tra kết nối API Tool thất bại');
		} finally {
			setCheckingPartner(false);
		}
	};

	const handleBannerChange = (idx: number, field: keyof BannerSlide, value: string) => {
		setBanners((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
	};

	const handleUploadBannerFile = async (idx: number, file: File | undefined) => {
		if (!file) return;
		setUploadingIdx(idx);
		setError('');
		try {
			const res = await apiUploadFile('/upload-anh', file);
			if (res.data?.url) {
				handleBannerChange(idx, 'image', res.data.url);
				const msg = `Đã tải lên ảnh cho Banner #${idx + 1}. Bấm "Lưu toàn bộ cấu hình" để áp dụng.`;
				setSuccessMsg(msg);
				toast.success(msg);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Tải ảnh lên thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setUploadingIdx(null);
		}
	};

	const addBanner = () => {
		setBanners((prev) => [
			...prev,
			{
				title: 'TIÊU ĐỀ BANNER MỚI',
				subtitle: 'Mô tả ngắn cho chương trình ưu đãi',
				image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
				ctaText: 'Xem ngay',
				ctaLink: '/mua-tai-khoan',
			},
		]);
	};

	const removeBanner = (idx: number) => {
		setBanners((prev) => prev.filter((_, i) => i !== idx));
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		setSaving(true);
		setError('');
		setSuccessMsg('');

		const payload: SiteConfig = {
			site_name: siteName.trim() || 'ShopAcc',
			site_suffix: siteSuffix.trim(),
			hotline: hotline.trim(),
			email: email.trim(),
			notice_title: noticeTitle.trim() || 'THÔNG BÁO QUAN TRỌNG',
			notice_content: noticeContent.trim(),
			banners: banners.filter((b) => b.image.trim() !== ''),
		};

		try {
			const [res, sepayRes, toolRes] = await Promise.all([
				apiRequest<SiteConfig>('/cau-hinh/cap-nhat', {
					method: 'POST',
					body: JSON.stringify(payload),
				}),
				apiRequest<{ masked_token: string }>('/sepay/cau-hinh', {
					method: 'POST',
					body: JSON.stringify({
						bank_name: sepayBankName.trim() || 'MBBank',
						bank_account: sepayBankAccount.trim() || '0342211914',
						account_name: sepayAccountName.trim() || 'SHOPACC MBBANK',
						...(sepayApiToken.trim() ? { api_token: sepayApiToken.trim() } : {}),
					}),
				}),
				apiRequest<{ masked_token: string }>('/tools/cau-hinh', {
					method: 'POST',
					body: JSON.stringify({
						api_url: toolApiUrl.trim() || 'https://shopminhthien.com/api/v1',
						client_domain: toolClientDomain.trim(),
						markup_percent: toolMarkupPercent,
						disabled_tools: disabledTools,
						...(toolApiToken.trim() ? { api_token: toolApiToken.trim() } : {}),
					}),
				}),
			]);
			if (res.data) {
				setConfigLocal(res.data);
			}
			if (sepayRes.data?.masked_token !== undefined) {
				setSepayMaskedToken(sepayRes.data.masked_token);
				setSepayApiToken('');
			}
			if (toolRes.data?.masked_token !== undefined) {
				setToolMaskedToken(toolRes.data.masked_token);
				setToolApiToken('');
			}
			const msg = 'Đã lưu cấu hình website, Banner và cổng SePay thành công!';
			setSuccessMsg(msg);
			toast.success(msg, 'Lưu cấu hình thành công');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Lưu cấu hình thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSaving(false);
		}
	};

	return (
		<AdminLayout title="Cấu hình Website & Banner">
			<form onSubmit={handleSave} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
				{successMsg && (
					<div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '12px 16px', borderRadius: '12px', fontWeight: 600 }}>
						{successMsg}
					</div>
				)}
				{error && (
					<div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '12px', fontWeight: 600 }}>
						{error}
					</div>
				)}

				{/* Card 1: Cấu hình tên TopCore & Thông tin liên hệ */}
				<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
					<h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)', marginBottom: '6px' }}>
						Tên thương hiệu (TopCore & Footer)
					</h2>
					<p style={{ fontSize: '0.86rem', color: 'var(--text-light)', marginBottom: '18px' }}>
						Thay đổi tên hiển thị trên thanh TopCore phía người dùng. Xem trước:{' '}
						<strong style={{ fontSize: '1.05rem', color: 'var(--text)' }}>
							{siteName}
							<span style={{ color: 'var(--primary)' }}>{siteSuffix}</span>
						</strong>
					</p>

					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Tên chính trang web (TopCore)
							</label>
							<input
								type="text"
								required
								value={siteName}
								onChange={(e) => setSiteName(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Phần hậu tố màu cam (VD: .VN, .COM)
							</label>
							<input
								type="text"
								value={siteSuffix}
								onChange={(e) => setSiteSuffix(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Hotline / Zalo hỗ trợ
							</label>
							<input
								type="text"
								value={hotline}
								onChange={(e) => setHotline(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Email liên hệ
							</label>
							<input
								type="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
					</div>
				</div>

				{/* Card 2: Cấu hình Thông báo quan trọng dưới Banner */}
				<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
					<h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)', marginBottom: '6px' }}>
						Thông báo quan trọng dưới Banner trang chủ
					</h2>
					<p style={{ fontSize: '0.86rem', color: 'var(--text-light)', marginBottom: '16px' }}>
						Mỗi dòng là một mục thông báo. Các dòng bắt đầu bằng số (1., 2., 3....) sẽ tự động thụt lề gọn gàng.
					</p>
					<div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Tiêu đề thông báo
							</label>
							<input
								type="text"
								value={noticeTitle}
								onChange={(e) => setNoticeTitle(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
								Nội dung thông báo (mỗi dòng 1 ý)
							</label>
							<textarea
								rows={6}
								value={noticeContent}
								onChange={(e) => setNoticeContent(e.target.value)}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box', fontFamily: 'inherit', lineHeight: 1.55 }}
							/>
						</div>
					</div>
				</div>

				{/* Card 3: Cấu hình Hình ảnh Banner Trang Chủ */}
				<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
						<div>
							<h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)', marginBottom: '4px' }}>
								Danh sách Hình ảnh Banner Trang Chủ
							</h2>
							<p style={{ fontSize: '0.86rem', color: 'var(--text-light)', margin: 0 }}>
								Thêm, sửa đường dẫn ảnh banner, tiêu đề và nút điều hướng cho slider trang chủ.
							</p>
						</div>
						<button
							type="button"
							onClick={addBanner}
							style={{
								padding: '9px 16px',
								borderRadius: '10px',
								border: '1.5px solid var(--primary)',
								background: '#fffaf5',
								color: 'var(--primary-dark)',
								fontWeight: 700,
								cursor: 'pointer',
							}}
						>
							+ Thêm Banner
						</button>
					</div>

					<div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
						{banners.map((banner, idx) => (
							<div
								key={idx}
								className="admin-grid-banner"
								style={{
									padding: '16px',
									borderRadius: '12px',
									border: '1px solid var(--border)',
									background: '#fffcf9',
								}}
							>
								<div>
									<img
										src={banner.image}
										alt={banner.title}
										style={{
											width: '100%',
											height: '125px',
											objectFit: 'cover',
											borderRadius: '10px',
											border: '1px solid var(--border)',
											marginBottom: '8px',
										}}
									/>
									<button
										type="button"
										onClick={() => removeBanner(idx)}
										style={{
											width: '100%',
											padding: '6px',
											borderRadius: '8px',
											border: '1px solid #fecaca',
											background: '#fef2f2',
											color: '#b91c1c',
											fontWeight: 700,
											fontSize: '0.8rem',
											cursor: 'pointer',
										}}
									>
										Xóa Banner #{idx + 1}
									</button>
								</div>

								<div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
									<div>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap', gap: '6px' }}>
											<label style={{ fontWeight: 700, fontSize: '0.8rem' }}>
												Link hình ảnh Banner (URL) hoặc tải file ảnh lên
											</label>
											<label
												style={{
													padding: '4px 10px',
													borderRadius: '6px',
													border: '1px solid var(--primary)',
													background: '#fff4e6',
													color: 'var(--primary-dark)',
													fontWeight: 700,
													fontSize: '0.78rem',
													cursor: uploadingIdx === idx ? 'not-allowed' : 'pointer',
												}}
											>
												{uploadingIdx === idx ? 'Đang tải lên...' : 'Chọn file ảnh'}
												<input
													type="file"
													accept="image/*"
													disabled={uploadingIdx === idx}
													onChange={(e) => {
														handleUploadBannerFile(idx, e.target.files?.[0]);
														e.target.value = '';
													}}
													style={{ display: 'none' }}
												/>
											</label>
										</div>
										<input
											type="text"
											required
											value={banner.image}
											onChange={(e) => handleBannerChange(idx, 'image', e.target.value)}
											style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
										/>
									</div>

									<div className="admin-grid-2">
										<div>
											<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>
												Tiêu đề Banner
											</label>
											<input
												type="text"
												value={banner.title}
												onChange={(e) => handleBannerChange(idx, 'title', e.target.value)}
												style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
											/>
										</div>
										<div>
											<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>
												Mô tả ngắn
											</label>
											<input
												type="text"
												value={banner.subtitle}
												onChange={(e) => handleBannerChange(idx, 'subtitle', e.target.value)}
												style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
											/>
										</div>
									</div>

									<div className="admin-grid-2">
										<div>
											<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>
												Chữ nút bấm (CTA)
											</label>
											<input
												type="text"
												value={banner.ctaText}
												onChange={(e) => handleBannerChange(idx, 'ctaText', e.target.value)}
												style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
											/>
										</div>
										<div>
											<label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', marginBottom: '4px' }}>
												Đường dẫn khi bấm nút
											</label>
											<input
												type="text"
												value={banner.ctaLink}
												onChange={(e) => handleBannerChange(idx, 'ctaLink', e.target.value)}
												style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
											/>
										</div>
									</div>
								</div>
							</div>
						))}
					</div>
				</div>

				{/* 4. Cấu hình cổng thanh toán tự động SePay */}
				<div
					style={{
						background: '#ffffff',
						borderRadius: '16px',
						border: '1px solid var(--border)',
						padding: '22px 24px',
						boxShadow: '0 6px 20px rgba(0,0,0,0.03)',
					}}
				>
					<h2 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 6px' }}>
						Cấu hình Cổng nạp tự động SePay (MB Bank)
					</h2>
					<p style={{ fontSize: '0.84rem', color: 'var(--text-light)', margin: '0 0 16px' }}>
						Lưu trực tiếp vào Database để tự động kiểm tra giao dịch trên Vercel mà không cần chỉnh lại biến môi trường.
					</p>

					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								Mã ngân hàng (SePay QR)
							</label>
							<input
								type="text"
								value={sepayBankName}
								onChange={(e) => setSepayBankName(e.target.value)}
								placeholder="MBBank"
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								Số tài khoản nhận tiền
							</label>
							<input
								type="text"
								value={sepayBankAccount}
								onChange={(e) => setSepayBankAccount(e.target.value)}
								placeholder="0342211914"
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								Tên chủ tài khoản
							</label>
							<input
								type="text"
								value={sepayAccountName}
								onChange={(e) => setSepayAccountName(e.target.value)}
								placeholder="SHOPACC MBBANK"
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								SePay API Token {sepayMaskedToken ? `(Đã lưu: ${sepayMaskedToken})` : '(Chưa cấu hình)'}
							</label>
							<input
								type="password"
								name="sepay_api_token_secret"
								autoComplete="new-password"
								data-lpignore="true"
								value={sepayApiToken}
								onChange={(e) => setSepayApiToken(e.target.value)}
								placeholder={sepayMaskedToken ? 'Để trống nếu giữ nguyên token cũ' : 'Nhập SEPAY_API_TOKEN...'}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
					</div>
				</div>

				{/* 5. Cấu hình API Tool Liên Quân (ShopMinhThien) */}
				<div
					style={{
						background: '#ffffff',
						borderRadius: '16px',
						border: '1px solid var(--border)',
						padding: '22px 24px',
						boxShadow: '0 6px 20px rgba(0,0,0,0.03)',
					}}
				>
					<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
						<div>
							<h2 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>
								Cấu hình API Tool Liên Quân (ShopMinhThien)
							</h2>
							<p style={{ fontSize: '0.84rem', color: 'var(--text-light)', margin: 0 }}>
								Kết nối máy chủ Tool đối tác và cấu hình tỷ lệ cộng giá bán (%) nếu cần.
							</p>
						</div>
						<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
							<button
								type="button"
								disabled={checkingPartner}
								onClick={handleTestPartnerApi}
								style={{
									padding: '8px 14px',
									borderRadius: '8px',
									border: '1.5px solid var(--primary)',
									background: '#f8faff',
									color: 'var(--primary-dark)',
									fontWeight: 700,
									fontSize: '0.84rem',
									cursor: checkingPartner ? 'not-allowed' : 'pointer',
								}}
							>
								{checkingPartner ? 'Đang kiểm tra...' : 'Test kết nối GET /info'}
							</button>
							<button
								type="button"
								disabled={syncingTools}
								onClick={handleSyncTools}
								style={{
									padding: '8px 14px',
									borderRadius: '8px',
									border: 'none',
									background: 'var(--gradient-primary)',
									color: '#fff',
									fontWeight: 700,
									fontSize: '0.84rem',
									cursor: syncingTools ? 'not-allowed' : 'pointer',
								}}
							>
								{syncingTools ? 'Đang đồng bộ...' : 'Đồng bộ Tool (GET /tools)'}
							</button>
						</div>
					</div>

					{partnerInfo && (
						<div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontSize: '0.85rem', fontWeight: 600 }}>
							Tài khoản API: <strong>{partnerInfo.username || '—'}</strong> • Số dư khả dụng:{' '}
							<strong>{Number(partnerInfo.balance ?? 0).toLocaleString('vi-VN')}đ</strong> • Chiết khấu VIP:{' '}
							<strong>{Number(partnerInfo.discount_percent ?? 0)}%</strong> • Trạng thái:{' '}
							<strong>{partnerInfo.status || 'active'}</strong>
						</div>
					)}

					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								API Base URL
							</label>
							<input
								type="text"
								value={toolApiUrl}
								onChange={(e) => setToolApiUrl(e.target.value)}
								placeholder="https://shopminhthien.com/api/v1"
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								API Token {toolMaskedToken ? `(Đã lưu: ${toolMaskedToken})` : ''}
							</label>
							<input
								type="password"
								name="tool_api_token_secret"
								autoComplete="new-password"
								data-lpignore="true"
								value={toolApiToken}
								onChange={(e) => setToolApiToken(e.target.value)}
								placeholder={toolMaskedToken ? 'Để trống nếu giữ nguyên token cũ' : 'Nhập x-api-token...'}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								X-Client-Domain (Tùy chọn)
							</label>
							<input
								type="text"
								value={toolClientDomain}
								onChange={(e) => setToolClientDomain(e.target.value)}
								placeholder="shopacchuuhieu.up.railway.app"
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
						<div>
							<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
								Cộng thêm giá bán (%)
							</label>
							<input
								type="number"
								min={0}
								value={toolMarkupPercent}
								onChange={(e) => setToolMarkupPercent(Number(e.target.value))}
								style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
							/>
						</div>
					</div>

					{syncedTools.length > 0 && (
						<div style={{ marginTop: '16px', overflowX: 'auto' }}>
							<table className="data-table">
								<thead>
									<tr>
										<th>ID</th>
										<th>tool_key</th>
										<th>Tên Tool</th>
										<th>Giá vốn</th>
										<th>Giá bán</th>
										<th>Hiển thị</th>
									</tr>
								</thead>
								<tbody>
									{syncedTools.map((t) => {
										const isDisabled = disabledTools.includes(t.tool_key);
										return (
											<tr key={t.tool_key}>
												<td><strong>#{t.tool_id}</strong></td>
												<td style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{t.tool_key}</td>
												<td style={{ fontWeight: 600 }}>{t.shortName}</td>
												<td>{Number(t.cost_price ?? t.api_price).toLocaleString('vi-VN')}đ</td>
												<td style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>
													{Number(t.api_price).toLocaleString('vi-VN')}đ
												</td>
												<td>
													<button
														type="button"
														onClick={() => toggleToolEnabled(t.tool_key)}
														style={{
															padding: '5px 12px',
															borderRadius: '999px',
															border: isDisabled ? '1px solid #d1d5db' : '1px solid #10b981',
															background: isDisabled ? '#f3f4f6' : '#d1fae5',
															color: isDisabled ? '#6b7280' : '#065f46',
															fontWeight: 700,
															fontSize: '0.78rem',
															cursor: 'pointer',
														}}
													>
														{isDisabled ? 'Đang tắt' : 'Đang bật'}
													</button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</div>

				<div style={{ display: 'flex', justifyContent: 'flex-end' }}>
					<button
						type="submit"
						disabled={saving}
						style={{
							padding: '12px 28px',
							borderRadius: '10px',
							border: 'none',
							background: 'var(--gradient-primary)',
							color: '#fff',
							fontWeight: 800,
							fontSize: '0.96rem',
							cursor: saving ? 'not-allowed' : 'pointer',
							boxShadow: '0 4px 14px var(--shadow-lg)',
						}}
					>
						{saving ? 'Đang lưu cấu hình...' : 'Lưu toàn bộ cấu hình'}
					</button>
				</div>
			</form>
		</AdminLayout>
	);
}
