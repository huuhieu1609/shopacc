import React from 'react';

type PrimaryButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function PrimaryButton(props: PrimaryButtonProps): JSX.Element {
	return (
		<button
			{...props}
			style={{
				backgroundColor: '#2563eb',
				border: 'none',
				color: 'white',
				padding: '8px 16px',
				borderRadius: 8,
				cursor: 'pointer',
			}}
		/>
	);
}

