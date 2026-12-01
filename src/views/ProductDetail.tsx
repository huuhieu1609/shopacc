'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { UserLayout } from '../components/core/UserLayout';
import { apiRequest } from '../services/api';
import { clearHomeCache } from '../services/homeCache';
import { formatCurrencyVND, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FALLBACK_IMG =
	'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=80';

interface ProductDetailData {
	id_san_pham: number;
	ten_san_pham: string;
	mo_ta?: string;
	gia_ban: number;
	gia_goc?: number;
	so_luong_ton: number;
	trang_thai: string;
	tro_choi?: { id_tro_choi: number; ten_tro_choi: string };
	danh_muc?: { id_danh_muc: number; ten_danh_muc: string };
	anh_san_pham?: { id_anh_san_pham: number; duong_dan_anh: string; mo_ta_anh?: string }[];
	thuoc_tinh?: {
		id_thuoc_tinh_san_pham: number;
		ten_thuoc_tinh: string;
		gia_tri?: { id_gia_tri_thuoc_tinh: number; gia_tri: string }[];
	}[];
	nhan?: { id_nhan_san_pham: number; ten_nhan: string; mau_sac?: string }[];
	bao_hanh?: {
		id_bao_hanh: number;
		so_ngay_bao_hanh: number;
		dieu_kien_bao_hanh?: string;
	}[];
	tai_khoan_trong_kho?: { id_tai_khoan_game: number }[];
}

export default function ProductDetail(): JSX.Element {
	const { id } = useParams() as { id: string };
	const { user, isAuthenticated, updateBalance } = useAuth();
	const toast = useToast();
	const router = useRouter();

	const [product, setProduct] = useState<ProductDetailData | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [activeImage, setActiveImage] = useState(FALLBACK_IMG);
	const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
	const [activeTab, setActiveTab] = useState<'info' | 'warranty'>('info');
	const [quantity, setQuantity] = useState(1);
	const [buying, setBuying] = useState(false);

	useEffect(() => {
		if (!id) return;
		let mounted = true;
		setLoading(true);
		setError('');

		apiRequest<ProductDetailData>('/san-pham/chi-tiet', {
			method: 'POST',
			body: JSON.stringify({ id_san_pham: Number(id) }),
		})
			.then((res) => {
				if (!mounted) return;
				if (res.data) {
					setProduct(res.data);
					const rawImg = res.data.anh_san_pham?.[0]?.duong_dan_anh;
					setActiveImage(rawImg && !rawImg.includes('cdn.shopacc.vn') ? rawImg : FALLBACK_IMG);
				} else {
					setError('Không tìm thấy sản phẩm này');
				}
			})
			.catch((err) => {
				if (mounted) {
					setError(err instanceof Error ? err.message : 'Không thể tải chi tiết sản phẩm');
				}
			})
			.finally(() => {
				if (mounted) setLoading(false);
			});

		return () => {
			mounted = false;
		};
	}, [id]);

	const handleBuyNow = async () => {
		if (!product) return;
		if (!isAuthenticated || !user) {
			toast.warning('Vui lòng đăng nhập để mua tài khoản');
			router.push('/login');
			return;
		}

		setBuying(true);
		setError('');

		try {
			const res = await apiRequest<{
				id_don_hang: number;
				ma_don_hang: string;
				so_du_moi: number;
			}>('/don-hang/mua-ngay', {
				method: 'POST',
				body: JSON.stringify({
					id_san_pham: product.id_san_pham,
					so_luong: quantity,
				}),
			});

			if (res.data) {
				clearHomeCache();
				updateBalance(res.data.so_du_moi);
				toast.success(`Mua tài khoản thành công! Mã đơn: ${res.data.ma_don_hang}`, 'Thanh toán thành công');
				router.push(`/don-hang/${res.data.id_don_hang}?new=1`);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Thanh toán thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setBuying(false);
		}
	};

	const copyProductCode = () => {
		if (!product) return;
		navigator.clipboard?.writeText(String(product.id_san_pham)).then(() => {
			toast.info(`Đã sao chép mã tài khoản #${product.id_san_pham}`);
		});
	};

	const allImages: string[] = [];
	if (product) {
		(product.anh_san_pham ?? []).forEach((a) => {
			const url = a.duong_dan_anh && !a.duong_dan_anh.includes('cdn.shopacc.vn') ? a.duong_dan_anh : FALLBACK_IMG;
			if (!allImages.includes(url)) allImages.push(url);
		});
	}
	if (allImages.length === 0) allImages.push(FALLBACK_IMG);

	const stockCount =
		product?.tai_khoan_trong_kho && product.tai_khoan_trong_kho.length > 0
			? product.tai_khoan_trong_kho.length
			: (product?.so_luong_ton ?? 0);

	const specBadges: string[] = [];
	if (product?.thuoc_tinh && product.thuoc_tinh.length > 0) {
		product.thuoc_tinh.forEach((attr) => {
			const val = attr.gia_tri?.map((g) => g.gia_tri).join(', ') || '';
			specBadges.push(val ? `${attr.ten_thuoc_tinh}: ${val}` : attr.ten_thuoc_tinh);
		});
	} else {
		specBadges.push('ACC TRẮNG THÔNG TIN', 'GIAO TỰ ĐỘNG 24/7');
	}

	return (
		<UserLayout>
			<div style={{ maxWidth: '1220px', margin: '26px auto 0', padding: '0 24px' }}>
				{loading ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px' }}>
						Đang tải chi tiết sản phẩm...
					</div>
				) : !product ? (
					<div className="page-card" style={{ textAlign: 'center', padding: '48px' }}>
						<h2 style={{ marginBottom: '12px' }}>{error || 'Không tìm thấy sản phẩm'}</h2>
						<Link href="/" className="tinix-btn-view-all">
							QUAY LẠI TRANG CHỦ
						</Link>
					</div>
				) : (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
						{/* Card 1: Ảnh trái + Thông tin trung tâm + Thanh toán (Kiểu Tinixreg) */}
						<div
							className="page-card"
							style={{
								padding: '26px',
								borderRadius: '14px',
								border: '1px solid #e2e8f0',
								boxShadow: '0 6px 24px rgba(15, 23, 42, 0.05)',
							}}
						>
							<div
								style={{
									display: 'grid',
									gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1fr)',
									gap: '32px',
									alignItems: 'center',
								}}
								className="home-banner-grid"
							>
								{/* Cột trái: Ảnh sản phẩm (bấm phóng to) */}
								<div>
									<div
										onClick={() => setLightboxUrl(activeImage)}
										style={{
											borderRadius: '12px',
											overflow: 'hidden',
											border: '1px solid #e2e8f0',
											cursor: 'zoom-in',
											background: '#0f172a',
										}}
									>
										<img
											src={activeImage}
											alt={product.ten_san_pham}
											style={{ width: '100%', height: '310px', objectFit: 'cover', display: 'block' }}
										/>
									</div>

									{allImages.length > 1 && (
										<div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '12px' }}>
											{allImages.map((imgUrl, idx) => (
												<button
													key={idx}
													type="button"
													onClick={() => setActiveImage(imgUrl)}
													style={{
														padding: 0,
														border: activeImage === imgUrl ? '2px solid var(--primary)' : '1px solid #cbd5e1',
														borderRadius: '8px',
														overflow: 'hidden',
														cursor: 'pointer',
														width: '80px',
														height: '54px',
													}}
												>
													<img src={imgUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
												</button>
											))}
										</div>
									)}
								</div>

								{/* Cột phải: Căn giữa như mẫu Tinixreg */}
								<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
									<h1
										onClick={copyProductCode}
										title="Bấm để sao chép mã tài khoản"
										style={{
											fontSize: '1.75rem',
											fontWeight: 900,
											color: '#111827',
											margin: '0 0 8px 0',
											cursor: 'pointer',
										}}
									>
										Chi Tiết Tài khoản <span style={{ color: '#e11d48' }}>#{product.id_san_pham}</span>
									</h1>

									<div
										style={{
											width: '190px',
											height: '3px',
											background: '#111827',
											borderRadius: '999px',
											marginBottom: '12px',
										}}
									/>

									{product.danh_muc && (
										<Link
											href={`/danh-muc/${product.danh_muc.id_danh_muc}`}
											style={{
												fontSize: '0.96rem',
												fontWeight: 800,
												color: '#1e293b',
												textTransform: 'uppercase',
												textDecoration: 'none',
												marginBottom: '6px',
											}}
										>
											{product.danh_muc.ten_danh_muc}
										</Link>
									)}

									<div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#475569', marginBottom: '10px' }}>
										{product.ten_san_pham}
									</div>

									{/* Giá bán nổi bật */}
									<div style={{ marginBottom: '6px' }}>
										<span style={{ fontSize: '1.55rem', fontWeight: 900, color: '#111827' }}>
											Giá: {formatCurrencyVND(Number(product.gia_ban))}
										</span>
										{Number(product.gia_goc ?? 0) > Number(product.gia_ban) && (
											<span
												style={{
													marginLeft: '10px',
													fontSize: '0.98rem',
													color: '#94a3b8',
													textDecoration: 'line-through',
												}}
											>
												{formatCurrencyVND(Number(product.gia_goc))}
											</span>
										)}
									</div>

									<div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#16a34a', marginBottom: '16px' }}>
										Hiện có: {stockCount} tài khoản sẵn sàng giao tự động
									</div>

									{/* Lưới 2 cột các nút thuộc tính nền tối kèm icon ngôi sao */}
									<div
										style={{
											display: 'grid',
											gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
											gap: '10px',
											width: '100%',
											maxWidth: '460px',
											marginBottom: '18px',
										}}
									>
										{specBadges.slice(0, 6).map((label, idx) => (
											<div
												key={idx}
												style={{
													display: 'inline-flex',
													alignItems: 'center',
													justifyContent: 'center',
													gap: '6px',
													padding: '9px 12px',
													borderRadius: '8px',
													background: '#111827',
													color: '#ffffff',
													fontSize: '0.8rem',
													fontWeight: 800,
													textTransform: 'uppercase',
												}}
											>
												<svg
													width="13"
													height="13"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2.2"
													aria-hidden="true"
												>
													<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
												</svg>
												<span>{label}</span>
											</div>
										))}
									</div>

									{error && (
										<div
											style={{
												width: '100%',
												maxWidth: '460px',
												background: '#fef2f2',
												border: '1px solid #fecaca',
												color: '#b91c1c',
												padding: '10px 14px',
												borderRadius: '10px',
												marginBottom: '14px',
												fontWeight: 600,
												fontSize: '0.86rem',
											}}
										>
											{error}
										</div>
									)}

									{/* Chọn số lượng (nếu tồn > 1) + Nút Thanh Toán căn giữa */}
									<div
										style={{
											display: 'flex',
											alignItems: 'center',
											justifyContent: 'center',
											gap: '12px',
											flexWrap: 'wrap',
											marginTop: '4px',
										}}
									>
										{stockCount > 1 && (
											<div
												style={{
													display: 'inline-flex',
													alignItems: 'center',
													border: '1.5px solid #cbd5e1',
													borderRadius: '10px',
													overflow: 'hidden',
													background: '#ffffff',
												}}
											>
												<button
													type="button"
													onClick={() => setQuantity((q) => Math.max(1, q - 1))}
													style={{ padding: '10px 14px', border: 'none', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
												>
													-
												</button>
												<span style={{ padding: '0 16px', fontWeight: 800 }}>{quantity}</span>
												<button
													type="button"
													onClick={() => setQuantity((q) => Math.min(Math.max(1, stockCount), q + 1))}
													style={{ padding: '10px 14px', border: 'none', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
												>
													+
												</button>
											</div>
										)}

										<button
											type="button"
											disabled={buying || stockCount === 0}
											onClick={handleBuyNow}
											style={{
												display: 'inline-flex',
												alignItems: 'center',
												justifyContent: 'center',
												gap: '8px',
												minWidth: '185px',
												padding: '12px 28px',
												borderRadius: '10px',
												border: 'none',
												background: 'linear-gradient(135deg, #18181b 0%, #27272a 55%, #ff6b35 160%)',
												color: '#ffffff',
												fontWeight: 800,
												fontSize: '0.98rem',
												cursor: buying || stockCount === 0 ? 'not-allowed' : 'pointer',
												opacity: buying || stockCount === 0 ? 0.65 : 1,
												boxShadow: '0 6px 18px rgba(17, 24, 39, 0.28)',
											}}
										>
											<svg
												width="17"
												height="17"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												strokeWidth="2.2"
												strokeLinecap="round"
												strokeLinejoin="round"
												aria-hidden="true"
											>
												<rect x="2" y="5" width="20" height="14" rx="2" />
												<line x1="2" y1="10" x2="22" y2="10" />
											</svg>
											<span>
												{stockCount === 0
													? 'Tạm hết hàng'
													: buying
														? 'Đang thanh toán...'
														: quantity > 1
															? `Thanh Toán (${formatCurrencyVND(Number(product.gia_ban) * quantity)})`
															: 'Thanh Toán'}
											</span>
										</button>
									</div>
								</div>
							</div>
						</div>

						{/* Card 2: Chi Tiết Sản Phẩm - Tab Thông Tin / Bảo Hành + Hộp viền đỏ + Gallery ảnh */}
						<div
							className="page-card"
							style={{
								padding: '24px 26px',
								borderRadius: '14px',
								border: '1px solid #e2e8f0',
								boxShadow: '0 6px 24px rgba(15, 23, 42, 0.05)',
							}}
						>
							<h2
								style={{
									fontSize: '1.15rem',
									fontWeight: 900,
									color: '#111827',
									textTransform: 'uppercase',
									margin: '0 0 18px 0',
									paddingBottom: '14px',
									borderBottom: '1px solid #f1f5f9',
								}}
							>
								Chi Tiết Sản Phẩm - {product.danh_muc?.ten_danh_muc || product.ten_san_pham} :
							</h2>

							{/* Thanh Tab căn giữa giống mẫu */}
							<div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '18px' }}>
								<button
									type="button"
									onClick={() => setActiveTab('info')}
									style={{
										padding: '9px 22px',
										borderRadius: '8px',
										border: activeTab === 'info' ? 'none' : '1px solid #cbd5e1',
										background: activeTab === 'info' ? '#2563eb' : '#ffffff',
										color: activeTab === 'info' ? '#ffffff' : '#334155',
										fontWeight: 800,
										fontSize: '0.88rem',
										cursor: 'pointer',
									}}
								>
									Thông Tin
								</button>
								<button
									type="button"
									onClick={() => setActiveTab('warranty')}
									style={{
										padding: '9px 22px',
										borderRadius: '8px',
										border: activeTab === 'warranty' ? 'none' : '1px solid #cbd5e1',
										background: activeTab === 'warranty' ? '#2563eb' : '#ffffff',
										color: activeTab === 'warranty' ? '#ffffff' : '#334155',
										fontWeight: 800,
										fontSize: '0.88rem',
										cursor: 'pointer',
									}}
								>
									Chính Sách Bảo Hành
								</button>
							</div>

							{/* Hộp nội dung viền đỏ mảnh */}
							<div
								style={{
									border: '1.5px solid #f87171',
									borderRadius: '8px',
									padding: '14px 18px',
									background: '#ffffff',
									fontSize: '0.92rem',
									lineHeight: 1.7,
									color: '#1e293b',
								}}
							>
								{activeTab === 'info' ? (
									<div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
										<div style={{ fontWeight: 800 }}>{product.ten_san_pham}</div>
										{specBadges.map((line, i) => (
											<div key={i} style={{ fontWeight: 700, color: '#334155' }}>
												• {line}
											</div>
										))}
										{product.mo_ta && (
											<div style={{ marginTop: '6px', color: '#475569' }}>{product.mo_ta}</div>
										)}
										<div style={{ marginTop: '6px', fontSize: '0.86rem', color: '#059669', fontWeight: 700 }}>
											Thanh toán thành công sẽ tự động chuyển sang trang Chi tiết tài khoản (tách rõ từng cột Tài khoản, Mật khẩu, Gmail, Mật khẩu Gmail).
										</div>
									</div>
								) : (
									<div>
										{(product.bao_hanh ?? []).length > 0 ? (
											product.bao_hanh!.map((bh) => (
												<div key={bh.id_bao_hanh} style={{ marginBottom: '8px' }}>
													<div style={{ fontWeight: 800, color: '#059669' }}>
														Thời gian bảo hành: {bh.so_ngay_bao_hanh} ngày kể từ thời điểm mua
													</div>
													<div>{bh.dieu_kien_bao_hanh}</div>
												</div>
											))
										) : (
											<ul style={{ margin: 0, paddingLeft: '18px' }}>
												<li>
													Bảo hành <strong>1 đổi 1</strong> hoặc hoàn tiền 100% về ví nếu tài khoản sai mật khẩu khi đăng nhập lần đầu.
												</li>
												<li>
													Vui lòng sao lưu đầy đủ thông tin và đổi mật khẩu game, mật khẩu Gmail ngay sau khi nhận tài khoản.
												</li>
												<li>
													Không áp dụng bảo hành nếu khách hàng tự ý chia sẻ tài khoản hoặc sử dụng phần mềm thứ 3 gây khóa nick.
												</li>
											</ul>
										)}
									</div>
								)}
							</div>
						</div>
					</div>
				)}
			</div>

			{/* Lightbox phóng to ảnh khi bấm vào */}
			{lightboxUrl && (
				<div
					onClick={() => setLightboxUrl(null)}
					style={{
						position: 'fixed',
						inset: 0,
						background: 'rgba(0, 0, 0, 0.85)',
						zIndex: 3000,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						padding: '24px',
						cursor: 'zoom-out',
					}}
				>
					<img
						src={lightboxUrl}
						alt="Xem ảnh lớn"
						style={{ maxWidth: '94vw', maxHeight: '90vh', borderRadius: '10px', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
					/>
				</div>
			)}
		</UserLayout>
	);
}
