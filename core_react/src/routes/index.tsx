import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from '../pages/Home';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Profile from '../pages/Profile';
import BuyAccounts from '../pages/BuyAccounts';
import CategoryDetail from '../pages/CategoryDetail';
import ProductDetail from '../pages/ProductDetail';
import Deposit from '../pages/Deposit';
import DepositHistory from '../pages/DepositHistory';
import OrderHistory from '../pages/OrderHistory';
import OrderDetail from '../pages/OrderDetail';
import Warranty from '../pages/Warranty';
import Promotions from '../pages/Promotions';
import NotFound from '../pages/NotFound';

import AdminLogin from '../pages/admin/AdminLogin';
import AdminDashboard from '../pages/admin/AdminDashboard';
import AdminGames from '../pages/admin/AdminGames';
import AdminCategories from '../pages/admin/AdminCategories';
import AdminProducts from '../pages/admin/AdminProducts';
import AdminAccounts from '../pages/admin/AdminAccounts';
import AdminOrders from '../pages/admin/AdminOrders';
import AdminDeposits from '../pages/admin/AdminDeposits';
import AdminUsers from '../pages/admin/AdminUsers';
import AdminRoles from '../pages/admin/AdminRoles';
import AdminCollaborators from '../pages/admin/AdminCollaborators';
import AdminWallets from '../pages/admin/AdminWallets';
import AdminSettings from '../pages/admin/AdminSettings';

export function AppRoutes(): JSX.Element {
	return (
		<Routes>
			{/* User Routes */}
			<Route path="/" element={<Home />} />
			<Route path="/home" element={<Navigate to="/" replace />} />
			<Route path="/login" element={<Login />} />
			<Route path="/register" element={<Register />} />
			<Route path="/profile" element={<Profile />} />
			<Route path="/mua-tai-khoan" element={<BuyAccounts />} />
			<Route path="/danh-muc/:id" element={<CategoryDetail />} />
			<Route path="/san-pham/:id" element={<ProductDetail />} />
			<Route path="/nap-tien" element={<Deposit />} />
			<Route path="/lich-su-nap-tien" element={<DepositHistory />} />
			<Route path="/lich-su-don-hang" element={<OrderHistory />} />
			<Route path="/don-hang/:id" element={<OrderDetail />} />
			<Route path="/bao-hanh" element={<Warranty />} />
			<Route path="/khuyen-mai" element={<Promotions />} />

			{/* Admin Routes */}
			<Route path="/admin/login" element={<AdminLogin />} />
			<Route path="/admin" element={<AdminDashboard />} />
			<Route path="/admin/tro-choi" element={<AdminGames />} />
			<Route path="/admin/danh-muc" element={<AdminCategories />} />
			<Route path="/admin/san-pham" element={<AdminProducts />} />
			<Route path="/admin/tai-khoan-game" element={<AdminAccounts />} />
			<Route path="/admin/don-hang" element={<AdminOrders />} />
			<Route path="/admin/nap-tien" element={<AdminDeposits />} />
			<Route path="/admin/so-du" element={<AdminWallets />} />
			<Route path="/admin/nguoi-dung" element={<AdminUsers />} />
			<Route path="/admin/phan-quyen" element={<AdminRoles />} />
			<Route path="/admin/cong-tac-vien" element={<AdminCollaborators />} />
			<Route path="/admin/cau-hinh" element={<AdminSettings />} />

			<Route path="*" element={<NotFound />} />
		</Routes>
	);
}
