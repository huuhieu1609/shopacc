export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface ApiResponse<T = unknown> {
	status: boolean;
	message: string;
	data?: T;
	errors?: Record<string, string[]>;
}

export async function apiRequest<T = unknown>(
	endpoint: string,
	options: RequestInit = {},
): Promise<ApiResponse<T>> {
	const token = typeof window !== 'undefined' ? localStorage.getItem('shopacc_auth_token') : null;
	const headers: Record<string, string> = {
		'Content-Type': 'application/json',
		Accept: 'application/json',
		...(options.headers as Record<string, string>),
	};

	if (token) {
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await fetch(`${API_BASE_URL}${endpoint}`, {
		...options,
		headers,
	});

	const rawText = await response.text();
	let json: ApiResponse<T> | null = null;
	if (rawText) {
		try {
			json = JSON.parse(rawText) as ApiResponse<T>;
		} catch {
			// Non-JSON response (e.g. HTML 500/502 page from server)
		}
	}

	if (!response.ok || !json) {
		const firstError = json?.errors ? Object.values(json.errors)[0]?.[0] : undefined;
		throw new Error(
			firstError ||
				json?.message ||
				`Máy chủ trả về lỗi HTTP ${response.status} (vui lòng kiểm tra cấu hình DATABASE_URL trên Vercel)`,
		);
	}

	return json;
}

export async function apiUploadFile<T = { url: string; path: string }>(
	endpoint: string,
	file: File,
): Promise<ApiResponse<T>> {
	const token = typeof window !== 'undefined' ? localStorage.getItem('shopacc_auth_token') : null;
	const formData = new FormData();
	formData.append('file', file);

	const headers: Record<string, string> = {
		Accept: 'application/json',
	};
	if (token) {
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await fetch(`${API_BASE_URL}${endpoint}`, {
		method: 'POST',
		headers,
		body: formData,
	});

	const json = (await response.json()) as ApiResponse<T>;
	if (!response.ok) {
		const firstError = json.errors ? Object.values(json.errors)[0]?.[0] : undefined;
		throw new Error(firstError || json.message || 'Tải tệp lên thất bại');
	}

	return json;
}
