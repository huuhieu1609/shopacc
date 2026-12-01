'use client';

import React from 'react';
import Link from 'next/link';
import { useSiteConfig } from '../../context/SiteConfigContext';

export function BotCore(): JSX.Element {
	const { config } = useSiteConfig();
	const currentYear = new Date().getFullYear();

	return (
		<footer className="botcore">
			<div className="botcore-inner">
				<div className="botcore-grid">
					{/* Cột 1: Thương hiệu */}
					<div>
						<div className="botcore-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
							<img
								src="/logo-shophuuhieu.jpg"
								alt={config.site_name}
								style={{
									width: '40px',
									height: '40px',
									borderRadius: '50%',
									objectFit: 'cover',
									border: '2px solid var(--primary)',
									flexShrink: 0,
								}}
							/>
							<span>
								{config.site_name}
								<span>{config.site_suffix}</span>
							</span>
						</div>
						<p className="botcore-desc">
							Hệ thống mua bán tài khoản game tự động, uy tín hàng đầu Việt Nam. Cam kết tài khoản trắng thông tin, bảo hành 1 đổi 1 minh bạch và hỗ trợ 24/7.
						</p>
						<div className="botcore-badges">
							<span className="botcore-badge">✅ Giao dịch tự động</span>
							<span className="botcore-badge">🛡️ Bảo hành 1-1</span>
							<span className="botcore-badge">🔒 Bảo mật thông tin</span>
						</div>
					</div>

					{/* Cột 2: Danh mục Game */}
					<div className="botcore-col">
						<h4>Danh mục Game</h4>
						<div className="botcore-links">
							<Link href="/mua-tai-khoan?game=lien-quan-mobile">Liên Quân Mobile</Link>
							<Link href="/mua-tai-khoan?game=free-fire">Free Fire</Link>
							<Link href="/mua-tai-khoan?game=valorant">Valorant (Riot)</Link>
							<Link href="/mua-tai-khoan?game=genshin-impact">Genshin Impact</Link>
							<Link href="/mua-tai-khoan?game=lien-minh-huyen-thoai">Liên Minh Huyền Thoại</Link>
						</div>
					</div>

					{/* Cột 3: Hỗ trợ khách hàng */}
					<div className="botcore-col">
						<h4>Hỗ trợ & Chính sách</h4>
						<div className="botcore-links">
							<Link href="/nap-tien">Hướng dẫn nạp tiền</Link>
							<Link href="/bao-hanh">Chính sách bảo hành</Link>
							<Link href="/lich-su-don-hang">Tra cứu đơn hàng</Link>
							<Link href="/khuyen-mai">Mã giảm giá & Ưu đãi</Link>
							<Link href="/profile">Quản lý tài khoản</Link>
						</div>
					</div>

					{/* Cột 4: Thanh toán & Liên hệ */}
					<div className="botcore-col">
						<h4>Thanh toán & Liên hệ</h4>
						<div className="botcore-payments">
							<span className="botcore-pay-chip">🏦 VietQR 24/7</span>
							<span className="botcore-pay-chip">💜 MoMo</span>
							<span className="botcore-pay-chip">💳 VNPay</span>
							<span className="botcore-pay-chip">💰 Ví ShopAcc</span>
						</div>
						<div className="botcore-contact">
							<div>Hotline / Zalo: <strong>{config.hotline}</strong></div>
							<div>Email: <strong>{config.email}</strong></div>
							<div>Hỗ trợ: <strong>08:00 - 23:30 (Tất cả các ngày)</strong></div>
						</div>
					</div>
				</div>

				<div className="botcore-bottom">
					<div>© {currentYear} {config.site_name}{config.site_suffix} — Hệ thống bán tài khoản game tự động.</div>
					<div>Vận hành trên nền tảng Next.js Fullstack & PostgreSQL.</div>
				</div>
			</div>
		</footer>
	);
}
