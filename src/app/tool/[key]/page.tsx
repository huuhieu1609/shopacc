import React from 'react';
import { ToolWorkspace } from '../../../views/ToolWorkspace';

export default async function ToolDetailPage({
	params,
}: {
	params: Promise<{ key: string }>;
}): Promise<JSX.Element> {
	const { key } = await params;
	return <ToolWorkspace initialToolKey={key} />;
}
