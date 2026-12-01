'use client';

import React from 'react';
import { AdminCrudPage } from '../../components/admin/AdminCrudPage';

export default function AdminGames(): JSX.Element {
	return (
		<AdminCrudPage
			title="Quản lý Trò chơi"
			resource="tro-choi"
			primaryKey="id_tro_choi"
			statusToggle={{ key: 'trang_thai', activeValue: 'hoat_dong', inactiveValue: 'tam_dung' }}
			columns={[
				{ key: 'id_tro_choi', label: 'ID' },
				{ key: 'ten_tro_choi', label: 'Tên trò chơi' },
				{ key: 'slug', label: 'Slug' },
				{ key: 'trang_thai', label: 'Trạng thái' },
			]}
			fields={[
				{ key: 'ten_tro_choi', label: 'Tên trò chơi', required: true },
				{ key: 'slug', label: 'Slug (để trống tự tạo)' },
				{ key: 'anh_tro_choi', label: 'URL Ảnh' },
				{ key: 'mo_ta', label: 'Mô tả', type: 'textarea' },
				{
					key: 'trang_thai',
					label: 'Trạng thái',
					type: 'select',
					defaultValue: 'hoat_dong',
					options: [
						{ value: 'hoat_dong', label: 'Hoạt động' },
						{ value: 'tam_dung', label: 'Tạm tắt' },
					],
				},
			]}
		/>
	);
}
