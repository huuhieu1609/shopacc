import React, { useMemo, useState } from 'react';

type Photo = { src: string; alt: string };

const PHOTOS: Photo[] = [
	{ src: 'https://images.unsplash.com/photo-1551776235-dde6d4829808?q=80&w=1600&auto=format&fit=crop', alt: 'Lobby' },
	{ src: 'https://images.unsplash.com/photo-1505692794403-34d4982af1b9?q=80&w=1600&auto=format&fit=crop', alt: 'Restaurant' },
	{ src: 'https://images.unsplash.com/photo-1501117716987-c8e33fb9a3fb?q=80&w=1600&auto=format&fit=crop', alt: 'Pool' },
	{ src: 'https://images.unsplash.com/photo-1540230052744-007d685915ed?q=80&w=1600&auto=format&fit=crop', alt: 'Suite' },
	{ src: 'https://images.unsplash.com/photo-1552902865-d4f7b1c1c2a7?q=80&w=1600&auto=format&fit=crop', alt: 'Breakfast' },
	{ src: 'https://images.unsplash.com/photo-1568495248636-6432b97bd949?q=80&w=1600&auto=format&fit=crop', alt: 'City View' },
];

export function Gallery(): JSX.Element {
	const [openIdx, setOpenIdx] = useState<number | null>(null);
	const isOpen = openIdx !== null;

	const next = () => setOpenIdx((i) => (i === null ? 0 : (i + 1) % PHOTOS.length));
	const prev = () => setOpenIdx((i) => (i === null ? 0 : (i - 1 + PHOTOS.length) % PHOTOS.length));
	const current = useMemo(() => (openIdx === null ? null : PHOTOS[openIdx]), [openIdx]);

	return (
		<section className="section">
			<div className="section-header">
				<h2>Thư viện hình ảnh</h2>
				<p>Khám phá không gian và tiện nghi tại LuxeStay.</p>
			</div>
			<div className="grid">
				{PHOTOS.map((p, idx) => (
					<button
						key={p.src}
						className="card card-hover thumb"
						onClick={() => setOpenIdx(idx)}
						aria-label={`Open photo ${idx + 1}`}
					>
						<div className="card-media ratio-1-1">
							<img src={p.src} alt={p.alt} loading="lazy" />
							<div className="media-gradient" />
						</div>
					</button>
				))}
			</div>

			{isOpen && current && (
				<div className="lightbox" role="dialog" aria-modal="true" onClick={() => setOpenIdx(null)}>
					<button className="lightbox-close" onClick={() => setOpenIdx(null)} aria-label="Close">✕</button>
					<button className="lightbox-nav left" onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Prev">‹</button>
					<img className="lightbox-img" src={current.src} alt={current.alt} />
					<button className="lightbox-nav right" onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Next">›</button>
				</div>
			)}
		</section>
	);
}


