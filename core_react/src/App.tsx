import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { ToastProvider } from './context/ToastContext';
import { AppRoutes } from './routes';

function App(): JSX.Element {
	return (
		<ToastProvider>
			<SiteConfigProvider>
				<AuthProvider>
					<div className="app-container">
						<AppRoutes />
					</div>
				</AuthProvider>
			</SiteConfigProvider>
		</ToastProvider>
	);
}

export default App;
