'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NavLink } from '../NavLink';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
	title: string;
	children: React.ReactNode;
}

const ADMIN_NAV = [
	{ to: '/admin', label: 'Tổng quan', short: 'Tổng quan', end: true },
	{ to: '/admin/tro-choi', label: 'Quản lý Trò chơi', short: 'Trò chơi' },
	{ to: '/admin/danh-muc', label: 'Quản lý Danh mục', short: 'Danh mục' },
	{ to: '/admin/san-pham', label: 'Quản lý Sản phẩm', short: 'Sản phẩm' },
	{ to: '/admin/tai-khoan-game', label: 'Kho Tài khoản Game', short: 'Kho Acc' },
	{ to: '/admin/don-hang', label: 'Quản lý Đơn hàng', short: 'Đơn hàng' },
	{ to: '/admin/nap-tien', label: 'Quản lý Nạp tiền', short: 'Nạp tiền' },
	{ to: '/admin/so-du', label: 'Quản lý Số dư thành viên', short: 'Số dư' },
	{ to: '/admin/nguoi-dung', label: 'Quản lý Người dùng', short: 'Thành viên' },
	{ to: '/admin/phan-quyen', label: 'Quản lý Phân quyền', short: 'Phân quyền' },
	{ to: '/admin/cong-tac-vien', label: 'Quản lý Cộng tác viên', short: 'CTV' },
	{ to: '/admin/cau-hinh', label: 'Cấu hình Website & Banner', short: 'Cấu hình' },
];

