'use client';

import React from 'react';
import { UserLayout } from '../components/core/UserLayout';

export default function Warranty(): JSX.Element {
	return (
		<UserLayout>
			<div className="page-container">
				<div className="page-card">
					<h1 className="page-title">🛡️ Bảo hành & Hỗ trợ</h1>
					<p className="page-subtitle">Cam kết bảo hành 1 đổi 1 hoặc hoàn tiền 100% nếu tài khoản gặp lỗi từ hệ thống.</p>
					<p style={{ color: 'var(--text-light)' }}>
						Liên hệ Hotline/Zalo <strong>0901.234.567</strong> hoặc gửi yêu cầu bảo hành trực tiếp từ chi tiết đơn hàng của bạn.
					</p>
				</div>
			</div>
		</UserLayout>
	);
}
