import React from 'react';
import { useTranslation } from 'react-i18next';

const amenities = [
	{ icon: '🧖‍♀️', key: 'spa', descKey: 'spa_desc' },
	{ icon: '🏊', key: 'pool', descKey: 'pool_desc' },
	{ icon: '🍽️', key: 'dining', descKey: 'dining_desc' },
	{ icon: '🏋️', key: 'fitness', descKey: 'fitness_desc' },
];

export function Amenities(): JSX.Element {
	const { t } = useTranslation();
	return (
		<section className="section" id="amenities">
			<div className="section-header">
				<h2>{t('amenities.title')}</h2>
				<p>{t('amenities.subtitle')}</p>
			</div>
			<div className="grid grid-amenities">
				{amenities.map((a) => (
					<div key={a.key} className="amenity">
						<div className="amenity-icon" aria-hidden>
							{a.icon}
						</div>
						<div>
							<h3>{t(`amenities.${a.key}`)}</h3>
							<p className="muted">{t(`amenities.${a.descKey}`)}</p>
						</div>
					</div>
				))}
			</div>
		</section>
	);
}

