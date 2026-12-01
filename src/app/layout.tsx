import type { Metadata } from 'next';
import '../styles/index.css';
import '../styles/usercore.css';
import { Providers } from '../components/Providers';

export const metadata: Metadata = {
	title: 'ShopHuuHieu - Shop Tài Khoản Game Uy Tín 24/7',
	description: 'Hệ thống mua bán tài khoản game tự động 24/7, nạp tiền VietQR tự động, bảo hành uy tín.',
	icons: {
		icon: '/logo-shophuuhieu.jpg',
	},
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="vi">
			<body>
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
