import React from 'react';
import { useTranslation } from 'react-i18next';

const testimonials = [
	{
		name: 'Minh Anh',
		quote:
			'Phòng sạch sẽ, dịch vụ tuyệt vời. Chắc chắn sẽ quay lại!',
	},
	{
		name: 'Ngọc Hà',
		quote:
			'Vị trí trung tâm, thuận tiện đi lại. Buffet sáng rất ngon!',
	},
	{
		name: 'Quang Huy',
		quote: 'Nhân viên thân thiện, hồ bơi đẹp và yên tĩnh.',
	},
];

export function Testimonials(): JSX.Element {
    const { t } = useTranslation();
    return (
		<section className="section" id="testimonials">
			<div className="section-header">
				<h2>{t('testimonials.title')}</h2>
				<p>{t('testimonials.subtitle')}</p>
			</div>
			<div className="grid">
				{testimonials.map((tItem) => (
					<blockquote key={tItem.name} className="card testimonial">
						<p>“{tItem.quote}”</p>
						<footer className="muted">— {tItem.name}</footer>
					</blockquote>
				))}
			</div>
		</section>
	);
}

