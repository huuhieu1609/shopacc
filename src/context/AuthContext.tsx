'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiRequest } from '../services/api';

export interface UserProfile {
	id_nguoi_dung: number;
	ten_dang_nhap: string;
	email: string;
	so_dien_thoai?: string;
	ho_ten: string;
	anh_dai_dien: string;
	so_du: number;
	vai_tro?: string;
	vai_tro_list?: string[];
	is_admin?: boolean;
}

export function isUserAdmin(user: UserProfile | null): boolean {
	if (!user) return false;
	if (user.is_admin === true) return true;
	const roles = [
		...(Array.isArray(user.vai_tro_list) ? user.vai_tro_list : []),
		...(user.vai_tro ? [user.vai_tro] : []),
	];
	return roles.some((role) => {
		const norm = role.trim().toLowerCase();
		return (
			norm === 'admin' ||
			norm === 'administrator' ||
			norm === 'nhanvien' ||
			norm === 'nhan_vien' ||
			norm === 'quan_tri' ||
			norm === 'quản trị' ||
			norm === 'staff' ||
			norm.includes('admin')
		);
	});
}

interface AuthContextValue {
	user: UserProfile | null;
	token: string | null;
	hydrated: boolean;
	isAuthenticated: boolean;
	isAdmin: boolean;
	login: (userData: UserProfile, authToken?: string) => void;
	logout: () => void;
	updateBalance: (newBalance: number) => void;
	refreshUser: () => Promise<UserProfile | null>;
}

const USER_KEY = 'shopacc_user_session';
const TOKEN_KEY = 'shopacc_auth_token';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }): JSX.Element {
	const [user, setUser] = useState<UserProfile | null>(null);
	const [token, setToken] = useState<string | null>(null);
	const [hydrated, setHydrated] = useState(false);

	const skipNextFetchRef = useRef(false);

	const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
		if (typeof window === 'undefined') return null;
		const currentToken = localStorage.getItem(TOKEN_KEY);
		if (!currentToken) return null;
		try {
			const res = await apiRequest<UserProfile>('/auth/thong-tin');
			if (res.data) {
				localStorage.setItem(USER_KEY, JSON.stringify(res.data));
				setUser(res.data);
				return res.data;
			}
			return null;
		} catch (err) {
			const msg = err instanceof Error ? err.message.toLowerCase() : '';
			if (msg.includes('hết hạn') || msg.includes('không hợp lệ') || msg.includes('thiếu token')) {
				localStorage.removeItem(TOKEN_KEY);
				localStorage.removeItem(USER_KEY);
				setToken(null);
				setUser(null);
			}
			return null;
		}
	}, []);

	useEffect(() => {
		try {
			const savedUser = localStorage.getItem(USER_KEY);
			const savedToken = localStorage.getItem(TOKEN_KEY);
			if (savedUser) {
				setUser(JSON.parse(savedUser) as UserProfile);
			}
			if (savedToken) {
				setToken(savedToken);
			}
		} catch {
			// Ignore malformed storage
		} finally {
			setHydrated(true);
		}
	}, []);

	useEffect(() => {
		if (!hydrated) return;
		if (token) {
			localStorage.setItem(TOKEN_KEY, token);
			if (skipNextFetchRef.current) {
				skipNextFetchRef.current = false;
				return;
			}
			refreshUser();
		} else {
			localStorage.removeItem(TOKEN_KEY);
		}
	}, [token, hydrated, refreshUser]);

	const login = (userData: UserProfile, authToken?: string) => {
		if (typeof window !== 'undefined') {
			localStorage.setItem(USER_KEY, JSON.stringify(userData));
			if (authToken) {
				localStorage.setItem(TOKEN_KEY, authToken);
				skipNextFetchRef.current = true;
				setToken(authToken);
			}
		}
		setUser(userData);
	};

	const logout = () => {
		if (typeof window !== 'undefined') {
			const currentToken = localStorage.getItem(TOKEN_KEY);
			if (currentToken) {
				apiRequest('/auth/dang-xuat', { method: 'POST' }).catch(() => {});
			}
			localStorage.removeItem(TOKEN_KEY);
			localStorage.removeItem(USER_KEY);
		}
		setUser(null);
		setToken(null);
	};

	const updateBalance = (newBalance: number) => {
		setUser((prev) => {
			if (!prev) return null;
			const next = { ...prev, so_du: newBalance };
			if (typeof window !== 'undefined') {
				localStorage.setItem(USER_KEY, JSON.stringify(next));
			}
			return next;
		});
	};

	return (
		<AuthContext.Provider
			value={{
				user,
				token,
				hydrated,
				isAuthenticated: !!user,
				isAdmin: isUserAdmin(user),
				login,
				logout,
				updateBalance,
				refreshUser,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) {
		throw new Error('useAuth must be used within an AuthProvider');
	}
	return ctx;
}

export function formatCurrencyVND(amount: number): string {
	return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}