export function AdminLayout({ title, children }: AdminLayoutProps): JSX.Element {
	const { user, hydrated, isAuthenticated, isAdmin, logout, refreshUser } = useAuth();
	const [checkingRole, setCheckingRole] = useState(false);
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const [desktopCollapsed, setDesktopCollapsed] = useState(false);
	const checkedOnceRef = useRef(false);
	const router = useRouter();

	useEffect(() => {
		if (!hydrated) return;
		if (!isAuthenticated || !user || isAdmin) {
			return;
		}
		if (!checkedOnceRef.current) {
			checkedOnceRef.current = true;
			setCheckingRole(true);
			refreshUser().finally(() => setCheckingRole(false));
		}
	}, [hydrated, isAuthenticated, user, isAdmin, refreshUser]);

	useEffect(() => {
		if (!mobileMenuOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setMobileMenuOpen(false);
		};
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		window.addEventListener('keydown', onKeyDown);
		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener('keydown', onKeyDown);
		};
	}, [mobileMenuOpen]);

	if (!hydrated || (isAuthenticated && !isAdmin && checkingRole)) {
		return (
			<div
				style={{
					minHeight: '100vh',
					background: '#fffaf5',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					color: 'var(--text-light)',
					fontWeight: 600,
				}}
			>
				Đang kiểm tra phiên đăng nhập...
			</div>
		);
	}

	if (!isAuthenticated || !user || !isAdmin) {
		return (
			<div
				style={{
					minHeight: '100vh',
					background: '#fffaf5',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					padding: '24px',
				}}
			>
				<div
					style={{
						background: '#ffffff',
						borderRadius: '18px',
						border: '1px solid var(--border)',
						borderTop: '4px solid #dc2626',
						padding: '32px',
						maxWidth: '460px',
						width: '100%',
						textAlign: 'center',
						boxShadow: '0 14px 36px rgba(0,0,0,0.08)',
					}}
				>
					<h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#b91c1c', marginBottom: '10px' }}>
						Bạn không có quyền truy cập
					</h2>
					<p style={{ fontSize: '0.92rem', color: 'var(--text-light)', marginBottom: '22px' }}>
						Khu vực này chỉ dành cho Quản trị viên được xác thực. Vui lòng quay lại trang chủ.
					</p>
					<Link
						href="/"
						style={{
							display: 'inline-block',
							padding: '10px 22px',
							borderRadius: '10px',
							border: 'none',
							background: 'var(--gradient-primary)',
							color: '#fff',
							fontWeight: 700,
							textDecoration: 'none',
						}}
					>
						Về trang chủ
					</Link>
				</div>
			</div>
		);
	}

	const handleLogout = () => {
		setMobileMenuOpen(false);
		logout();
		router.push('/');
	};

	return (
		<div className="admin-shell">
			{mobileMenuOpen && (
				<div
					className="admin-backdrop"
					onClick={() => setMobileMenuOpen(false)}
					aria-hidden="true"
				/>
			)}

			<aside
				className={`admin-sidebar ${mobileMenuOpen ? 'open' : ''} ${desktopCollapsed ? 'collapsed' : ''}`.trim()}
			>
				<div>
					<div className="admin-sidebar-header">
						<Link
							href="/admin"
							className="admin-sidebar-brand"
							onClick={() => setMobileMenuOpen(false)}
						>
							ShopAcc<span>.Admin</span>
						</Link>
						<button
							type="button"
							className="admin-sidebar-close"
							onClick={() => setMobileMenuOpen(false)}
							aria-label="Thu gọn menu quản trị"
						>
							✕
						</button>
					</div>

					<nav className="admin-sidebar-nav" aria-label="Menu quản trị">
						{ADMIN_NAV.map((item) => (
							<NavLink
								key={item.to}
								href={item.to}
								end={item.end}
								onClick={() => setMobileMenuOpen(false)}
								className={({ isActive }) =>
									`admin-sidebar-link ${isActive ? 'active' : ''}`
								}
							>
								{item.label}
							</NavLink>
						))}
					</nav>
				</div>

				<div className="admin-sidebar-footer">
					<Link
						href="/"
						onClick={() => setMobileMenuOpen(false)}
						style={{
							display: 'block',
							textAlign: 'center',
							padding: '10px',
							borderRadius: '10px',
							border: '1px solid rgba(255,255,255,0.2)',
							color: '#f5e6d8',
							textDecoration: 'none',
							fontSize: '0.86rem',
							fontWeight: 600,
						}}
					>
						Về trang người dùng
					</Link>
				</div>
			</aside>

			<div className="admin-main">
				<header className="admin-header">
					<div className="admin-header-left">
						<button
							type="button"
							className="admin-menu-btn admin-menu-btn--mobile"
							onClick={() => setMobileMenuOpen((prev) => !prev)}
							aria-label={mobileMenuOpen ? 'Thu gọn menu quản trị' : 'Mở menu quản trị'}
							aria-expanded={mobileMenuOpen}
						>
							<span aria-hidden="true">{mobileMenuOpen ? '✕' : '☰'}</span>
							<span className="admin-menu-btn-text">Menu</span>
						</button>
						<button
							type="button"
							className="admin-menu-btn admin-menu-btn--desktop"
							onClick={() => setDesktopCollapsed((prev) => !prev)}
							aria-label={desktopCollapsed ? 'Mở thanh menu' : 'Thu gọn thanh menu'}
							aria-expanded={!desktopCollapsed}
							title={desktopCollapsed ? 'Mở thanh menu' : 'Thu gọn thanh menu'}
						>
							<span aria-hidden="true">{desktopCollapsed ? '☰' : '«'}</span>
						</button>
						<h1 className="admin-header-title" title={title}>
							{title}
						</h1>
					</div>

					<div className="admin-header-right">
						<div className="admin-user-meta">
							<div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>
								{user.ho_ten}
							</div>
							<div style={{ fontSize: '0.76rem', color: 'var(--primary-dark)', fontWeight: 700 }}>
								{user.vai_tro ?? 'Admin'}
							</div>
						</div>
						<button type="button" onClick={handleLogout} className="admin-logout-btn">
							Đăng xuất
						</button>
					</div>
				</header>

				<main className="admin-content">{children}</main>
			</div>
		</div>
	);
}
