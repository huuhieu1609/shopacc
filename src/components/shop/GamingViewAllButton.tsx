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
 * Cyber-Prism chamfered button with expanding corner brackets,
 * split-curtain hover sweep, and neon scanline shimmer.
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
			<span className="tinix-prism-corner tinix-prism-corner--tl" aria-hidden="true" />
			<span className="tinix-prism-corner tinix-prism-corner--tr" aria-hidden="true" />
			<span className="tinix-prism-corner tinix-prism-corner--bl" aria-hidden="true" />
			<span className="tinix-prism-corner tinix-prism-corner--br" aria-hidden="true" />

			<span className="tinix-prism-body">
				<span className="tinix-prism-curtain tinix-prism-curtain--left" aria-hidden="true" />
				<span className="tinix-prism-curtain tinix-prism-curtain--right" aria-hidden="true" />
				<span className="tinix-prism-scan" aria-hidden="true" />
				<span className="tinix-gaming-label">{label}</span>
				<span className="tinix-gaming-arrows" aria-hidden="true">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
						<polyline points="9 18 15 12 9 6" />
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
