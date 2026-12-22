'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { UserLayout } from '../components/core/UserLayout';
import { formatCurrencyVND, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { CLIENT_FALLBACK_TOOLS, fetchToolsList, type ToolDefinition } from '../services/toolService';
import { SkinMergerStudio } from '../components/shop/SkinMergerStudio';

interface SkinRow {
	skin_id: string;
	skin_name: string;
	hero_name: string;
	grade: string;
}

interface RecentToolOrder {
	order_id: string;
	request_id: string;
	tool_key: string;
	tool_name: string;
	charged_amount: number;
	created_at: string;
}

const RECENT_ORDERS_KEY = 'shopacc_recent_tool_orders_v1';

function parseLines(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
}

function isTerminalStatus(data: Record<string, unknown> | null): boolean {
	if (!data) return false;
	if (data.done === true || data.finished === true) return true;
	const s = String(data.status ?? data.trang_thai ?? '').toLowerCase();
	return ['completed', 'complete', 'done', 'success', 'failed', 'error', 'cancelled', 'canceled', 'stopped', 'hoan_thanh', 'da_huy'].includes(s);
}

function maskSensitiveAccount(raw: string): string {
	const parts = raw.split('|');
	if (parts.length <= 1) return raw;
	const user = parts[0];
	const maskedUser = user.length > 4 ? `${user.slice(0, 3)}***${user.slice(-2)}` : `${user.slice(0, 2)}***`;
	return `${maskedUser}|***${parts.length >= 3 ? '|***' : ''}`;
}

function collectResultImages(
	statusData: Record<string, unknown> | null,
	accountsData: Record<string, unknown>[],
): string[] {
	const urls = new Set<string>();
	const scan = (val: unknown) => {
		if (!val) return;
		if (typeof val === 'string') {
			if (/^https?:\/\/.+\.(png|jpe?g|webp|gif)/i.test(val) || /^https?:\/\/.*(image|banner|skin|avatar|upload)/i.test(val)) {
				urls.add(val);
			}
			return;
		}
		if (Array.isArray(val)) {
			val.forEach(scan);
			return;
		}
		if (typeof val === 'object') {
			const obj = val as Record<string, unknown>;
			['image_url', 'image', 'banner_url', 'result_url', 'avatar_url', 'img', 'thumb', 'url'].forEach((k) => {
				if (typeof obj[k] === 'string' && /^https?:\/\//i.test(String(obj[k]))) {
					urls.add(String(obj[k]));
				}
			});
			['images', 'photos', 'skins', 'results', 'data', 'result'].forEach((k) => {
				if (obj[k]) scan(obj[k]);
			});
		}
	};
	scan(statusData);
	scan(accountsData);
	return Array.from(urls);
}

export function ToolWorkspace({ initialToolKey }: { initialToolKey?: string }): JSX.Element {
	const { user, isAuthenticated, refreshUser } = useAuth();
	const toast = useToast();

	const [tools, setTools] = useState<ToolDefinition[]>(CLIENT_FALLBACK_TOOLS);
	const [selectedKey, setSelectedKey] = useState<string>(initialToolKey || CLIENT_FALLBACK_TOOLS[0].tool_key);

	// Shared form states
	const [accountsText, setAccountsText] = useState('');
	const [cardsText, setCardsText] = useState('');
	const [workers, setWorkers] = useState<number>(10);

	// Avatar tool states
	const [assetIds, setAssetIds] = useState<string[]>([]);
	const [assetIdsInput, setAssetIdsInput] = useState('');
	const [uploadingAssets, setUploadingAssets] = useState(false);

	// Skin merge tool states
	const [skins, setSkins] = useState<SkinRow[]>([
		{ skin_id: '15007', skin_name: 'Nakroth Thứ Nguyên Vệ Thần', hero_name: 'Nakroth', grade: 'SSS' },
	]);
	const [optionsJson, setOptionsJson] = useState('{\n  "columns": 5,\n  "show_name": true\n}');

	// Order & polling states
	const [submitting, setSubmitting] = useState(false);
	const [activeOrderId, setActiveOrderId] = useState<string>('');
	const [activeRequestId, setActiveRequestId] = useState<string>('');
	const [orderStatusData, setOrderStatusData] = useState<Record<string, unknown> | null>(null);
	const [orderAccountsData, setOrderAccountsData] = useState<Record<string, unknown>[]>([]);
	const [polling, setPolling] = useState(false);
	const [cancelling, setCancelling] = useState(false);
	const [recentOrders, setRecentOrders] = useState<RecentToolOrder[]>([]);
	const [confirmedInput, setConfirmedInput] = useState(true);
	const [resultFilter, setResultFilter] = useState('');
	const [error, setError] = useState('');

	const txtInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		fetchToolsList().then((list) => {
			if (list.length > 0) {
				setTools(list);
				if (initialToolKey && list.some((t) => t.tool_key === initialToolKey)) {
					setSelectedKey(initialToolKey);
				}
			}
		});
	}, [initialToolKey]);

	useEffect(() => {
		try {
			const raw = localStorage.getItem(RECENT_ORDERS_KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as RecentToolOrder[];
				if (Array.isArray(parsed)) setRecentOrders(parsed);
			}
		} catch {
			// Ignore
		}
	}, []);

	const selectedTool = useMemo(
		() => tools.find((t) => t.tool_key === selectedKey) ?? tools[0],
		[tools, selectedKey],
	);

	const accountLines = useMemo(() => parseLines(accountsText), [accountsText]);
	const cardLines = useMemo(() => parseLines(cardsText), [cardsText]);
	const effectiveAssetIds = useMemo(() => {
		const fromInput = assetIdsInput
			.split(/[,\s\n]+/)
			.map((s) => s.trim())
			.filter(Boolean);
		return Array.from(new Set([...assetIds, ...fromInput]));
	}, [assetIds, assetIdsInput]);

	const unitCount =
		selectedTool?.tool_key === 'ghep-anh-lien-quan'
			? skins.filter((s) => s.skin_id.trim() || s.skin_name.trim()).length
			: accountLines.length;

	const estimatedCost = unitCount * Number(selectedTool?.api_price ?? 0);

	const saveRecentOrder = useCallback((item: RecentToolOrder) => {
		setRecentOrders((prev) => {
			const next = [item, ...prev.filter((x) => x.order_id !== item.order_id)].slice(0, 12);
			try {
				localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next));
			} catch {
				// Ignore
			}
			return next;
		});
	}, []);

	const fetchOrderDetails = useCallback(async (orderId: string) => {
		if (!orderId) return;
		try {
			const [statusRes, accRes] = await Promise.all([
				apiRequest<Record<string, unknown>>(`/tools/order/${encodeURIComponent(orderId)}`),
				apiRequest<unknown>(`/tools/order/account/${encodeURIComponent(orderId)}`).catch(() => ({ data: [] })),
			]);

			const stData = (statusRes.data ?? {}) as Record<string, unknown>;
			setOrderStatusData(stData);

			const rawAccs = accRes.data;
			if (Array.isArray(rawAccs)) {
				setOrderAccountsData(rawAccs as Record<string, unknown>[]);
			} else if (rawAccs && typeof rawAccs === 'object' && Array.isArray((rawAccs as { accounts?: unknown[] }).accounts)) {
				setOrderAccountsData((rawAccs as { accounts: Record<string, unknown>[] }).accounts);
			} else if (Array.isArray(stData.accounts)) {
				setOrderAccountsData(stData.accounts as Record<string, unknown>[]);
			}

			if (isTerminalStatus(stData)) {
				setPolling(false);
			}
		} catch (err) {
			setPolling(false);
			toast.error(err instanceof Error ? err.message : 'Không thể lấy tiến độ đơn');
		}
	}, [toast]);

	useEffect(() => {
		if (!polling || !activeOrderId) return;
		const timer = setInterval(() => {
			void fetchOrderDetails(activeOrderId);
		}, 2500);
		return () => clearInterval(timer);
	}, [polling, activeOrderId, fetchOrderDetails]);

	const handleTxtUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (ev) => {
			const content = String(ev.target?.result ?? '').trim();
			if (!content) return;
			setAccountsText((prev) => (prev.trim() ? `${prev.trim()}\n${content}` : content));
			toast.success(`Đã nạp dữ liệu từ ${file.name}`);
		};
		reader.readAsText(file);
		e.target.value = '';
	};

	const handleUploadAvatarFiles = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		if (!isAuthenticated) {
			toast.error('Vui lòng đăng nhập trước khi tải ảnh avatar');
			return;
		}
		setUploadingAssets(true);
		setError('');
		try {
			const formData = new FormData();
			Array.from(files).forEach((f) => formData.append('images[]', f));
			const token = typeof window !== 'undefined' ? localStorage.getItem('shopacc_auth_token') : null;
			const res = await fetch('/api/tools/tool-avatar/assets', {
				method: 'POST',
				headers: token ? { Authorization: `Bearer ${token}` } : undefined,
				body: formData,
			});
			const json = (await res.json().catch(() => ({}))) as {
				status?: boolean;
				message?: string;
				data?: { asset_ids?: string[]; assets?: { id?: string; asset_id?: string }[] };
			};
			if (!res.ok || json.status === false) {
				throw new Error(json.message || 'Tải ảnh avatar thất bại');
			}
			const ids =
				json.data?.asset_ids ??
				(Array.isArray(json.data?.assets)
					? json.data!.assets.map((a) => String(a.asset_id ?? a.id ?? '')).filter(Boolean)
					: []);
			if (ids.length === 0) {
				throw new Error('Không nhận được asset_ids từ máy chủ Tool');
			}
			setAssetIds((prev) => Array.from(new Set([...prev, ...ids.map(String)])));
			toast.success(`Đã tải lên ${ids.length} ảnh avatar thành công`);
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Tải ảnh avatar thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setUploadingAssets(false);
		}
	};

	const handleCreateOrder = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');

		if (!isAuthenticated || !user) {
			toast.error('Vui lòng đăng nhập để sử dụng Tool');
			return;
		}
		if (!confirmedInput) {
			toast.error('Vui lòng tích xác nhận đã kiểm tra dữ liệu trước khi gửi đơn');
			return;
		}
		if (!selectedTool) return;

		let parsedOptions: Record<string, unknown> | undefined;
		if (selectedTool.tool_key === 'ghep-anh-lien-quan' && optionsJson.trim()) {
			try {
				parsedOptions = JSON.parse(optionsJson) as Record<string, unknown>;
			} catch {
				setError('Options JSON không đúng định dạng JSON hợp lệ');
				return;
			}
		}

		const requestId = `req-${user.id_nguoi_dung}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
		setSubmitting(true);

		try {
			const payload: Record<string, unknown> = {
				tool_id: selectedTool.tool_id,
				tool_key: selectedTool.tool_key,
				workers,
				request_id: requestId,
			};

			if (selectedTool.tool_key === 'ghep-anh-lien-quan') {
				payload.skins = skins.filter((s) => s.skin_id.trim() || s.skin_name.trim());
				if (parsedOptions) payload.options = parsedOptions;
			} else {
				payload.accounts = accountLines;
				if (selectedTool.tool_key === 'tool-avatar') {
					payload.asset_ids = effectiveAssetIds;
				}
				if (selectedTool.tool_key === 'tool-nap-the-garena' && cardLines.length > 0) {
					payload.cards = cardLines;
				}
			}

			const res = await apiRequest<{
				order_id: string | number;
				request_id: string;
				tool_key: string;
				tool_name: string;
				charged_amount: number;
			}>('/tools/order/create', {
				method: 'POST',
				body: JSON.stringify(payload),
			});

			await refreshUser();

			const createdOrderId = String(res.data?.order_id ?? '');
			if (createdOrderId) {
				setActiveOrderId(createdOrderId);
				setActiveRequestId(res.data?.request_id || requestId);
				setOrderStatusData(null);
				setOrderAccountsData([]);
				setPolling(true);
				saveRecentOrder({
					order_id: createdOrderId,
					request_id: res.data?.request_id || requestId,
					tool_key: selectedTool.tool_key,
					tool_name: selectedTool.shortName,
					charged_amount: Number(res.data?.charged_amount ?? estimatedCost),
					created_at: new Date().toLocaleString('vi-VN'),
				});
				void fetchOrderDetails(createdOrderId);
			}
			toast.success(res.message || 'Đã tạo đơn chạy Tool thành công!');
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Khởi tạo đơn Tool thất bại';
			setError(msg);
			toast.error(msg);
		} finally {
			setSubmitting(false);
		}
	};

	const handleCancelOrder = async (fast = false) => {
		if (!activeOrderId) return;
		setCancelling(true);
		try {
			const endpoint = fast
				? `/tools/order/cancel/fast/${encodeURIComponent(activeOrderId)}`
				: `/tools/order/cancel/${encodeURIComponent(activeOrderId)}`;
			const res = await apiRequest(endpoint, { method: fast ? 'GET' : 'POST' });
			toast.success(res.message || 'Đã gửi lệnh dừng đơn');
			void fetchOrderDetails(activeOrderId);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Dừng đơn thất bại');
		} finally {
			setCancelling(false);
		}
	};

	const handleCopyResults = async () => {
		const text =
			orderAccountsData.length > 0
				? orderAccountsData.map((item) => JSON.stringify(item)).join('\n')
				: JSON.stringify(orderStatusData ?? {}, null, 2);
		try {
			await navigator.clipboard.writeText(text);
			toast.success('Đã sao chép kết quả vào clipboard');
		} catch {
			toast.error('Không thể sao chép tự động');
		}
	};

	const handleDownloadResults = () => {
		const text =
			orderAccountsData.length > 0
				? orderAccountsData.map((item) => JSON.stringify(item)).join('\n')
				: JSON.stringify(orderStatusData ?? {}, null, 2);
		const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `ket-qua-${selectedTool?.tool_key || 'tool'}-${activeOrderId || Date.now()}.txt`;
		a.click();
		URL.revokeObjectURL(url);
	};

	const totalItems = Number(orderStatusData?.total ?? orderStatusData?.total_accounts ?? unitCount ?? 0);
	const doneItems = Number(
		orderStatusData?.processed ??
			orderStatusData?.completed ??
			(Number(orderStatusData?.success ?? 0) + Number(orderStatusData?.failed ?? 0)),
	);
	const progressPct = totalItems > 0 ? Math.min(100, Math.round((doneItems / totalItems) * 100)) : 0;
	const resultImages = useMemo(
		() => collectResultImages(orderStatusData, orderAccountsData),
		[orderStatusData, orderAccountsData],
	);
	const filteredAccountResults = useMemo(() => {
		const q = resultFilter.trim().toLowerCase();
		if (!q) return orderAccountsData;
		return orderAccountsData.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
	}, [orderAccountsData, resultFilter]);

	return (
		<UserLayout>
			<div className="page-container">
				<div
					className="page-card"
					style={{
						borderTop: '4px solid var(--primary)',
						marginBottom: '20px',
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
						flexWrap: 'wrap',
						gap: '12px',
					}}
				>
					<div>
						<h1 className="page-title" style={{ marginBottom: '4px' }}>
							Hệ Thống Tool Liên Quân Tự Động
						</h1>
						<p className="page-subtitle" style={{ marginBottom: 0 }}>
							Kết nối trực tiếp API xử lý đa luồng siêu tốc • Thanh toán bằng số dư ví ShopAcc
						</p>
					</div>
					<div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
						{isAuthenticated && user ? (
							<div
								style={{
									padding: '8px 14px',
									borderRadius: '10px',
									background: '#ecfdf5',
									border: '1px solid #a7f3d0',
									color: '#065f46',
									fontWeight: 800,
									fontSize: '0.88rem',
								}}
							>
								Số dư ví: {formatCurrencyVND(user.so_du)}
							</div>
						) : (
							<Link
								href="/login"
								style={{
									padding: '9px 16px',
									borderRadius: '10px',
									background: 'var(--gradient-primary)',
									color: '#fff',
									fontWeight: 700,
									textDecoration: 'none',
									fontSize: '0.86rem',
								}}
							>
								Đăng nhập để dùng Tool
							</Link>
						)}
						<Link
							href="/nap-tien"
							style={{
								padding: '8px 14px',
								borderRadius: '10px',
								border: '1.5px solid var(--primary)',
								background: '#fffaf5',
								color: 'var(--primary-dark)',
								fontWeight: 700,
								textDecoration: 'none',
								fontSize: '0.86rem',
							}}
						>
							+ Nạp tiền
						</Link>
					</div>
				</div>

				<div className="tool-workspace-grid">
					{/* Danh sách 10 Tool */}
					<div className="page-card" style={{ padding: '16px' }}>
						<div style={{ fontWeight: 800, fontSize: '0.96rem', color: 'var(--text)', marginBottom: '12px' }}>
							Chọn công cụ ({tools.length})
						</div>
						<div className="tool-sidebar-list">
							{tools.map((tool) => {
								const active = tool.tool_key === selectedTool?.tool_key;
								return (
									<button
										key={tool.tool_key}
										type="button"
										onClick={() => {
											setSelectedKey(tool.tool_key);
											setError('');
										}}
										className={`tool-select-btn ${active ? 'active' : ''}`}
									>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
											<span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--primary-dark)' }}>
												#{tool.tool_id} • {tool.server}
											</span>
											<span style={{ fontSize: '0.76rem', fontWeight: 900, color: '#e11d48' }}>
												{tool.api_price > 0
													? `${tool.api_price.toLocaleString('vi-VN')}đ/${tool.unit_label === 'Skin' ? 'skin' : 'acc'}`
													: 'Miễn phí'}
											</span>
										</div>
										<div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text)' }}>
											{tool.shortName}
										</div>
										<div style={{ fontSize: '0.75rem', color: 'var(--text-light)', lineHeight: 1.35 }}>
											{tool.description}
										</div>
									</button>
								);
							})}
						</div>
					</div>

					{/* Khu vực chạy Tool & Kết quả */}
					<div style={{ display: 'flex', flexDirection: 'column', gap: '18px', minWidth: 0 }}>
						{selectedTool?.tool_key === 'ghep-anh-lien-quan' ? (
							<SkinMergerStudio
								apiPrice={selectedTool.api_price}
								onOrderCreated={(orderId, requestId) => {
									setActiveOrderId(orderId);
									setActiveRequestId(requestId);
									setPolling(true);
									saveRecentOrder({
										order_id: orderId,
										request_id: requestId,
										tool_key: selectedTool.tool_key,
										tool_name: selectedTool.shortName,
										charged_amount: 0,
										created_at: new Date().toLocaleString('vi-VN'),
									});
									void fetchOrderDetails(orderId);
								}}
							/>
						) : selectedTool && (
							<div className="page-card" style={{ borderTop: '4px solid var(--primary)' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
									<div>
										<div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary-dark)' }}>
											MÃ TOOL: {selectedTool.tool_key} (#{selectedTool.tool_id})
										</div>
										<h2 style={{ margin: '2px 0 6px', fontSize: '1.22rem', fontWeight: 800, color: 'var(--text)' }}>
											{selectedTool.name}
										</h2>
										<p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-light)' }}>
											{selectedTool.description}
										</p>
									</div>
									<div
										style={{
											padding: '8px 14px',
											borderRadius: '10px',
											background: '#fff4e6',
											border: '1px solid var(--border)',
											textAlign: 'right',
										}}
									>
										<div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-light)' }}>Đơn giá</div>
										<div style={{ fontSize: '1rem', fontWeight: 900, color: '#e11d48' }}>
											{selectedTool.api_price > 0
												? `${selectedTool.api_price.toLocaleString('vi-VN')}đ / ${selectedTool.unit_label}`
												: '0đ (Miễn phí)'}
										</div>
									</div>
								</div>

								{error && (
									<div
										style={{
											background: '#fef2f2',
											border: '1px solid #fecaca',
											color: '#b91c1c',
											padding: '10px 14px',
											borderRadius: '10px',
											marginBottom: '14px',
											fontSize: '0.86rem',
											fontWeight: 600,
										}}
									>
										{error}
									</div>
								)}

								<form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
									{/* Upload Avatar Assets cho tool-avatar */}
									{selectedTool.tool_key === 'tool-avatar' && (
										<div style={{ background: '#fffaf5', border: '1px solid var(--border)', borderRadius: '12px', padding: '14px' }}>
											<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
												<label style={{ fontWeight: 800, fontSize: '0.85rem' }}>
													1. Tải ảnh Avatar lên trước (asset_ids*)
												</label>
												<label
													style={{
														padding: '6px 12px',
														borderRadius: '8px',
														border: '1px solid var(--primary)',
														background: '#fff4e6',
														color: 'var(--primary-dark)',
														fontWeight: 700,
														fontSize: '0.8rem',
														cursor: uploadingAssets ? 'not-allowed' : 'pointer',
													}}
												>
													{uploadingAssets ? 'Đang tải ảnh...' : '+ Chọn nhiều ảnh Avatar'}
													<input
														type="file"
														accept="image/*"
														multiple
														disabled={uploadingAssets}
														onChange={(e) => {
															void handleUploadAvatarFiles(e.target.files);
															e.target.value = '';
														}}
														style={{ display: 'none' }}
													/>
												</label>
											</div>
											<input
												type="text"
												placeholder="Hoặc dán asset_ids cách nhau bởi dấu phẩy..."
												value={assetIdsInput}
												onChange={(e) => setAssetIdsInput(e.target.value)}
												style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
											/>
											{effectiveAssetIds.length > 0 && (
												<div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#065f46', fontWeight: 700 }}>
													Đã sẵn sàng {effectiveAssetIds.length} asset_id: {effectiveAssetIds.join(', ')}
												</div>
											)}
										</div>
									)}

									{/* Form Ghép Ảnh Liên Quân */}
									{selectedTool.tool_key === 'ghep-anh-lien-quan' ? (
										<>
											<div>
												<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
													<label style={{ fontWeight: 800, fontSize: '0.85rem' }}>
														Danh sách Skin muốn ghép ({skins.length})
													</label>
													<button
														type="button"
														onClick={() =>
															setSkins((prev) => [
																...prev,
																{ skin_id: '', skin_name: '', hero_name: '', grade: 'SS' },
															])
														}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															border: '1px solid var(--primary)',
															background: '#fffaf5',
															color: 'var(--primary-dark)',
															fontWeight: 700,
															fontSize: '0.8rem',
															cursor: 'pointer',
														}}
													>
														+ Thêm Skin
													</button>
												</div>
												<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
													{skins.map((sk, idx) => (
														<div key={idx} className="tool-skin-row">
															<input
																type="text"
																placeholder="skin_id"
																value={sk.skin_id}
																onChange={(e) =>
																	setSkins((prev) =>
																		prev.map((x, i) => (i === idx ? { ...x, skin_id: e.target.value } : x)),
																	)
																}
																style={{ padding: '8px 10px', borderRadius: '8px', border: '1.5px solid var(--border)', minWidth: 0 }}
															/>
															<input
																type="text"
																placeholder="Tên Skin"
																value={sk.skin_name}
																onChange={(e) =>
																	setSkins((prev) =>
																		prev.map((x, i) => (i === idx ? { ...x, skin_name: e.target.value } : x)),
																	)
																}
																style={{ padding: '8px 10px', borderRadius: '8px', border: '1.5px solid var(--border)', minWidth: 0 }}
															/>
															<input
																type="text"
																placeholder="Tên Tướng"
																value={sk.hero_name}
																onChange={(e) =>
																	setSkins((prev) =>
																		prev.map((x, i) => (i === idx ? { ...x, hero_name: e.target.value } : x)),
																	)
																}
																style={{ padding: '8px 10px', borderRadius: '8px', border: '1.5px solid var(--border)', minWidth: 0 }}
															/>
															<input
																type="text"
																placeholder="Bậc (SSS/SS)"
																value={sk.grade}
																onChange={(e) =>
																	setSkins((prev) =>
																		prev.map((x, i) => (i === idx ? { ...x, grade: e.target.value } : x)),
																	)
																}
																style={{ padding: '8px 10px', borderRadius: '8px', border: '1.5px solid var(--border)', minWidth: 0 }}
															/>
															<button
																type="button"
																onClick={() => setSkins((prev) => prev.filter((_, i) => i !== idx))}
																style={{
																	padding: '8px 10px',
																	borderRadius: '8px',
																	border: '1px solid #fecaca',
																	background: '#fef2f2',
																	color: '#b91c1c',
																	fontWeight: 700,
																	cursor: 'pointer',
																}}
															>
																✕
															</button>
														</div>
													))}
												</div>
											</div>
											<div>
												<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
													Tùy chọn ghép ảnh (options JSON)
												</label>
												<textarea
													rows={3}
													value={optionsJson}
													onChange={(e) => setOptionsJson(e.target.value)}
													style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid var(--border)', fontFamily: 'monospace', fontSize: '0.85rem', boxSizing: 'border-box' }}
												/>
											</div>
										</>
									) : (
										<>
											<div>
												<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
													<label style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--text)' }}>
														Danh sách tài khoản ({accountLines.length} dòng) — mỗi dòng 1 acc{' '}
														{selectedTool.tool_key === 'tool-nap-the-garena'
															? '(user|pass hoặc user|pass|ma_the)'
															: '(taikhoan|matkhau)'}
													</label>
													<input
														ref={txtInputRef}
														type="file"
														accept=".txt,text/plain"
														onChange={handleTxtUpload}
														style={{ display: 'none' }}
													/>
													<button
														type="button"
														onClick={() => txtInputRef.current?.click()}
														style={{
															padding: '6px 12px',
															borderRadius: '8px',
															border: '1px solid var(--border)',
															background: '#fffaf5',
															fontWeight: 700,
															fontSize: '0.8rem',
															cursor: 'pointer',
														}}
													>
														Chọn file .TXT
													</button>
												</div>
												<textarea
													rows={6}
													required
													placeholder={
														selectedTool.tool_key === 'tool-nap-the-garena'
															? 'acc1|pass1|mathe1\nacc2|pass2|mathe2'
															: 'taikhoan1|matkhau1\ntaikhoan2|matkhau2'
													}
													value={accountsText}
													onChange={(e) => setAccountsText(e.target.value)}
													style={{
														width: '100%',
														padding: '12px',
														borderRadius: '10px',
														border: '1.5px solid var(--border)',
														fontFamily: 'monospace',
														fontSize: '0.88rem',
														boxSizing: 'border-box',
													}}
												/>
											</div>

											{selectedTool.tool_key === 'tool-nap-the-garena' && (
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
														Danh sách mã thẻ Garena rời (nếu không gộp |ma_the ở trên — ghép 1-1 theo thứ tự dòng)
													</label>
													<textarea
														rows={4}
														placeholder={'1234567890123456\n9876543210987654'}
														value={cardsText}
														onChange={(e) => setCardsText(e.target.value)}
														style={{
															width: '100%',
															padding: '10px 12px',
															borderRadius: '10px',
															border: '1.5px solid var(--border)',
															fontFamily: 'monospace',
															fontSize: '0.88rem',
															boxSizing: 'border-box',
														}}
													/>
												</div>
											)}

											<div className="admin-grid-2">
												<div>
													<label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '5px' }}>
														Số luồng chạy (workers: 1 - 50)
													</label>
													<input
														type="number"
														min={1}
														max={50}
														value={workers}
														onChange={(e) => setWorkers(Math.min(50, Math.max(1, Number(e.target.value) || 10)))}
														style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid var(--border)', boxSizing: 'border-box' }}
													/>
												</div>
												<div
													style={{
														padding: '10px 14px',
														borderRadius: '10px',
														background: '#fff8f1',
														border: '1px solid var(--border)',
														display: 'flex',
														flexDirection: 'column',
														justifyContent: 'center',
													}}
												>
													<div style={{ fontSize: '0.76rem', color: 'var(--text-light)', fontWeight: 700 }}>
														Tạm tính chi phí ({unitCount} {selectedTool.unit_label.toLowerCase()})
													</div>
													<div style={{ fontSize: '1.08rem', fontWeight: 900, color: 'var(--primary-dark)' }}>
														{formatCurrencyVND(estimatedCost)}
													</div>
												</div>
											</div>
										</>
									)}

									<label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)', cursor: 'pointer' }}>
										<input
											type="checkbox"
											checked={confirmedInput}
											onChange={(e) => setConfirmedInput(e.target.checked)}
										/>
										<span>Tôi xác nhận đã kiểm tra kỹ danh sách tài khoản / dữ liệu đầu vào trước khi chạy Tool</span>
									</label>

									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
										<div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
											Hệ thống tự động cập nhật tiến độ mỗi 2–3 giây sau khi khởi tạo.
										</div>
										<button
											type="submit"
											disabled={submitting || !isAuthenticated}
											style={{
												padding: '11px 24px',
												borderRadius: '10px',
												border: 'none',
												background: 'var(--gradient-primary)',
												color: '#fff',
												fontWeight: 800,
												fontSize: '0.94rem',
												cursor: submitting || !isAuthenticated ? 'not-allowed' : 'pointer',
												opacity: !isAuthenticated ? 0.6 : 1,
												boxShadow: '0 4px 14px var(--shadow-lg)',
											}}
										>
											{submitting
												? 'Đang gửi đơn...'
												: !isAuthenticated
													? 'Đăng nhập để chạy Tool'
													: `Chạy Tool Ngay (${formatCurrencyVND(estimatedCost)})`}
										</button>
									</div>
								</form>
							</div>
						)}

						{/* Khung theo dõi tiến độ & kết quả Realtime */}
						{activeOrderId && (
							<div className="page-card" style={{ borderTop: '4px solid #10b981' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
									<div>
										<h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
											Tiến độ đơn #{activeOrderId}
										</h3>
										{activeRequestId && (
											<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>
												Request ID: {activeRequestId}
											</div>
										)}
									</div>
									<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
										<button
											type="button"
											onClick={() => void fetchOrderDetails(activeOrderId)}
											style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
										>
											Làm mới
										</button>
										{polling && (
											<>
												<button
													type="button"
													disabled={cancelling}
													onClick={() => void handleCancelOrder(false)}
													style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
												>
													Dừng đơn
												</button>
												<button
													type="button"
													disabled={cancelling}
													onClick={() => void handleCancelOrder(true)}
													style={{ padding: '7px 12px', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
												>
													Dừng khẩn cấp
												</button>
											</>
										)}
										<button
											type="button"
											onClick={handleCopyResults}
											style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #0284c7', background: '#f0f9ff', color: '#0369a1', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
										>
											Sao chép
										</button>
										<button
											type="button"
											onClick={handleDownloadResults}
											style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #10b981', background: '#ecfdf5', color: '#065f46', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
										>
											Tải .TXT
										</button>
									</div>
								</div>

								{/* Progress bar */}
								<div style={{ marginBottom: '14px' }}>
									<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
										<span>
											Trạng thái:{' '}
											<strong style={{ color: 'var(--primary-dark)' }}>
												{String(orderStatusData?.status ?? (polling ? 'Đang xử lý...' : 'Đã gửi'))}
											</strong>
										</span>
										<span>
											{doneItems} / {totalItems} ({progressPct}%)
										</span>
									</div>
									<div style={{ width: '100%', height: '10px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
										<div
											style={{
												width: `${progressPct}%`,
												height: '100%',
												background: 'var(--gradient-primary)',
												transition: 'width 0.3s ease',
											}}
										/>
									</div>
								</div>

								{/* Hiển thị ngay hình ảnh kết quả nếu API trả về */}
								{resultImages.length > 0 && (
									<div style={{ marginBottom: '16px' }}>
										<div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text)', marginBottom: '8px' }}>
											Hình ảnh kết quả ({resultImages.length})
										</div>
										<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
											{resultImages.map((imgUrl, idx) => (
												<div
													key={idx}
													style={{
														borderRadius: '12px',
														border: '1.5px solid var(--border)',
														background: '#f8fafc',
														overflow: 'hidden',
													}}
												>
													<a href={imgUrl} target="_blank" rel="noreferrer">
														<img
															src={imgUrl}
															alt={`Kết quả ${idx + 1}`}
															style={{ width: '100%', maxHeight: '240px', objectFit: 'cover', display: 'block' }}
														/>
													</a>
													<div style={{ padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
														<span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-light)' }}>
															Ảnh #{idx + 1}
														</span>
														<a
															href={imgUrl}
															target="_blank"
															rel="noreferrer"
															download={`ket-qua-${idx + 1}.png`}
															style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary-dark)', textDecoration: 'none' }}
														>
															Mở / Tải ảnh ↗
														</a>
													</div>
												</div>
											))}
										</div>
									</div>
								)}

								{orderAccountsData.length > 0 ? (
									<>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
											<span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-light)' }}>
												Hiển thị {filteredAccountResults.length} / {orderAccountsData.length} kết quả
											</span>
											<input
												type="text"
												placeholder="Lọc nhanh tên skin, trạng thái..."
												value={resultFilter}
												onChange={(e) => setResultFilter(e.target.value)}
												style={{
													padding: '6px 10px',
													borderRadius: '8px',
													border: '1.5px solid var(--border)',
													fontSize: '0.82rem',
													minWidth: '220px',
												}}
											/>
										</div>
										<div className="data-table-wrap" style={{ maxHeight: '360px', overflowY: 'auto' }}>
											<table className="data-table">
												<thead>
													<tr>
														<th>#</th>
														<th>Tài khoản</th>
														<th>Trạng thái</th>
														<th>Kết quả chi tiết</th>
													</tr>
												</thead>
												<tbody>
													{filteredAccountResults.map((row, idx) => {
														const rawAccount = String(row.account ?? row.username ?? row.skin_name ?? `#${idx + 1}`);
														const displayAccount = rawAccount.includes('|') ? maskSensitiveAccount(rawAccount) : rawAccount;
														return (
															<tr key={idx}>
																<td>{idx + 1}</td>
																<td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
																	{displayAccount}
																</td>
																<td>
																	<span className={`status-pill ${String(row.status).toLowerCase().includes('fail') || String(row.status).toLowerCase().includes('err') || String(row.status).toLowerCase().includes('ban') ? 'danger' : 'success'}`}>
																		{String(row.status ?? 'ok')}
																	</span>
																</td>
																<td style={{ fontSize: '0.8rem', wordBreak: 'break-word' }}>
																	{row.image_url ? (
																		<a href={String(row.image_url)} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontWeight: 700 }}>
																			Xem ảnh kết quả →
																		</a>
																	) : (
																		<pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
																			{typeof row.result === 'string'
																				? row.result
																				: JSON.stringify(row.result ?? row.message ?? row, null, 2)}
																		</pre>
																	)}
																</td>
															</tr>
														);
													})}
												</tbody>
											</table>
										</div>
									</>
								) : (
									<pre
										style={{
											background: '#fffaf5',
											border: '1px solid var(--border)',
											borderRadius: '10px',
											padding: '12px',
											fontSize: '0.8rem',
											maxHeight: '260px',
											overflow: 'auto',
											margin: 0,
										}}
									>
										{JSON.stringify(orderStatusData ?? { message: 'Đang chờ kết quả từ máy chủ Tool...' }, null, 2)}
									</pre>
								)}
							</div>
						)}

						{/* Lịch sử đơn Tool gần đây */}
						{recentOrders.length > 0 && (
							<div className="page-card">
								<h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 800 }}>
									Đơn Tool vừa chạy gần đây
								</h3>
								<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
									{recentOrders.map((o) => (
										<div
											key={o.order_id}
											style={{
												display: 'flex',
												justifyContent: 'space-between',
												alignItems: 'center',
												flexWrap: 'wrap',
												gap: '8px',
												padding: '10px 12px',
												borderRadius: '10px',
												border: '1px solid var(--border)',
												background: '#fffcf9',
											}}
										>
											<div>
												<strong style={{ color: 'var(--primary-dark)' }}>#{o.order_id}</strong> •{' '}
												<strong>{o.tool_name}</strong>
												<div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>
													{o.created_at} • {formatCurrencyVND(o.charged_amount)}
												</div>
											</div>
											<button
												type="button"
												onClick={() => {
													setActiveOrderId(o.order_id);
													setActiveRequestId(o.request_id);
													setPolling(true);
													void fetchOrderDetails(o.order_id);
												}}
												style={{
													padding: '6px 12px',
													borderRadius: '8px',
													border: '1px solid var(--primary)',
													background: '#fff',
													color: 'var(--primary-dark)',
													fontWeight: 700,
													fontSize: '0.8rem',
													cursor: 'pointer',
												}}
											>
												Xem kết quả
											</button>
										</div>
									))}
								</div>
							</div>
						)}
					</div>
				</div>
			</div>
		</UserLayout>
	);
}
