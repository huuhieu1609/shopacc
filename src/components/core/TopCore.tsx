'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NavLink } from '../NavLink';
import { useAuth, formatCurrencyVND } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';

const MENU_ITEMS = [
	{ to: '/', label: 'Trang chủ', end: true },
	{ to: '/mua-tai-khoan', label: 'Mua tài khoản' },
	{ to: '/tool', label: 'Tool Liên Quân' },
	{ to: '/lich-su-don-hang', label: 'Lịch sử mua hàng' },
	{ to: '/nap-tien', label: 'Nạp tiền' },
	{ to: '/lich-su-nap-tien', label: 'Lịch sử nạp tiền' },
];

export function TopCore(): JSX.Element {
	const { user, isAuthenticated, isAdmin, logout } = useAuth();
	const { config } = useSiteConfig();
	const toast = useToast();
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const router = useRouter();

	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
				setDropdownOpen(false);
			}
		};
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, []);

	const handleLogout = () => {
		setDropdownOpen(false);
		logout();
		toast.info('Bạn đã đăng xuất khỏi hệ thống');
		router.push('/');
	};

	return (
		<header className="topcore">
			<div className="topcore-inner">
				<Link href="/" className="topcore-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
					<img
						src="/logo-shophuuhieu.jpg"
						alt={config.site_name}
						className="topcore-brand-logo"
						style={{
							width: '42px',
							height: '42px',
							borderRadius: '50%',
							objectFit: 'cover',
							border: '2px solid var(--primary)',
							boxShadow: '0 2px 8px rgba(255, 107, 53, 0.25)',
							flexShrink: 0,
						}}
					/>
					<span className="topcore-brand-text">
						{config.site_name}
						<span>{config.site_suffix}</span>
					</span>
				</Link>

				<nav className="topcore-nav" aria-label="Menu chính">
					{MENU_ITEMS.map((item) => (
						<NavLink
							key={item.to}
							href={item.to}
							end={item.end}
							className={({ isActive }) => `topcore-nav-link ${isActive ? 'active' : ''}`}
						>
							{item.label}
						</NavLink>
					))}
					{isAdmin && (
						<NavLink
							href="/admin"
							className="topcore-nav-link"
							style={{
								background: '#eff6ff',
								color: 'var(--primary-dark)',
								border: '1px solid var(--primary)',
								fontWeight: 800,
							}}
						>
							Quản trị Admin
						</NavLink>
					)}
				</nav>

				<div className="topcore-right">
					<div className="topcore-auth">
						{!isAuthenticated || !user ? (
							<>
								<Link href="/login" className="btn-topcore-login">
									Đăng nhập
								</Link>
								<Link href="/register" className="btn-topcore-register">
									Đăng ký
								</Link>
							</>
						) : (
							<div className="topcore-user-wrap" ref={dropdownRef}>
								<button
									type="button"
									className="topcore-user-pill"
									onClick={() => setDropdownOpen((prev) => !prev)}
									aria-expanded={dropdownOpen}
								>
									<img
										src={user.anh_dai_dien}
										alt={user.ho_ten}
										className="topcore-avatar"
									/>
									<div className="topcore-user-info">
										<span className="topcore-user-name">{user.ho_ten}</span>
										<span className="topcore-user-balance">
											{formatCurrencyVND(user.so_du)}
										</span>
									</div>
									<span className={`topcore-chevron ${dropdownOpen ? 'open' : ''}`}>▼</span>
								</button>

								{dropdownOpen && (
									<div className="topcore-dropdown">
										<div className="topcore-dropdown-header">
											<img src={user.anh_dai_dien} alt={user.ho_ten} />
											<div>
												<div className="topcore-dropdown-name">{user.ho_ten}</div>
												<div className="topcore-dropdown-email">{user.email}</div>
												<span className="topcore-dropdown-wallet">
													Số dư: {formatCurrencyVND(user.so_du)}
												</span>
											</div>
										</div>

										<div className="topcore-dropdown-list">
											{isAdmin && (
												<>
													<Link
														href="/admin"
														className="topcore-dropdown-item"
														onClick={() => setDropdownOpen(false)}
														style={{
															background: '#eff6ff',
															color: 'var(--primary-dark)',
															fontWeight: 800,
														}}
													>
														<span>Trang quản trị Admin</span>
													</Link>
													<div className="topcore-dropdown-divider" />
												</>
											)}
											<Link
												href="/profile"
												className="topcore-dropdown-item"
												onClick={() => setDropdownOpen(false)}
											>
												<span>Thông tin cá nhân</span>
											</Link>
											<Link
												href="/lich-su-nap-tien"
												className="topcore-dropdown-item"
												onClick={() => setDropdownOpen(false)}
											>
												<span>Lịch sử nạp tiền</span>
											</Link>
											<Link
												href="/lich-su-don-hang"
												className="topcore-dropdown-item"
												onClick={() => setDropdownOpen(false)}
											>
												<span>Lịch sử đơn hàng</span>
											</Link>
											<Link
												href="/nap-tien"
												className="topcore-dropdown-item"
												onClick={() => setDropdownOpen(false)}
											>
												<span>Nạp tiền vào ví</span>
											</Link>

											<div className="topcore-dropdown-divider" />

											<button
												type="button"
												className="topcore-dropdown-item topcore-dropdown-logout"
												onClick={handleLogout}
											>
												<span>Đăng xuất</span>
											</button>
										</div>
									</div>
								)}
							</div>
						)}
					</div>

					<button
						type="button"
						className="topcore-mobile-btn"
						onClick={() => setMobileMenuOpen((prev) => !prev)}
						aria-label="Mở menu"
					>
						{mobileMenuOpen ? '✕' : '☰'}
					</button>
				</div>
			</div>

			{mobileMenuOpen && (
				<nav className="topcore-mobile-nav" aria-label="Menu di động">
					{MENU_ITEMS.map((item) => (
						<NavLink
							key={item.to}
							href={item.to}
							end={item.end}
							className={({ isActive }) => `topcore-mobile-link ${isActive ? 'active' : ''}`}
							onClick={() => setMobileMenuOpen(false)}
						>
							{item.label}
						</NavLink>
					))}
					{isAdmin && (
						<NavLink
							href="/admin"
							className="topcore-mobile-link"
							style={{ color: 'var(--primary-dark)', fontWeight: 800 }}
							onClick={() => setMobileMenuOpen(false)}
						>
							Trang quản trị Admin
						</NavLink>
					)}
					{(!isAuthenticated || !user) && (
						<div className="topcore-mobile-auth">
							<Link
								href="/login"
								className="btn-topcore-login"
								onClick={() => setMobileMenuOpen(false)}
							>
								Đăng nhập
							</Link>
							<Link
								href="/register"
								className="btn-topcore-register"
								onClick={() => setMobileMenuOpen(false)}
							>
								Đăng ký
							</Link>
						</div>
					)}
				</nav>
			)}
		</header>
	);
}
