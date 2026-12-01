import React from 'react';
import { useTranslation } from 'react-i18next';

export function Footer(): JSX.Element {
	const { t } = useTranslation();
	const currentYear = new Date().getFullYear();

	return (
		<footer className="footer">
			<div className="footer-inner">
				<div className="footer-grid">
					<div className="footer-section">
						<h3>{t('footer.about')}</h3>
						<div className="footer-links">
							<a href="#">{t('footer.about')}</a>
							<a href="#">{t('footer.contact')}</a>
							<a href="#">{t('footer.terms')}</a>
							<a href="#">{t('footer.privacy')}</a>
						</div>
					</div>
					<div className="footer-section">
						<h3>{t('nav.products')}</h3>
						<div className="footer-links">
							<a href="#">{t('categories.items.smartphones')}</a>
							<a href="#">{t('categories.items.laptops')}</a>
							<a href="#">{t('categories.items.tablets')}</a>
							<a href="#">{t('categories.items.headphones')}</a>
						</div>
					</div>
					<div className="footer-section">
						<h3>{t('nav.cart')}</h3>
						<div className="footer-links">
							<a href="#">{t('footer.shipping')}</a>
							<a href="#">{t('footer.returns')}</a>
							<a href="#">{t('footer.payment')}</a>
						</div>
					</div>
					<div className="footer-section">
						<h3>{t('footer.payment')}</h3>
						<div className="payment-methods">
							<div className="payment-icon">💳 Visa</div>
							<div className="payment-icon">💳 Mastercard</div>
							<div className="payment-icon">💰 COD</div>
						</div>
					</div>
				</div>
				<div className="footer-bottom">
					<p>{t('footer.copyright', { year: currentYear })}</p>
				</div>
			</div>
		</footer>
	);
}
