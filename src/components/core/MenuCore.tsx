'use client';

import React, { useState } from 'react';
import { NavLink } from '../NavLink';

interface MenuItem {
	to: string;
	label: string;
	end?: boolean;
}

const MENU_ITEMS: MenuItem[] = [
	{ to: '/', label: 'Trang chủ', end: true },
	{ to: '/mua-tai-khoan', label: 'Mua tài khoản' },
	{ to: '/lich-su-don-hang', label: 'Lịch sử mua hàng' },
	{ to: '/nap-tien', label: 'Nạp tiền' },
	{ to: '/lich-su-nap-tien', label: 'Lịch sử nạp tiền' },
];

export function MenuCore(): JSX.Element {
	const [mobileOpen, setMobileOpen] = useState(false);

	return (
		<nav className="menucore" aria-label="Menu chính">
			<div className="menucore-inner">
				<button
					type="button"
					className="menucore-mobile-toggle"
					onClick={() => setMobileOpen((prev) => !prev)}
				>
					<span>Danh mục điều hướng</span>
					<span>{mobileOpen ? '▲' : '▼'}</span>
				</button>

				<div className={`menucore-links ${mobileOpen ? 'open' : ''}`}>
					{MENU_ITEMS.map((item) => (
						<NavLink
							key={item.to}
							href={item.to}
							end={item.end}
							className={({ isActive }) => `menucore-link ${isActive ? 'active' : ''}`}
							onClick={() => setMobileOpen(false)}
						>
							<span>{item.label}</span>
						</NavLink>
					))}
				</div>
			</div>
		</nav>
	);
}
