'use client';

import React, { useId } from 'react';
import Link from 'next/link';

interface GamingViewAllButtonProps {
	label?: string;
	href?: string;
	size?: 'sm' | 'lg';
	className?: string;
}

/**
 * Animated gaming emblem button styled after chamfered winged badges,
 * harmonized with ShopHuuHieu's warm orange-gold palette.
 */
export function GamingViewAllButton({
	label = 'XEM TẤT CẢ',
	href,
	size = 'sm',
	className = '',
}: GamingViewAllButtonProps): JSX.Element {
	const rawId = useId().replace(/:/g, '');
	const wingGradId = `gamingWingGrad_${rawId}`;
	const wingCoreId = `gamingWingCore_${rawId}`;

	const inner = (
		<span
			className={`tinix-gaming-btn ${size === 'lg' ? 'tinix-gaming-btn--lg' : ''} ${className}`.trim()}
		>
			{/* Ambient pulsing energy aura behind plaque */}
			<span className="tinix-gaming-aura" aria-hidden="true" />

			{/* Top & bottom center filigree */}
			<span className="tinix-gaming-crest tinix-gaming-crest--top" aria-hidden="true" />
			<span className="tinix-gaming-crest tinix-gaming-crest--bottom" aria-hidden="true" />

			{/* Twinkling corner sparkles */}
			<span className="tinix-gaming-sparkle tinix-gaming-sparkle--tl" aria-hidden="true">
				✦
			</span>
			<span className="tinix-gaming-sparkle tinix-gaming-sparkle--bl" aria-hidden="true">
				✦
			</span>
			<span className="tinix-gaming-sparkle tinix-gaming-sparkle--tr" aria-hidden="true">
				✦
			</span>
			<span className="tinix-gaming-sparkle tinix-gaming-sparkle--br" aria-hidden="true">
				✦
			</span>

			{/* Left symmetrical energy wing */}
			<svg
				className="tinix-gaming-wing tinix-gaming-wing--left"
				viewBox="0 0 38 44"
				fill="none"
				aria-hidden="true"
			>
				<defs>
					<linearGradient id={wingGradId} x1="0" y1="4" x2="36" y2="40" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="#ffe082" />
						<stop offset="48%" stopColor="#ff8c42" />
						<stop offset="100%" stopColor="#e85d2c" />
					</linearGradient>
					<linearGradient id={wingCoreId} x1="6" y1="10" x2="32" y2="34" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="#fff8dc" />
						<stop offset="100%" stopColor="#ffc107" />
					</linearGradient>
				</defs>
				<path
					d="M35 8C24 2 11 4 4 17C1 22 4 28 11 32C18 36 27 38 35 36C27 33 21 29 17 22C21 15 27 11 35 8Z"
					fill={`url(#${wingGradId})`}
				/>
				<path
					d="M31 12C22 8 13 10 9 18C7 22 9 26 14 29C11 25 11 20 14 16C17 12 24 11 31 12Z"
					fill={`url(#${wingCoreId})`}
					opacity="0.92"
				/>
				<path
					d="M34 32C25 36 15 37 8 33C13 39 24 41 34 37V32Z"
					fill={`url(#${wingGradId})`}
					opacity="0.85"
				/>
			</svg>

			{/* Chamfered hexagonal plaque */}
			<span className="tinix-gaming-plaque-frame">
				<span className="tinix-gaming-plaque">
					<span className="tinix-gaming-shimmer" aria-hidden="true" />
					<span className="tinix-gaming-shimmer tinix-gaming-shimmer--delay" aria-hidden="true" />
					<span className="tinix-gaming-label">{label}</span>
				</span>
			</span>

			{/* Right symmetrical energy wing (mirrored via CSS) */}
			<svg
				className="tinix-gaming-wing tinix-gaming-wing--right"
				viewBox="0 0 38 44"
				fill="none"
				aria-hidden="true"
			>
				<defs>
					<linearGradient id={`${wingGradId}_r`} x1="0" y1="4" x2="36" y2="40" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="#ffe082" />
						<stop offset="48%" stopColor="#ff8c42" />
						<stop offset="100%" stopColor="#e85d2c" />
					</linearGradient>
					<linearGradient id={`${wingCoreId}_r`} x1="6" y1="10" x2="32" y2="34" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="#fff8dc" />
						<stop offset="100%" stopColor="#ffc107" />
					</linearGradient>
				</defs>
				<path
					d="M35 8C24 2 11 4 4 17C1 22 4 28 11 32C18 36 27 38 35 36C27 33 21 29 17 22C21 15 27 11 35 8Z"
					fill={`url(#${wingGradId}_r)`}
				/>
				<path
					d="M31 12C22 8 13 10 9 18C7 22 9 26 14 29C11 25 11 20 14 16C17 12 24 11 31 12Z"
					fill={`url(#${wingCoreId}_r)`}
					opacity="0.92"
				/>
				<path
					d="M34 32C25 36 15 37 8 33C13 39 24 41 34 37V32Z"
					fill={`url(#${wingGradId}_r)`}
					opacity="0.85"
				/>
			</svg>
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
