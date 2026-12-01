import React from 'react';
import { useTranslation } from 'react-i18next';


export function Hero(): JSX.Element {
	const { t } = useTranslation();

	return (
		<section className="hero">
			<div className="hero-container">
				<div className="hero-content">
					<h1>{t('hero.title')}</h1>
					<p>{t('hero.subtitle')}</p>
					<div className="hero-search">
						<input type="text" placeholder={t('hero.search')} />
						<button>🔍</button>
					</div>
					<div className="flash-sale-banner">
						⚡ {t('hero.flashSale')} - {t('hero.hotDeals')}
					</div>
				</div>
				<div className="hero-image">
					<img src="/delivery-shipper.png" alt="Delivery Shipper" className="shipper-animation" />
				</div>
			</div>
		</section>
	);
}
