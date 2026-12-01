import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound(): JSX.Element {
	return (
		<main style={{ padding: 24 }}>
			<h1>404 - Not Found</h1>
			<p>The page you are looking for does not exist.</p>
			<Link to="/">Go Home</Link>
		</main>
	);
}

