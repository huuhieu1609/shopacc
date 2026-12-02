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
			// Non-JSON response
		}
	}

	if (!response.ok || !json) {
		const firstError = json?.errors ? Object.values(json.errors)[0]?.[0] : undefined;
		throw new Error(
			firstError ||
				json?.message ||
				`Máy chủ trả về lỗi HTTP ${response.status}`,
		);
	}

	return json;
}

/**
 * Resize & optimize large images on the client (<canvas>) before uploading
 * so Vercel serverless payload limits (4.5MB) are never exceeded and pages load fast.
 */
async function compressImageIfNeeded(file: File): Promise<File> {
	if (
		typeof window === 'undefined' ||
		file.type === 'image/gif' ||
		!file.type.startsWith('image/') ||
		file.size <= 180 * 1024
	) {
		return file;
	}

	return new Promise<File>((resolve) => {
		const img = new Image();
		const objectUrl = URL.createObjectURL(file);

		img.onload = () => {
			URL.revokeObjectURL(objectUrl);
			const maxDim = 1280;
			let { width, height } = img;

			if (width > maxDim || height > maxDim) {
				const ratio = Math.min(maxDim / width, maxDim / height);
				width = Math.round(width * ratio);
				height = Math.round(height * ratio);
			}

			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			const ctx = canvas.getContext('2d');
			if (!ctx) {
				resolve(file);
				return;
			}
			ctx.drawImage(img, 0, 0, width, height);

			canvas.toBlob(
				(blob) => {
					if (!blob || blob.size >= file.size) {
						resolve(file);
						return;
					}
					const baseName = file.name.replace(/\.[^.]+$/, '');
					resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
				},
				'image/webp',
				0.84,
			);
		};

		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			resolve(file);
		};

		img.src = objectUrl;
	});
}

export async function apiUploadFile<T = { url: string; path: string }>(
	endpoint: string,
	file: File,
): Promise<ApiResponse<T>> {
	const optimizedFile = await compressImageIfNeeded(file);
	const token = typeof window !== 'undefined' ? localStorage.getItem('shopacc_auth_token') : null;
	const formData = new FormData();
	formData.append('file', optimizedFile);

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

	const rawText = await response.text();
	let json: ApiResponse<T> | null = null;
	if (rawText) {
		try {
			json = JSON.parse(rawText) as ApiResponse<T>;
		} catch {
			// Non-JSON response
		}
	}

	if (!response.ok || !json) {
		const firstError = json?.errors ? Object.values(json.errors)[0]?.[0] : undefined;
		throw new Error(firstError || json?.message || `Tải tệp lên thất bại (HTTP ${response.status})`);
	}

	return json;
}
