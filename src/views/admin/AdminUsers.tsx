'use client';

import React from 'react';
import { AdminCrudPage } from '../../components/admin/AdminCrudPage';
import { formatCurrencyVND } from '../../context/AuthContext';

export default function AdminUsers(): JSX.Element {
	return (
		<AdminCrudPage
			title="Quản lý Người dùng"
			resource="nguoi-dung"
			primaryKey="id_nguoi_dung"
			statusToggle={{ key: 'trang_thai', activeValue: 'hoat_dong', inactiveValue: 'bi_khoa' }}
			columns={[
				{ key: 'id_nguoi_dung', label: 'ID' },
				{ key: 'ten_dang_nhap', label: 'Tên đăng nhập' },
				{ key: 'email', label: 'Email' },
				{ key: 'so_dien_thoai', label: 'Số điện thoại' },
				{
					key: 'so_du',
					label: 'Số dư',
					render: (row) => {
						const vi = row.vi_tien as { so_du?: number | string } | undefined;
						const amount = Number(vi?.so_du ?? 0);
						return (
							<strong style={{ color: amount > 0 ? '#059669' : '#64748b' }}>
								{formatCurrencyVND(amount)}
							</strong>
						);
					},
				},
				{ key: 'trang_thai', label: 'Trạng thái' },
			]}
			fields={[
				{ key: 'ten_dang_nhap', label: 'Tên đăng nhập', required: true },
				{ key: 'email', label: 'Email', required: true },
				{ key: 'mat_khau', label: 'Mật khẩu (bỏ trống nếu không đổi)', type: 'password', required: true },
				{ key: 'so_dien_thoai', label: 'Số điện thoại' },
				{
					key: 'so_du',
					label: 'Số dư ví (VNĐ)',
					type: 'number',
					defaultValue: 0,
					getValue: (row) => {
						const vi = row.vi_tien as { so_du?: number | string } | undefined;
						return Number(vi?.so_du ?? 0);
					},
				},
				{
					key: 'trang_thai',
					label: 'Trạng thái',
					type: 'select',
					defaultValue: 'hoat_dong',
					options: [
						{ value: 'hoat_dong', label: 'Hoạt động' },
						{ value: 'bi_khoa', label: 'Tạm tắt' },
					],
				},
			]}
		/>
	);
}
