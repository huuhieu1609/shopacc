'use client';

import React from 'react';
import { TopCore } from './TopCore';
import { BotCore } from './BotCore';

interface UserLayoutProps {
	children: React.ReactNode;
}

export function UserLayout({ children }: UserLayoutProps): JSX.Element {
	return (
		<div className="usercore-wrapper">
			<TopCore />
			<main className="usercore-main">{children}</main>
			<BotCore />
		</div>
	);
}
