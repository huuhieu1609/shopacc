'use client';

import React from 'react';
import Link from 'next/link';

interface GamingViewAllButtonProps {
	label?: string;
	href?: string;
	size?: 'sm' | 'lg';
	className?: string;
}

/**
 * Sleek orbital-border pill button with liquid burst hover & kinetic chevron arrow,
 * harmonized with the shop's warm orange-gold palette.
 */
export function GamingViewAllButton({
	label = 'XEM TẤT CẢ',
	href,
	size = 'sm',
	className = '',
}: GamingViewAllButtonProps): JSX.Element {
	const inner = (
		<span
			className={`tinix-gaming-btn ${size === 'lg' ? 'tinix-gaming-btn--lg' : ''} ${className}`.trim()}
		>
			{/* Spinning orbital gradient border ring */}
			<span className="tinix-orbital-ring" aria-hidden="true" />
			{/* Soft ambient glow */}
			<span className="tinix-gaming-aura" aria-hidden="true" />

			<span className="tinix-gaming-pill">
				<span className="tinix-gaming-burst" aria-hidden="true" />
				<span className="tinix-gaming-shimmer" aria-hidden="true" />
				<span className="tinix-gaming-label">{label}</span>
				<span className="tinix-gaming-arrows" aria-hidden="true">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
						<polyline points="6 17 11 12 6 7" />
						<polyline points="13 17 18 12 13 7" />
					</svg>
				</span>
			</span>
		</span>
	);

	if (href) {
		return (
			<Link href={href} className="tinix-gaming-link">
				{inner}
			</Link>
		);
	}

	return inner;
}
