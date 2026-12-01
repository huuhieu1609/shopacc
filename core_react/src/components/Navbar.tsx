import React from 'react';
import { useTranslation } from 'react-i18next';

export function Navbar(): JSX.Element {
	const { t, i18n } = useTranslation();

	const changeLanguage = (lng: string) => {
		i18n.changeLanguage(lng);
	};

	return (
		<nav className="navbar">
			<div className="nav-top">
				<div className="nav-top-inner">
					<div className="lang-switcher">
						<button
							className={`lang-btn ${i18n.language === 'vi' ? 'active' : ''}`}
							onClick={() => changeLanguage('vi')}
						>
							{t('lang.vi')}
						</button>
						<button
							className={`lang-btn ${i18n.language === 'en' ? 'active' : ''}`}
							onClick={() => changeLanguage('en')}
						>
							{t('lang.en')}
						</button>
					</div>
				</div>
			</div>
			<div className="nav-main">
				<div className="nav-inner">
					<a href="/" className="brand">
						🛒 {t('brand')}
					</a>
					<div className="search-bar">
						<input type="text" placeholder={t('hero.search')} />
						<button>🔍</button>
					</div>
					<div className="nav-icons">
						<div className="nav-icon" title={t('nav.cart')}>
							🛒
							<span className="cart-badge">3</span>
						</div>
						<a href="/login" className="nav-btn-login">
							{t('auth.login.title')}
						</a>
						<a href="/register" className="nav-btn-register">
							{t('auth.register.title')}
						</a>
					</div>
				</div>
			</div>
		</nav>
	);
}
