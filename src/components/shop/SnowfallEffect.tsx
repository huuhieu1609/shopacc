'use client';

import React, { useEffect, useRef } from 'react';

interface Snowflake {
	x: number;
	y: number;
	radius: number;
	speedY: number;
	speedX: number;
	opacity: number;
	phase: number;
}

export function SnowfallEffect(): JSX.Element {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducedMotion) return;

		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		let width = (canvas.width = window.innerWidth);
		let height = (canvas.height = window.innerHeight);

		const handleResize = () => {
			if (!canvas) return;
			width = canvas.width = window.innerWidth;
			height = canvas.height = window.innerHeight;
		};
		window.addEventListener('resize', handleResize);

		const flakeCount = width < 768 ? 38 : 72;
		const flakes: Snowflake[] = Array.from({ length: flakeCount }, () => ({
			x: Math.random() * width,
			y: Math.random() * height,
			radius: 1.5 + Math.random() * 3.2,
			speedY: 0.7 + Math.random() * 1.4,
			speedX: (Math.random() - 0.5) * 0.45,
			opacity: 0.45 + Math.random() * 0.48,
			phase: Math.random() * Math.PI * 2,
		}));

		let animId = 0;
		let tick = 0;

		const render = () => {
			tick += 0.015;
			ctx.clearRect(0, 0, width, height);

			for (const f of flakes) {
				f.y += f.speedY;
				f.x += f.speedX + Math.sin(tick + f.phase) * 0.35;

				if (f.y > height + 8) {
					f.y = -8;
					f.x = Math.random() * width;
				}
				if (f.x > width + 8) f.x = -8;
				if (f.x < -8) f.x = width + 8;

				ctx.beginPath();
				ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
				ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
				ctx.shadowColor = 'rgba(147, 197, 253, 0.75)';
				ctx.shadowBlur = 6;
				ctx.fill();
			}

			animId = window.requestAnimationFrame(render);
		};

		animId = window.requestAnimationFrame(render);

		return () => {
			window.cancelAnimationFrame(animId);
			window.removeEventListener('resize', handleResize);
		};
	}, []);

	return (
		<canvas
			ref={canvasRef}
			aria-hidden="true"
			style={{
				position: 'fixed',
				inset: 0,
				width: '100vw',
				height: '100vh',
				pointerEvents: 'none',
				zIndex: 900,
			}}
		/>
	);
}
