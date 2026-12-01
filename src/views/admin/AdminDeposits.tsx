'use client';

import React from 'react';
import { AdminCrudPage } from '../../components/admin/AdminCrudPage';
import { formatCurrencyVND } from '../../context/AuthContext';

export default function AdminDeposits(): JSX.Element {
	return (
		<AdminCrudPage
			title="Quản lý Nạp tiền"
			resource="nap-tien"
			primaryKey="id_nap_tien"
			columns={[
				{ key: 'id_nap_tien', label: 'ID' },
				{ key: 'ma_giao_dich', label: 'Mã giao dịch' },
				{ key: 'id_nguoi_dung', label: 'ID Khách' },
				{
					key: 'so_tien',
					label: 'Số tiền',
					render: (r) => formatCurrencyVND(Number(r.so_tien ?? 0)),
				},
				{ key: 'trang_thai', label: 'Trạng thái' },
			]}
			fields={[
				{ key: 'id_nguoi_dung', label: 'ID Người dùng', type: 'number', required: true, defaultValue: 3 },
				{ key: 'id_phuong_thuc_thanh_toan', label: 'ID Phương thức', type: 'number', required: true, defaultValue: 2 },
				{ key: 'ma_giao_dich', label: 'Mã giao dịch (để trống tự tạo)' },
				{ key: 'so_tien', label: 'Số tiền', type: 'number', required: true, defaultValue: 100000 },
				{ key: 'noi_dung_chuyen_khoan', label: 'Nội dung chuyển khoản', type: 'textarea' },
				{
					key: 'trang_thai',
					label: 'Trạng thái',
					type: 'select',
					defaultValue: 'cho_xu_ly',
					options: [
						{ value: 'cho_xu_ly', label: 'Chờ xử lý' },
						{ value: 'thanh_cong', label: 'Thành công' },
						{ value: 'that_bai', label: 'Thất bại' },
						{ value: 'huy', label: 'Hủy' },
					],
				},
			]}
		/>
	);
}
