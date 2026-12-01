'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
	id: number;
	type: ToastType;
	title: string;
	message: string;
}

interface ToastContextValue {
	showToast: (type: ToastType, message: string, title?: string) => void;
	success: (message: string, title?: string) => void;
	error: (message: string, title?: string) => void;
	warning: (message: string, title?: string) => void;
	info: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const DEFAULT_TITLES: Record<ToastType, string> = {
	success: 'Thành công',
	error: 'Có lỗi xảy ra',
	warning: 'Lưu ý',
	info: 'Thông báo',
};

const TOAST_COLORS: Record<ToastType, { border: string; bg: string; title: string; badge: string }> = {
	success: { border: '#10b981', bg: '#ffffff', title: '#065f46', badge: '#d1fae5' },
	error: { border: '#ef4444', bg: '#ffffff', title: '#991b1b', badge: '#fee2e2' },
	warning: { border: '#f59e0b', bg: '#ffffff', title: '#92400e', badge: '#fef3c7' },
	info: { border: '#0284c7', bg: '#ffffff', title: '#075985', badge: '#e0f2fe' },
};

export function ToastProvider({ children }: { children: React.ReactNode }): JSX.Element {
	const [toasts, setToasts] = useState<ToastItem[]>([]);

	const removeToast = useCallback((id: number) => {
		setToasts((prev) => prev.filter((t) => t.id !== id));
	}, []);

	const showToast = useCallback(
		(type: ToastType, message: string, title?: string) => {
			const id = Date.now() + Math.floor(Math.random() * 1000);
			setToasts((prev) => [...prev, { id, type, title: title || DEFAULT_TITLES[type], message }]);
			setTimeout(() => {
				removeToast(id);
			}, 3600);
		},
		[removeToast],
	);

	const success = useCallback((msg: string, title?: string) => showToast('success', msg, title), [showToast]);
	const error = useCallback((msg: string, title?: string) => showToast('error', msg, title), [showToast]);
	const warning = useCallback((msg: string, title?: string) => showToast('warning', msg, title), [showToast]);
	const info = useCallback((msg: string, title?: string) => showToast('info', msg, title), [showToast]);

	return (
		<ToastContext.Provider value={{ showToast, success, error, warning, info }}>
			{children}

			{/* Floating Toast Container */}
			<div className="toast-stack" aria-live="polite">
				{toasts.map((t) => {
					const palette = TOAST_COLORS[t.type];
					return (
						<div
							key={t.id}
							className="toast-card"
							style={{
								background: palette.bg,
								borderLeft: `4px solid ${palette.border}`,
							}}
						>
							<div style={{ flex: 1 }}>
								<div style={{ fontWeight: 800, fontSize: '0.88rem', color: palette.title, marginBottom: '2px' }}>
									{t.title}
								</div>
								<div style={{ fontSize: '0.85rem', color: '#374151', lineHeight: 1.45 }}>
									{t.message}
								</div>
							</div>
							<button
								type="button"
								onClick={() => removeToast(t.id)}
								className="toast-close-btn"
								aria-label="Đóng thông báo"
							>
								×
							</button>
						</div>
					);
				})}
			</div>
		</ToastContext.Provider>
	);
}

export function useToast(): ToastContextValue {
	const ctx = useContext(ToastContext);
	if (!ctx) {
		throw new Error('useToast must be used within ToastProvider');
	}
	return ctx;
}
