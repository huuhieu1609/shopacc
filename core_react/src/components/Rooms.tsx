import React from 'react';
import { useTranslation } from 'react-i18next';

type Room = {
	title: string;
	image: string;
	price: number;
	rating: number; // 0..5
};

const rooms: Room[] = [
	{
		title: 'Deluxe King',
		image:
			'https://images.unsplash.com/photo-1560066984-138dadb4c035?q=80&w=1600&auto=format&fit=crop',
		price: 129,
		rating: 4.7,
	},
	{
		title: 'Executive Suite',
		image:
			'https://images.unsplash.com/photo-1554995207-c18c203602cb?q=80&w=1600&auto=format&fit=crop',
		price: 219,
		rating: 4.9,
	},
	{
		title: 'City View Twin',
		image:
			'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=1600&auto=format&fit=crop',
		price: 109,
		rating: 4.5,
	},
];

export function Rooms(): JSX.Element {
	const { t } = useTranslation();
	return (
		<section className="section" id="rooms">
			<div className="section-header">
				<h2>{t('rooms.title')}</h2>
				<p>{t('rooms.subtitle')}</p>
			</div>
			<div className="grid">
				{rooms.map((room) => (
					<article key={room.title} className="card card-hover">
						<div className="card-media ratio-16-9">
							<img src={room.image} alt={room.title} loading="lazy" />
							<div className="media-gradient" />
							<div className="media-top">
								<span className="badge">{room.rating.toFixed(1)} ★</span>
							</div>
							<div className="media-bottom">
								<h3 className="media-title">{room.title}</h3>
							</div>
						</div>
						<div className="card-body">
							<p className="muted">{t('rooms.from', { price: room.price })}</p>
							<button className="btn-secondary">{t('rooms.details')}</button>
						</div>
					</article>
				))}
			</div>
		</section>
	);
}

