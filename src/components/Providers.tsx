'use client';

import React from 'react';
import { AuthProvider } from '../context/AuthContext';
import { SiteConfigProvider } from '../context/SiteConfigContext';
import { ToastProvider } from '../context/ToastContext';

export function Providers({ children }: { children: React.ReactNode }): JSX.Element {
	return (
		<ToastProvider>
			<SiteConfigProvider>
				<AuthProvider>
					<div className="app-container">{children}</div>
				</AuthProvider>
			</SiteConfigProvider>
		</ToastProvider>
	);
}
