'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'style' | 'href'> {
	href: string;
	end?: boolean;
	className?: string | ((state: { isActive: boolean }) => string);
	style?: React.CSSProperties | ((state: { isActive: boolean }) => React.CSSProperties);
	children: React.ReactNode;
}

export function NavLink({ href, end = false, className, style, children, ...rest }: NavLinkProps): JSX.Element {
	const pathname = usePathname() || '/';
	const isActive = end ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

	const resolvedClass = typeof className === 'function' ? className({ isActive }) : className;
	const resolvedStyle = typeof style === 'function' ? style({ isActive }) : style;

	return (
		<Link href={href} className={resolvedClass} style={resolvedStyle} {...rest}>
			{children}
		</Link>
	);
}
