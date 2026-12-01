'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NavLink } from '../NavLink';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
	title: string;
	children: React.ReactNode;
}

const ADMIN_NAV = [
	{ to: '/admin', label: 'Tổng quan', end: true },
	{ to: '/admin/tro-choi', label: 'Quản lý Trò chơi' },
	{ to: '/admin/danh-muc', label: 'Quản lý Danh mục' },
	{ to: '/admin/san-pham', label: 'Quản lý Sản phẩm' },
	{ to: '/admin/tai-khoan-game', label: 'Kho Tài khoản Game' },
	{ to: '/admin/don-hang', label: 'Quản lý Đơn hàng' },
	{ to: '/admin/nap-tien', label: 'Quản lý Nạp tiền' },
	{ to: '/admin/so-du', label: 'Quản lý Số dư thành viên' },
	{ to: '/admin/nguoi-dung', label: 'Quản lý Người dùng' },
	{ to: '/admin/phan-quyen', label: 'Quản lý Phân quyền' },
	{ to: '/admin/cong-tac-vien', label: 'Quản lý Cộng tác viên' },
	{ to: '/admin/cau-hinh', label: 'Cấu hình Website & Banner' },
];

export function AdminLayout({ title, children }: AdminLayoutProps): JSX.Element {
	const { user, hydrated, isAuthenticated, isAdmin, logout, refreshUser } = useAuth();
	const [checkingRole, setCheckingRole] = useState(false);
	const router = useRouter();

	useEffect(() => {
		if (!hydrated) return;
		if (!isAuthenticated || !user) {
			router.replace('/admin/login');
			return;
		}
		if (isAuthenticated && !isAdmin) {
			setCheckingRole(true);
			refreshUser().finally(() => setCheckingRole(false));
		}
	}, [hydrated, isAuthenticated, user, isAdmin, refreshUser, router]);

	if (!hydrated || !isAuthenticated || !user) {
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

	if (!isAdmin) {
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
						borderTop: '4px solid var(--primary)',
						padding: '32px',
						maxWidth: '460px',
						width: '100%',
						textAlign: 'center',
						boxShadow: '0 14px 36px rgba(0,0,0,0.08)',
					}}
				>
					<h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', marginBottom: '10px' }}>
						{checkingRole ? 'Đang kiểm tra quyền quản trị...' : 'Không có quyền truy cập Admin'}
					</h2>
					<p style={{ fontSize: '0.9rem', color: 'var(--text-light)', marginBottom: '22px' }}>
						{checkingRole
							? 'Vui lòng chờ giây lát để đồng bộ vai trò mới nhất của tài khoản.'
							: `Tài khoản "${user.ten_dang_nhap}" hiện có vai trò ${user.vai_tro ?? 'KhachHang'} và chưa được cấp quyền truy cập trang quản trị.`}
					</p>
					{!checkingRole && (
						<div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
							<Link
								href="/"
								style={{
									padding: '10px 18px',
									borderRadius: '10px',
									border: '1px solid var(--border)',
									background: '#fff',
									color: 'var(--text)',
									fontWeight: 700,
									textDecoration: 'none',
								}}
							>
								Về trang chủ
							</Link>
							<button
								type="button"
								onClick={() => {
									logout();
									router.push('/admin/login');
								}}
								style={{
									padding: '10px 18px',
									borderRadius: '10px',
									border: 'none',
									background: 'var(--gradient-primary)',
									color: '#fff',
									fontWeight: 700,
									cursor: 'pointer',
								}}
							>
								Đăng nhập tài khoản Admin
							</button>
						</div>
					)}
				</div>
			</div>
		);
	}

	const handleLogout = () => {
		logout();
		router.push('/admin/login');
	};

	return (
		<div style={{ display: 'flex', minHeight: '100vh', background: '#fffaf5' }}>
			<aside
				style={{
					width: '250px',
					background: '#2b1b12',
					color: '#f5e6d8',
					display: 'flex',
					flexDirection: 'column',
					justifyContent: 'space-between',
					flexShrink: 0,
					borderRight: '3px solid var(--primary)',
				}}
			>
				<div>
					<div
						style={{
							padding: '20px 22px',
							borderBottom: '1px solid rgba(255,255,255,0.1)',
							fontWeight: 800,
							fontSize: '1.2rem',
							color: '#ffffff',
						}}
					>
						ShopAcc<span style={{ color: 'var(--primary-light)' }}>.Admin</span>
					</div>

					<nav style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
						{ADMIN_NAV.map((item) => (
							<NavLink
								key={item.to}
								href={item.to}
								end={item.end}
								style={({ isActive }) => ({
									padding: '10px 14px',
									borderRadius: '10px',
									textDecoration: 'none',
									fontSize: '0.9rem',
									fontWeight: 600,
									color: isActive ? '#ffffff' : '#d6c3b3',
									background: isActive ? 'var(--gradient-primary)' : 'transparent',
									transition: 'all 0.15s',
								})}
							>
								{item.label}
							</NavLink>
						))}
					</nav>
				</div>

				<div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
					<Link
						href="/"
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

			<div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
				<header
					style={{
						background: '#ffffff',
						borderBottom: '1px solid var(--border)',
						padding: '14px 28px',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'space-between',
					}}
				>
					<h1 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>
						{title}
					</h1>

					<div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
						<div style={{ textAlign: 'right' }}>
							<div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>{user.ho_ten}</div>
							<div style={{ fontSize: '0.76rem', color: 'var(--primary-dark)', fontWeight: 700 }}>
								{user.vai_tro ?? 'Admin'}
							</div>
						</div>
						<button
							type="button"
							onClick={handleLogout}
							style={{
								padding: '8px 14px',
								borderRadius: '8px',
								border: '1px solid #fecaca',
								background: '#fef2f2',
								color: '#b91c1c',
								fontWeight: 700,
								fontSize: '0.84rem',
								cursor: 'pointer',
							}}
						>
							Đăng xuất
						</button>
					</div>
				</header>

				<main style={{ padding: '24px 28px', flex: 1 }}>{children}</main>
			</div>
		</div>
	);
}
