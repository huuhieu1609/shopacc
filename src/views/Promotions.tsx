'use client';

import React from 'react';
import { UserLayout } from '../components/core/UserLayout';

export default function Promotions(): JSX.Element {
	return (
		<UserLayout>
			<div className="page-container">
				<div className="page-card">
					<h1 className="page-title">🎁 Khuyến mãi & Mã giảm giá</h1>
					<p className="page-subtitle">Sử dụng mã giảm giá khi thanh toán đơn hàng để nhận ưu đãi tốt nhất.</p>
					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
						<div style={{ padding: '18px', borderRadius: '14px', border: '1.5px dashed var(--primary)', background: '#fff8f1' }}>
							<div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>TANTHU10</div>
							<div>Giảm 10% tối đa 100.000đ cho đơn từ 200.000đ</div>
						</div>
						<div style={{ padding: '18px', borderRadius: '14px', border: '1.5px dashed var(--primary)', background: '#fff8f1' }}>
							<div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>GIAM50K</div>
							<div>Giảm thẳng 50.000đ cho đơn từ 300.000đ</div>
						</div>
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
