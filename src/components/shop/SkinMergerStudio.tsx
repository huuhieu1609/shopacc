'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../services/api';

export interface StudioSkinItem {
	id: string;
	skin_id: string;
	skin_name: string;
	hero_name: string;
	grade: string;
	image_url?: string;
	crop_x?: number; // 0-100 (%)
	crop_y?: number; // 0-100 (%)
}

interface SkinMergerStudioProps {
	apiPrice: number;
	onOrderCreated?: (orderId: string, requestId: string) => void;
}

const GRADE_COLORS: Record<string, { bg: string; text: string }> = {
	SSS: { bg: '#ef4444', text: '#ffffff' },
	SS: { bg: '#f59e0b', text: '#111827' },
	'S+': { bg: '#8b5cf6', text: '#ffffff' },
	S: { bg: '#3b82f6', text: '#ffffff' },
	A: { bg: '#10b981', text: '#ffffff' },
	HH: { bg: '#ec4899', text: '#ffffff' },
};

function readFileAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result ?? ''));
		reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
		reader.readAsDataURL(file);
	});
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('Failed to load image'));
		img.src = src;
	});
}

export function SkinMergerStudio({ apiPrice, onOrderCreated }: SkinMergerStudioProps): JSX.Element {
	const { user, isAuthenticated, refreshUser } = useAuth();
	const toast = useToast();

	// Top bar controls
	const [accMode, setAccMode] = useState<'ACC LOG' | 'ACC REG'>('ACC LOG');
	const [brightness, setBrightness] = useState<number>(100);
	const [activeTab, setActiveTab] = useState<'preview' | 'list'>('preview');
	const [zoomMode, setZoomMode] = useState<'fit' | 'scroll'>('fit');
	const [statusText, setStatusText] = useState('Sẵn sàng - Nhập tài khoản hoặc thêm skin để bắt đầu');

	// Step 1: Account / Text Check
	const [checkInput, setCheckInput] = useState('');
	const [checking, setChecking] = useState(false);

	// Step 2: Profile image
	const [profileImgUrl, setProfileImgUrl] = useState('');
	const [avatarCaption, setAvatarCaption] = useState('');
	const [showLargeProfile, setShowLargeProfile] = useState(true);

	// Step 3: VIP & Items
	const [enableVip, setEnableVip] = useState(false);
	const [vipLevel, setVipLevel] = useState('VIP 8');
	const [enableRename, setEnableRename] = useState(false);
	const [renameCount, setRenameCount] = useState(0);
	const [enableGiayS, setEnableGiayS] = useState(false);
	const [giaySCount, setGiaySCount] = useState(0);
	const [enableTuyetSac, setEnableTuyetSac] = useState(false);
	const [tuyetSacCount, setTuyetSacCount] = useState(0);
	const [enableQuanHuy, setEnableQuanHuy] = useState(false);
	const [quanHuyCount, setQuanHuyCount] = useState(0);

	// Step 3B: Winrate vertical image
	const [winrateImgUrl, setWinrateImgUrl] = useState('');

	// Step 4: Layout counts
	const [heroCount, setHeroCount] = useState<number>(0);
	const [skinCount, setSkinCount] = useState<number>(0);
	const [columns, setColumns] = useState<number>(6);
	const [rows, setRows] = useState<number>(4);

	// Step 5: Borders & background
	const [outerBorderWidth, setOuterBorderWidth] = useState<number>(4);
	const [outerBorderColor, setOuterBorderColor] = useState<string>('#38bdf8');
	const [rowBorderWidth, setRowBorderWidth] = useState<number>(2);
	const [rowBorderColor, setRowBorderColor] = useState<string>('#38bdf8');
	const [bgColor, setBgColor] = useState<string>('#0f172a');

	// Skins list & drag-drop / edit
	const [skins, setSkins] = useState<StudioSkinItem[]>([]);
	const [dragIdx, setDragIdx] = useState<number | null>(null);
	const [editingSkin, setEditingSkin] = useState<StudioSkinItem | null>(null);
	const [manualSkinName, setManualSkinName] = useState('');
	const [manualHeroName, setManualHeroName] = useState('');
	const [manualGrade, setManualGrade] = useState('SS');
	const [manualImgUrl, setManualImgUrl] = useState('');

	// Export / Save
	const [exporting, setExporting] = useState(false);
	const [renderTick, setRenderTick] = useState(0);

	const profileInputRef = useRef<HTMLInputElement>(null);
	const winrateInputRef = useRef<HTMLInputElement>(null);
	const skinFilesInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		setSkinCount(skins.length);
	}, [skins.length]);

	const handleResetAll = () => {
		setCheckInput('');
		setProfileImgUrl('');
		setAvatarCaption('');
		setWinrateImgUrl('');
		setSkins([]);
		setHeroCount(0);
		setSkinCount(0);
		setEnableVip(false);
		setEnableRename(false);
		setEnableGiayS(false);
		setEnableTuyetSac(false);
		setEnableQuanHuy(false);
		setStatusText('Đã làm mới toàn bộ studio');
	};

	const parseSkinsFromText = (rawText: string): StudioSkinItem[] => {
		const lines = rawText
			.split(/\r?\n|[,;]+/)
			.map((l) => l.trim())
			.filter(Boolean);
		return lines.map((line, i) => {
			// Support "Hero - Skin [SSS]" or "Skin name"
			const gradeMatch = line.match(/\b(SSS|SS|S\+|S|A|HH)\b/i);
			const grade = gradeMatch ? gradeMatch[1].toUpperCase() : 'SS';
			const cleaned = line.replace(/\[(SSS|SS|S\+|S|A|HH)\]/gi, '').trim();
			const parts = cleaned.split(/\s*[-–|]\s*/);
			const hero_name = parts.length >= 2 ? parts[0].trim() : 'Liên Quân';
			const skin_name = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : cleaned;
			return {
				id: `sk-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
				skin_id: String(15000 + i),
				skin_name,
				hero_name,
				grade,
				crop_x: 50,
				crop_y: 25,
			};
		});
	};

	const handleCheckAndMerge = async () => {
		const raw = checkInput.trim();
		if (!raw) {
			toast.error('Vui lòng nhập TàiKhoan|MậtKhẩu hoặc dán danh sách tên Skin');
			return;
		}

		// Detect if single-line user|pass account format
		const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		const looksLikeAccount = lines.length === 1 && /^[^|\s]+\|[^|\s]+/.test(lines[0]);

		if (!looksLikeAccount) {
			const parsed = parseSkinsFromText(raw);
			setSkins((prev) => [...prev, ...parsed]);
			setStatusText(`Đã nạp ${parsed.length} skin từ văn bản check`);
			toast.success(`Đã thêm ${parsed.length} skin vào bố cục ghép ảnh`);
			return;
		}

		if (!isAuthenticated) {
			toast.error('Vui lòng đăng nhập để chạy Check Tài Khoản qua API');
			return;
		}

		setChecking(true);
		setStatusText('Đang gọi API kiểm tra skin tài khoản...');
		try {
			const reqId = `ghep-check-${user?.id_nguoi_dung || 0}-${Date.now()}`;
			const createRes = await apiRequest<{ order_id: string | number; request_id: string }>(
				'/tools/order/create',
				{
					method: 'POST',
					body: JSON.stringify({
						tool_key: 'tool-check-ten-skin',
						accounts: [lines[0]],
						workers: 5,
						request_id: reqId,
					}),
				},
			);
			await refreshUser();

			const orderId = String(createRes.data?.order_id ?? '');
			if (!orderId) {
				throw new Error('Không nhận được mã đơn từ máy chủ Tool');
			}

			// Poll up to 12 times (every 2.5s)
			let foundText = '';
			for (let attempt = 0; attempt < 12; attempt++) {
				await new Promise((r) => setTimeout(r, 2500));
				const stRes = await apiRequest<Record<string, unknown>>(`/tools/order/${encodeURIComponent(orderId)}`);
				const st = stRes.data ?? {};
				const accRes = await apiRequest<unknown>(`/tools/order/account/${encodeURIComponent(orderId)}`).catch(
					() => ({ data: [] }),
				);
				const list = Array.isArray(accRes.data) ? (accRes.data as Record<string, unknown>[]) : [];
				if (list.length > 0) {
					const first = list[0];
					foundText = String(first.result ?? first.skins ?? first.message ?? '');
				}
				const statusStr = String(st.status ?? '').toLowerCase();
				if (['completed', 'done', 'success', 'failed', 'error', 'cancelled'].includes(statusStr)) {
					break;
				}
			}

			if (foundText.trim()) {
				const parsed = parseSkinsFromText(foundText);
				setSkins((prev) => [...prev, ...parsed]);
				setStatusText(`Đã check xong: nạp ${parsed.length} skin từ đơn #${orderId}`);
				toast.success(`Check thành công ${parsed.length} skin!`);
			} else {
				setStatusText(`Đã gửi đơn check #${orderId} — kiểm tra kết quả ở lịch sử`);
				toast.info(`Đã tạo đơn check #${orderId}, vui lòng kiểm tra thêm ở lịch sử`);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Check tài khoản thất bại';
			setStatusText(msg);
			toast.error(msg);
		} finally {
			setChecking(false);
		}
	};

	const handleUploadLocalSkinImages = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const added: StudioSkinItem[] = [];
		for (let i = 0; i < files.length; i++) {
			const file = files[i];
			const dataUrl = await readFileAsDataUrl(file);
			const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
			added.push({
				id: `img-${Date.now()}-${i}`,
				skin_id: String(16000 + skins.length + i),
				skin_name: cleanName || `Skin #${skins.length + i + 1}`,
				hero_name: 'Liên Quân',
				grade: 'SS',
				image_url: dataUrl,
				crop_x: 50,
				crop_y: 25,
			});
		}
		setSkins((prev) => [...prev, ...added]);
		setStatusText(`Đã thêm ${added.length} ảnh skin vào lưới`);
		toast.success(`Đã thêm ${added.length} ảnh skin`);
	};

	const handleAddManualSkin = () => {
		if (!manualSkinName.trim()) {
			toast.error('Vui lòng nhập tên Skin');
			return;
		}
		setSkins((prev) => [
			...prev,
			{
				id: `man-${Date.now()}`,
				skin_id: String(17000 + prev.length),
				skin_name: manualSkinName.trim(),
				hero_name: manualHeroName.trim() || 'Liên Quân',
				grade: manualGrade,
				image_url: manualImgUrl.trim() || undefined,
				crop_x: 50,
				crop_y: 25,
			},
		]);
		setManualSkinName('');
		setManualHeroName('');
		setManualImgUrl('');
		setStatusText('Đã thêm 1 skin thủ công vào bố cục');
	};

	const handleDropOnSkin = (targetIdx: number) => {
		if (dragIdx === null || dragIdx === targetIdx) return;
		setSkins((prev) => {
			const next = [...prev];
			const [moved] = next.splice(dragIdx, 1);
			next.splice(targetIdx, 0, moved);
			return next;
		});
		setDragIdx(null);
	};

	const moveSkin = (idx: number, dir: -1 | 1) => {
		const target = idx + dir;
		if (target < 0 || target >= skins.length) return;
		setSkins((prev) => {
			const next = [...prev];
			[next[idx], next[target]] = [next[target], next[idx]];
			return next;
		});
	};

	const drawBannerToCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
		const cols = Math.max(1, columns);
		const visibleRows = Math.max(1, rows);
		const cardW = 160;
		const cardH = 224;
		const gap = 8;
		const pad = 20;
		const headerH = showLargeProfile || profileImgUrl || winrateImgUrl ? 210 : 96;

		const gridW = cols * cardW + (cols - 1) * gap;
		const canvasW = Math.max(960, gridW + pad * 2 + outerBorderWidth * 2);
		const actualRows = Math.max(visibleRows, Math.ceil(Math.max(1, skins.length) / cols));
		const gridH = actualRows * cardH + (actualRows - 1) * gap;
		const canvasH = outerBorderWidth * 2 + pad * 2 + headerH + gridH + 24;

		const canvas = document.createElement('canvas');
		canvas.width = canvasW;
		canvas.height = canvasH;
		const ctx = canvas.getContext('2d')!;

		// Background + brightness
		ctx.fillStyle = bgColor;
		ctx.fillRect(0, 0, canvasW, canvasH);
		ctx.filter = `brightness(${brightness}%)`;

		// Outer border
		if (outerBorderWidth > 0) {
			ctx.strokeStyle = outerBorderColor;
			ctx.lineWidth = outerBorderWidth * 2;
			ctx.strokeRect(outerBorderWidth, outerBorderWidth, canvasW - outerBorderWidth * 2, canvasH - outerBorderWidth * 2);
		}

		const startX = outerBorderWidth + pad;
		const startY = outerBorderWidth + pad;

		// Top Banner Header Box
		ctx.fillStyle = 'rgba(255,255,255,0.06)';
		ctx.fillRect(startX, startY, canvasW - (outerBorderWidth + pad) * 2, headerH - 14);

		// Profile image
		let textOffsetX = startX + 16;
		if (profileImgUrl) {
			try {
				const pImg = await loadImageElement(profileImgUrl);
				const boxSize = showLargeProfile ? 148 : 96;
				ctx.drawImage(pImg, startX + 16, startY + 14, boxSize, boxSize);
				ctx.strokeStyle = outerBorderColor;
				ctx.lineWidth = 3;
				ctx.strokeRect(startX + 16, startY + 14, boxSize, boxSize);
				textOffsetX = startX + boxSize + 32;
			} catch {
				// Ignore
			}
		}

		// Mode Badge & Stats
		ctx.fillStyle = accMode === 'ACC LOG' ? '#2563eb' : '#d97706';
		ctx.fillRect(textOffsetX, startY + 16, 128, 32);
		ctx.fillStyle = '#ffffff';
		ctx.font = 'bold 16px sans-serif';
		ctx.fillText(accMode, textOffsetX + 24, startY + 38);

		ctx.fillStyle = '#f8fafc';
		ctx.font = 'bold 26px sans-serif';
		ctx.fillText(`TƯỚNG: ${heroCount}   •   SKIN: ${skinCount}`, textOffsetX + 146, startY + 41);

		if (avatarCaption.trim()) {
			ctx.fillStyle = '#fbbf24';
			ctx.font = 'bold 18px sans-serif';
			ctx.fillText(avatarCaption.trim(), textOffsetX, startY + 78);
		}

		// Badges line
		const badges: string[] = [];
		if (enableVip) badges.push(vipLevel);
		if (enableRename) badges.push(`Đổi tên: ${renameCount}`);
		if (enableGiayS) badges.push(`Giấy S: ${giaySCount}`);
		if (enableTuyetSac) badges.push(`Tuyệt sắc: ${tuyetSacCount}`);
		if (enableQuanHuy) badges.push(`Quân huy: ${quanHuyCount}`);

		if (badges.length > 0) {
			ctx.fillStyle = '#38bdf8';
			ctx.font = 'bold 16px sans-serif';
			ctx.fillText(badges.join('   |   '), textOffsetX, startY + 116);
		}

		// Winrate image on right of header
		if (winrateImgUrl) {
			try {
				const wImg = await loadImageElement(winrateImgUrl);
				const wH = headerH - 36;
				const wW = Math.round((wImg.width / Math.max(1, wImg.height)) * wH);
				ctx.drawImage(wImg, canvasW - startX - wW - 14, startY + 12, wW, wH);
			} catch {
				// Ignore
			}
		}

		// Draw Skins Grid
		const gridStartY = startY + headerH;
		for (let i = 0; i < skins.length; i++) {
			const sk = skins[i];
			const col = i % cols;
			const row = Math.floor(i / cols);
			const x = startX + col * (cardW + gap);
			const y = gridStartY + row * (cardH + gap);

			// Card background
			ctx.fillStyle = '#1e293b';
			ctx.fillRect(x, y, cardW, cardH);

			if (sk.image_url) {
				try {
					const sImg = await loadImageElement(sk.image_url);
					ctx.drawImage(sImg, x, y, cardW, cardH);
				} catch {
					// Keep solid fallback
				}
			} else {
				const grad = ctx.createLinearGradient(x, y, x, y + cardH);
				grad.addColorStop(0, '#334155');
				grad.addColorStop(1, '#0f172a');
				ctx.fillStyle = grad;
				ctx.fillRect(x, y, cardW, cardH);
			}

			// Row / card border
			if (rowBorderWidth > 0) {
				ctx.strokeStyle = rowBorderColor;
				ctx.lineWidth = rowBorderWidth;
				ctx.strokeRect(x, y, cardW, cardH);
			}

			// Grade badge
			const gStyle = GRADE_COLORS[sk.grade] ?? { bg: '#ff6b35', text: '#ffffff' };
			ctx.fillStyle = gStyle.bg;
			ctx.fillRect(x + 6, y + 6, 42, 22);
			ctx.fillStyle = gStyle.text;
			ctx.font = 'bold 12px sans-serif';
			ctx.fillText(sk.grade, x + 13, y + 21);

			// Bottom caption overlay
			ctx.fillStyle = 'rgba(0,0,0,0.72)';
			ctx.fillRect(x, y + cardH - 46, cardW, 46);
			ctx.fillStyle = '#fbbf24';
			ctx.font = 'bold 11px sans-serif';
			ctx.fillText(sk.hero_name.slice(0, 18), x + 8, y + cardH - 28);
			ctx.fillStyle = '#ffffff';
			ctx.font = 'bold 12px sans-serif';
			ctx.fillText(sk.skin_name.slice(0, 20), x + 8, y + cardH - 10);
		}

		ctx.filter = 'none';
		return canvas;
	}, [
		accMode,
		avatarCaption,
		bgColor,
		brightness,
		columns,
		enableGiayS,
		enableQuanHuy,
		enableRename,
		enableTuyetSac,
		enableVip,
		giaySCount,
		heroCount,
		outerBorderColor,
		outerBorderWidth,
		profileImgUrl,
		quanHuyCount,
		renameCount,
		rowBorderColor,
		rowBorderWidth,
		rows,
		showLargeProfile,
		skinCount,
		skins,
		tuyetSacCount,
		vipLevel,
		winrateImgUrl,
	]);

	const handleExportAndSave = async () => {
		if (skins.length === 0 && !profileImgUrl && !winrateImgUrl) {
			toast.error('Vui lòng thêm ít nhất 1 skin hoặc ảnh profile trước khi xuất banner');
			return;
		}
		setExporting(true);
		try {
			// 1. Render & download PNG locally
			const canvas = await drawBannerToCanvas();
			const pngUrl = canvas.toDataURL('image/png');
			const a = document.createElement('a');
			a.href = pngUrl;
			a.download = `banner-lien-quan-${Date.now()}.png`;
			a.click();

			// 2. If logged in & has skins, also log/submit to ghep-anh-lien-quan API
			if (isAuthenticated && skins.length > 0) {
				const reqId = `ghep-${user?.id_nguoi_dung || 0}-${Date.now()}`;
				try {
					const res = await apiRequest<{ order_id?: string | number; request_id?: string }>(
						'/tools/order/create',
						{
							method: 'POST',
							body: JSON.stringify({
								tool_key: 'ghep-anh-lien-quan',
								skins: skins.map((s) => ({
									skin_id: s.skin_id,
									skin_name: s.skin_name,
									hero_name: s.hero_name,
									grade: s.grade,
								})),
								options: {
									mode: accMode,
									columns,
									rows,
									hero_count: heroCount,
									skin_count: skinCount,
									brightness,
									outer_border: { width: outerBorderWidth, color: outerBorderColor },
									row_border: { width: rowBorderWidth, color: rowBorderColor },
									bg_color: bgColor,
								},
								request_id: reqId,
							}),
						},
					);
					if (res.data?.order_id && onOrderCreated) {
						onOrderCreated(String(res.data.order_id), res.data.request_id || reqId);
					}
				} catch {
					// PNG already downloaded locally; ignore if upstream API rejects
				}
			}

			setStatusText(`Đã xuất ảnh Banner PNG (${skins.length} mục) thành công!`);
			toast.success('Đã xuất và tải xuống ảnh Banner PNG!');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Xuất ảnh banner thất bại');
		} finally {
			setExporting(false);
		}
	};

	const activeBadges: string[] = [];
	if (enableVip) activeBadges.push(`🏅 ${vipLevel}`);
	if (enableRename) activeBadges.push(`🪪 Đổi tên: ${renameCount}`);
	if (enableGiayS) activeBadges.push(`📜 Giấy S: ${giaySCount}`);
	if (enableTuyetSac) activeBadges.push(`✨ Tuyệt sắc: ${tuyetSacCount}`);
	if (enableQuanHuy) activeBadges.push(`💎 Quân huy: ${quanHuyCount.toLocaleString('vi-VN')}`);

	return (
		<div className="skin-studio-wrap">
			{/* Top Studio Bar */}
			<div className="skin-studio-topbar">
				<div className="skin-studio-top-left">
					<span className="skin-studio-brand">⚡ TOOL GHÉP ẢNH LIÊN QUÂN</span>
					<span className="skin-studio-price-chip">
						{apiPrice > 0 ? `${apiPrice.toLocaleString('vi-VN')}đ / Mục` : '0đ / Mục'}
					</span>
				</div>

				<div className="skin-studio-mode-group">
					<button
						type="button"
						onClick={() => setAccMode('ACC LOG')}
						className={`skin-studio-mode-btn ${accMode === 'ACC LOG' ? 'active-log' : ''}`}
					>
						🔥 ACC LOG
					</button>
					<button
						type="button"
						onClick={() => setAccMode('ACC REG')}
						className={`skin-studio-mode-btn ${accMode === 'ACC REG' ? 'active-reg' : ''}`}
					>
						⭐ ACC REG
					</button>
				</div>

				<div className="skin-studio-top-right">
					<label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontWeight: 700 }}>
						<span>☀️ Độ sáng</span>
						<input
							type="range"
							min={50}
							max={150}
							value={brightness}
							onChange={(e) => setBrightness(Number(e.target.value))}
							style={{ width: '90px', accentColor: 'var(--primary)' }}
						/>
						<span>{brightness}%</span>
					</label>

					<button
						type="button"
						onClick={handleResetAll}
						style={{
							padding: '5px 11px',
							borderRadius: '8px',
							border: '1px solid var(--border)',
							background: '#ffffff',
							color: 'var(--text)',
							fontWeight: 700,
							fontSize: '0.78rem',
							cursor: 'pointer',
						}}
					>
						↻ Làm mới
					</button>
					<span className="skin-studio-status-pill" title={statusText}>
						⚡ {statusText}
					</span>
				</div>
			</div>

			{/* Main 2-column Studio Body */}
			<div className="skin-studio-grid">
				{/* Left 6-Step Controls */}
				<div className="skin-studio-controls">
					{/* Step 1 */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">1. NHẬP TÀI KHOẢN HOẶC TEXT CHECK</div>
						<textarea
							rows={2}
							placeholder="Nhập TàiKhoan|MậtKhẩu hoặc dán danh sách tên Skin..."
							value={checkInput}
							onChange={(e) => setCheckInput(e.target.value)}
							className="skin-studio-input"
							style={{ fontFamily: 'monospace', resize: 'vertical' }}
						/>
						<button
							type="button"
							disabled={checking}
							onClick={() => void handleCheckAndMerge()}
							className="skin-studio-btn skin-studio-btn--green"
						>
							{checking ? '⏳ Đang Check...' : '⚡ CHECK GHÉP ẢNH'}
						</button>

						{/* Quick manual add / upload skin images */}
						<div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
								<span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-light)' }}>
									Hoặc tải ảnh / thêm skin tay:
								</span>
								<label className="skin-studio-mini-btn">
									+ Tải ảnh Skin
									<input
										ref={skinFilesInputRef}
										type="file"
										accept="image/*"
										multiple
										onChange={(e) => {
											void handleUploadLocalSkinImages(e.target.files);
											e.target.value = '';
										}}
										style={{ display: 'none' }}
									/>
								</label>
							</div>
							<div style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 62px', gap: '5px' }}>
								<input
									type="text"
									placeholder="Tên Skin..."
									value={manualSkinName}
									onChange={(e) => setManualSkinName(e.target.value)}
									className="skin-studio-input"
								/>
								<input
									type="text"
									placeholder="Tướng..."
									value={manualHeroName}
									onChange={(e) => setManualHeroName(e.target.value)}
									className="skin-studio-input"
								/>
								<select
									value={manualGrade}
									onChange={(e) => setManualGrade(e.target.value)}
									className="skin-studio-input"
									style={{ padding: '6px 4px' }}
								>
									<option value="SSS">SSS</option>
									<option value="SS">SS</option>
									<option value="S+">S+</option>
									<option value="S">S</option>
									<option value="HH">HH</option>
									<option value="A">A</option>
								</select>
							</div>
							<div style={{ display: 'flex', gap: '5px' }}>
								<input
									type="text"
									placeholder="Link ảnh skin (tùy chọn)..."
									value={manualImgUrl}
									onChange={(e) => setManualImgUrl(e.target.value)}
									className="skin-studio-input"
									style={{ flex: 1 }}
								/>
								<button
									type="button"
									onClick={handleAddManualSkin}
									className="skin-studio-mini-btn"
									style={{ background: 'var(--gradient-primary)', color: '#fff', border: 'none' }}
								>
									+ Thêm
								</button>
							</div>
						</div>
					</div>

					{/* Step 2: Profile Image */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">2. ẢNH PROFILE (TỰ ĐỘNG CẮT THÔNG SỐ)</div>
						<div style={{ display: 'flex', gap: '6px' }}>
							<button
								type="button"
								onClick={() => profileInputRef.current?.click()}
								className="skin-studio-btn skin-studio-btn--purple"
								style={{ flex: 1 }}
							>
								🖼️ Chọn Ảnh Profile...
							</button>
							<button
								type="button"
								onClick={() => setProfileImgUrl('')}
								className="skin-studio-btn skin-studio-btn--red"
								style={{ width: 'auto', padding: '8px 12px' }}
							>
								🗑️ Xóa
							</button>
							<input
								ref={profileInputRef}
								type="file"
								accept="image/*"
								onChange={async (e) => {
									const f = e.target.files?.[0];
									if (f) {
										setProfileImgUrl(await readFileAsDataUrl(f));
										setStatusText('Đã nạp ảnh Profile');
									}
									e.target.value = '';
								}}
								style={{ display: 'none' }}
							/>
						</div>
						<div style={{ fontSize: '0.72rem', fontStyle: 'italic', color: profileImgUrl ? '#059669' : 'var(--text-light)' }}>
							{profileImgUrl ? '✓ Đã nạp ảnh profile' : 'Chưa nạp profile (Dùng thông số chuẩn)'}
						</div>
						<div>
							<label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '3px' }}>
								Chữ dưới avatar
							</label>
							<input
								type="text"
								placeholder="Ví dụ: idht:1024"
								value={avatarCaption}
								onChange={(e) => setAvatarCaption(e.target.value)}
								className="skin-studio-input"
							/>
						</div>
						<label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}>
							<input
								type="checkbox"
								checked={showLargeProfile}
								onChange={(e) => setShowLargeProfile(e.target.checked)}
							/>
							<span>Hiện ảnh profile lớn phía trên</span>
						</label>
					</div>

					{/* Step 3: VIP & Items */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">3. THÊM VIP &amp; VẬT PHẨM</div>
						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.76rem' }}>
							<label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
								<input type="checkbox" checked={enableVip} onChange={(e) => setEnableVip(e.target.checked)} />
								<span>🏅 Mức VIP</span>
								<select
									value={vipLevel}
									onChange={(e) => setVipLevel(e.target.value)}
									className="skin-studio-input"
									style={{ padding: '3px 4px', width: '70px' }}
								>
									{Array.from({ length: 10 }, (_, i) => `VIP ${i + 1}`).map((v) => (
										<option key={v} value={v}>{v}</option>
									))}
								</select>
							</label>

							<label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
								<input type="checkbox" checked={enableRename} onChange={(e) => setEnableRename(e.target.checked)} />
								<span>🪪 Đổi tên</span>
								<input
									type="number"
									min={0}
									value={renameCount}
									onChange={(e) => setRenameCount(Number(e.target.value))}
									className="skin-studio-input"
									style={{ padding: '3px 5px', width: '54px' }}
								/>
							</label>

							<label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
								<input type="checkbox" checked={enableGiayS} onChange={(e) => setEnableGiayS(e.target.checked)} />
								<span>📜 Giấy S</span>
								<input
									type="number"
									min={0}
									value={giaySCount}
									onChange={(e) => setGiaySCount(Number(e.target.value))}
									className="skin-studio-input"
									style={{ padding: '3px 5px', width: '54px' }}
								/>
							</label>

							<label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
								<input type="checkbox" checked={enableTuyetSac} onChange={(e) => setEnableTuyetSac(e.target.checked)} />
								<span>✨ Tuyệt sắc</span>
								<input
									type="number"
									min={0}
									value={tuyetSacCount}
									onChange={(e) => setTuyetSacCount(Number(e.target.value))}
									className="skin-studio-input"
									style={{ padding: '3px 5px', width: '54px' }}
								/>
							</label>
						</div>

						<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
							<span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
								<input type="checkbox" checked={enableQuanHuy} onChange={(e) => setEnableQuanHuy(e.target.checked)} />
								<span>💎 Quân huy</span>
							</span>
							<input
								type="number"
								min={0}
								value={quanHuyCount}
								onChange={(e) => setQuanHuyCount(Number(e.target.value))}
								className="skin-studio-input"
								style={{ padding: '4px 6px', width: '110px' }}
							/>
						</label>
					</div>

					{/* Step 3B: Winrate Vertical Image */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">3B. ẢNH TỶ LỆ THẮNG DẠNG ĐỨNG</div>
						<div style={{ display: 'flex', gap: '6px' }}>
							<button
								type="button"
								onClick={() => winrateInputRef.current?.click()}
								className="skin-studio-btn skin-studio-btn--amber"
								style={{ flex: 1 }}
							>
								✨ Chọn Ảnh Tỷ Lệ Thắng Dọc...
							</button>
							<button
								type="button"
								onClick={() => setWinrateImgUrl('')}
								className="skin-studio-btn skin-studio-btn--red"
								style={{ width: 'auto', padding: '8px 12px' }}
							>
								🗑️ Xóa
							</button>
							<input
								ref={winrateInputRef}
								type="file"
								accept="image/*"
								onChange={async (e) => {
									const f = e.target.files?.[0];
									if (f) {
										setWinrateImgUrl(await readFileAsDataUrl(f));
										setStatusText('Đã nạp ảnh tỷ lệ thắng');
									}
									e.target.value = '';
								}}
								style={{ display: 'none' }}
							/>
						</div>
						<div style={{ fontSize: '0.72rem', fontStyle: 'italic', color: winrateImgUrl ? '#059669' : 'var(--text-light)' }}>
							{winrateImgUrl ? '✓ Đã nạp ảnh tỷ lệ thắng' : 'Chưa nạp ảnh tỷ lệ thắng'}
						</div>
					</div>

					{/* Step 4: Hero / Skin / Grid Layout */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">4. SỐ TƯỚNG / SỐ SKIN BỐ CỤC</div>
						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
							<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
								<span>Tướng:</span>
								<input
									type="number"
									min={0}
									value={heroCount}
									onChange={(e) => setHeroCount(Number(e.target.value))}
									className="skin-studio-input"
									style={{ width: '74px', padding: '4px 6px' }}
								/>
							</label>
							<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
								<span>Skin:</span>
								<input
									type="number"
									min={0}
									value={skinCount}
									onChange={(e) => setSkinCount(Number(e.target.value))}
									className="skin-studio-input"
									style={{ width: '74px', padding: '4px 6px' }}
								/>
							</label>
							<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
								<span>Cột:</span>
								<input
									type="number"
									min={1}
									max={24}
									value={columns}
									onChange={(e) => setColumns(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
									className="skin-studio-input"
									style={{ width: '74px', padding: '4px 6px' }}
								/>
							</label>
							<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
								<span>Hàng:</span>
								<input
									type="number"
									min={1}
									max={20}
									value={rows}
									onChange={(e) => setRows(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
									className="skin-studio-input"
									style={{ width: '74px', padding: '4px 6px' }}
								/>
							</label>
						</div>
						<button
							type="button"
							onClick={() => {
								setRenderTick((t) => t + 1);
								setStatusText('Đã cập nhật & vẽ lại bố cục Banner');
								toast.success('Đã cập nhật bố cục Banner');
							}}
							className="skin-studio-btn skin-studio-btn--blue"
						>
							🔄 Cập Nhật Vẽ Lại Banner
						</button>
					</div>

					{/* Step 5: Borders & Background */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">5. TÙY CHỈNH VIỀN TỔNG / VIỀN HÀNG</div>
						<div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
								<span>Viền Tổng:</span>
								<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
									<input
										type="number"
										min={0}
										max={20}
										value={outerBorderWidth}
										onChange={(e) => setOuterBorderWidth(Number(e.target.value))}
										className="skin-studio-input"
										style={{ width: '58px', padding: '4px 6px' }}
									/>
									<span>px</span>
									<input
										type="color"
										value={outerBorderColor}
										onChange={(e) => setOuterBorderColor(e.target.value)}
										style={{ width: '32px', height: '26px', border: 'none', cursor: 'pointer', background: 'transparent' }}
									/>
								</div>
							</div>

							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
								<span>Viền Hàng:</span>
								<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
									<input
										type="number"
										min={0}
										max={12}
										value={rowBorderWidth}
										onChange={(e) => setRowBorderWidth(Number(e.target.value))}
										className="skin-studio-input"
										style={{ width: '58px', padding: '4px 6px' }}
									/>
									<span>px</span>
									<input
										type="color"
										value={rowBorderColor}
										onChange={(e) => setRowBorderColor(e.target.value)}
										style={{ width: '32px', height: '26px', border: 'none', cursor: 'pointer', background: 'transparent' }}
									/>
								</div>
							</div>

							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
								<span>Màu nền:</span>
								<input
									type="color"
									value={bgColor}
									onChange={(e) => setBgColor(e.target.value)}
									style={{ width: '48px', height: '26px', border: 'none', cursor: 'pointer', background: 'transparent' }}
								/>
							</div>
						</div>
					</div>

					{/* Step 6: Export & Save */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">6. XUẤT BANNER &amp; THANH TOÁN</div>
						<button
							type="button"
							disabled={exporting}
							onClick={() => void handleExportAndSave()}
							className="skin-studio-btn skin-studio-btn--green"
							style={{ padding: '11px 14px', fontSize: '0.84rem' }}
						>
							{exporting ? '⏳ Đang xuất ảnh PNG...' : `💳 THANH TOÁN & LƯU ( ${skins.length} MỤC )`}
						</button>
					</div>
				</div>

				{/* Right Canvas Preview & List */}
				<div className="skin-studio-stage">
					<div className="skin-studio-stage-head">
						<div style={{ display: 'flex', gap: '6px' }}>
							<button
								type="button"
								onClick={() => setActiveTab('preview')}
								className={`skin-studio-tab ${activeTab === 'preview' ? 'active' : ''}`}
							>
								🖼️ Xem Trước
							</button>
							<button
								type="button"
								onClick={() => setActiveTab('list')}
								className={`skin-studio-tab ${activeTab === 'list' ? 'active' : ''}`}
							>
								📋 Danh Sách ( {skins.length} )
							</button>
						</div>

						<div style={{ display: 'flex', gap: '6px' }}>
							<button
								type="button"
								onClick={() => setZoomMode('fit')}
								className={`skin-studio-tab ${zoomMode === 'fit' ? 'active' : ''}`}
							>
								🔍 Vừa Khung
							</button>
							<button
								type="button"
								onClick={() => setZoomMode('scroll')}
								className={`skin-studio-tab ${zoomMode === 'scroll' ? 'active' : ''}`}
							>
								🔎 Cuộn Nét
							</button>
						</div>
					</div>

					<div className="skin-studio-tip">
						<span>⚡ Kéo thả skin để đổi vị trí trực tiếp | Chạm vào skin để căn khuôn mặt / sửa bậc</span>
						<span style={{ color: 'var(--text-light)' }}>Bố cục: {columns} cột × {rows} hàng</span>
					</div>

					{activeTab === 'preview' ? (
						<div
							key={renderTick}
							className="skin-studio-canvas-area"
							style={{ overflowX: zoomMode === 'scroll' ? 'auto' : 'hidden' }}
						>
							{skins.length === 0 && !profileImgUrl && !winrateImgUrl ? (
								<div style={{ textAlign: 'center', padding: '72px 20px', color: 'var(--text-light)' }}>
									<div style={{ fontSize: '2rem', marginBottom: '8px' }}>⚡</div>
									<div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)', marginBottom: '4px' }}>
										Chưa có ảnh banner
									</div>
									<div style={{ fontSize: '0.84rem' }}>
										Vui lòng nhập tài khoản, dán text check hoặc tải ảnh skin ở cột bên trái để bắt đầu ghép ảnh
									</div>
								</div>
							) : (
								<div
									style={{
										background: bgColor,
										border: `${outerBorderWidth}px solid ${outerBorderColor}`,
										borderRadius: '12px',
										padding: '14px',
										filter: `brightness(${brightness}%)`,
										minWidth: zoomMode === 'scroll' ? `${Math.max(760, columns * 115)}px` : '100%',
										boxSizing: 'border-box',
									}}
								>
									{/* Header info inside banner */}
									<div
										style={{
											display: 'flex',
											justifyContent: 'space-between',
											alignItems: 'center',
											gap: '14px',
											flexWrap: 'wrap',
											background: 'rgba(255,255,255,0.06)',
											borderRadius: '10px',
											padding: '12px',
											marginBottom: '12px',
										}}
									>
										<div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
											{profileImgUrl && (
												<img
													src={profileImgUrl}
													alt="Profile"
													style={{
														width: showLargeProfile ? '88px' : '56px',
														height: showLargeProfile ? '88px' : '56px',
														objectFit: 'cover',
														borderRadius: '10px',
														border: `2px solid ${outerBorderColor}`,
													}}
												/>
											)}
											<div>
												<div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
													<span
														style={{
															padding: '3px 10px',
															borderRadius: '6px',
															background: accMode === 'ACC LOG' ? '#2563eb' : '#d97706',
															color: '#fff',
															fontWeight: 900,
															fontSize: '0.78rem',
														}}
													>
														{accMode}
													</span>
													<span style={{ color: '#f8fafc', fontWeight: 900, fontSize: '0.96rem' }}>
														TƯỚNG: {heroCount} • SKIN: {skinCount}
													</span>
												</div>
												{avatarCaption && (
													<div style={{ color: '#fbbf24', fontWeight: 800, fontSize: '0.84rem', marginTop: '4px' }}>
														{avatarCaption}
													</div>
												)}
												{activeBadges.length > 0 && (
													<div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
														{activeBadges.map((b) => (
															<span
																key={b}
																style={{
																	padding: '2px 8px',
																	borderRadius: '999px',
																	background: 'rgba(56, 189, 248, 0.18)',
																	border: '1px solid rgba(56, 189, 248, 0.45)',
																	color: '#e0f2fe',
																	fontSize: '0.72rem',
																	fontWeight: 700,
																}}
															>
																{b}
															</span>
														))}
													</div>
												)}
											</div>
										</div>

										{winrateImgUrl && (
											<img
												src={winrateImgUrl}
												alt="Tỷ lệ thắng"
												style={{
													height: '88px',
													borderRadius: '8px',
													border: `1.5px solid ${outerBorderColor}`,
													objectFit: 'contain',
												}}
											/>
										)}
									</div>

									{/* Draggable Skins Grid */}
									<div
										style={{
											display: 'grid',
											gridTemplateColumns: `repeat(${Math.max(1, columns)}, minmax(0, 1fr))`,
											gap: '6px',
										}}
									>
										{skins.map((sk, idx) => {
											const g = GRADE_COLORS[sk.grade] ?? { bg: '#ff6b35', text: '#ffffff' };
											return (
												<div
													key={sk.id}
													draggable
													onDragStart={() => setDragIdx(idx)}
													onDragOver={(e) => e.preventDefault()}
													onDrop={() => handleDropOnSkin(idx)}
													onClick={() => setEditingSkin(sk)}
													title="Kéo để đổi vị trí • Bấm để chỉnh sửa"
													style={{
														position: 'relative',
														aspectRatio: '3 / 4',
														borderRadius: '6px',
														overflow: 'hidden',
														border: `${rowBorderWidth}px solid ${rowBorderColor}`,
														background: 'linear-gradient(180deg, #334155 0%, #0f172a 100%)',
														cursor: 'grab',
													}}
												>
													{sk.image_url && (
														<img
															src={sk.image_url}
															alt={sk.skin_name}
															style={{
																width: '100%',
																height: '100%',
																objectFit: 'cover',
																objectPosition: `${sk.crop_x ?? 50}% ${sk.crop_y ?? 25}%`,
																display: 'block',
															}}
														/>
													)}
													<span
														style={{
															position: 'absolute',
															top: '4px',
															left: '4px',
															padding: '1px 5px',
															borderRadius: '4px',
															background: g.bg,
															color: g.text,
															fontSize: '0.62rem',
															fontWeight: 900,
														}}
													>
														{sk.grade}
													</span>
													<div
														style={{
															position: 'absolute',
															inset: 'auto 0 0 0',
															padding: '4px 5px',
															background: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.88) 38%)',
															color: '#ffffff',
															fontSize: '0.62rem',
															lineHeight: 1.2,
														}}
													>
														<div style={{ color: '#fbbf24', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
															{sk.hero_name}
														</div>
														<div style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
															{sk.skin_name}
														</div>
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)}
						</div>
					) : (
						<div className="skin-studio-canvas-area">
							{skins.length === 0 ? (
								<div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
									Chưa có skin nào trong danh sách
								</div>
							) : (
								<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
									{skins.map((sk, idx) => (
										<div
											key={sk.id}
											style={{
												display: 'flex',
												alignItems: 'center',
												justifyContent: 'space-between',
												flexWrap: 'wrap',
												gap: '8px',
												padding: '8px 12px',
												borderRadius: '10px',
												border: '1px solid var(--border)',
												background: '#ffffff',
											}}
										>
											<div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
												<strong>#{idx + 1}</strong>
												<span
													style={{
														padding: '2px 6px',
														borderRadius: '5px',
														background: GRADE_COLORS[sk.grade]?.bg ?? '#ff6b35',
														color: GRADE_COLORS[sk.grade]?.text ?? '#fff',
														fontSize: '0.72rem',
														fontWeight: 800,
													}}
												>
													{sk.grade}
												</span>
												<div style={{ minWidth: 0 }}>
													<div style={{ fontWeight: 800, fontSize: '0.86rem' }}>{sk.skin_name}</div>
													<div style={{ fontSize: '0.74rem', color: 'var(--text-light)' }}>{sk.hero_name}</div>
												</div>
											</div>
											<div style={{ display: 'flex', gap: '6px' }}>
												<button type="button" onClick={() => moveSkin(idx, -1)} className="skin-studio-mini-btn">↑</button>
												<button type="button" onClick={() => moveSkin(idx, 1)} className="skin-studio-mini-btn">↓</button>
												<button type="button" onClick={() => setEditingSkin(sk)} className="skin-studio-mini-btn">Sửa</button>
												<button
													type="button"
													onClick={() => setSkins((prev) => prev.filter((x) => x.id !== sk.id))}
													className="skin-studio-mini-btn"
													style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}
												>
													Xóa
												</button>
											</div>
										</div>
									))}
								</div>
							)}
						</div>
					)}
				</div>
			</div>

			{/* Modal chỉnh sửa Skin & căn khuôn mặt */}
			{editingSkin && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '420px' }}>
						<h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 800 }}>
							Chỉnh sửa Skin
						</h3>
						<div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
							<div>
								<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Tên Skin</label>
								<input
									type="text"
									value={editingSkin.skin_name}
									onChange={(e) => setEditingSkin({ ...editingSkin, skin_name: e.target.value })}
									className="skin-studio-input"
								/>
							</div>
							<div className="admin-grid-2">
								<div>
									<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Tên Tướng</label>
									<input
										type="text"
										value={editingSkin.hero_name}
										onChange={(e) => setEditingSkin({ ...editingSkin, hero_name: e.target.value })}
										className="skin-studio-input"
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Bậc Skin</label>
									<select
										value={editingSkin.grade}
										onChange={(e) => setEditingSkin({ ...editingSkin, grade: e.target.value })}
										className="skin-studio-input"
									>
										<option value="SSS">SSS</option>
										<option value="SS">SS</option>
										<option value="S+">S+</option>
										<option value="S">S</option>
										<option value="HH">HH</option>
										<option value="A">A</option>
									</select>
								</div>
							</div>
							<div>
								<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
									Căn khuôn mặt dọc ({editingSkin.crop_y ?? 25}%)
								</label>
								<input
									type="range"
									min={0}
									max={100}
									value={editingSkin.crop_y ?? 25}
									onChange={(e) => setEditingSkin({ ...editingSkin, crop_y: Number(e.target.value) })}
									style={{ width: '100%', accentColor: 'var(--primary)' }}
								/>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '8px' }}>
								<button
									type="button"
									onClick={() => {
										setSkins((prev) => prev.filter((x) => x.id !== editingSkin.id));
										setEditingSkin(null);
									}}
									style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, cursor: 'pointer' }}
								>
									Xóa Skin
								</button>
								<div style={{ display: 'flex', gap: '8px' }}>
									<button
										type="button"
										onClick={() => setEditingSkin(null)}
										style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--border)', background: '#fff', fontWeight: 600, cursor: 'pointer' }}
									>
										Hủy
									</button>
									<button
										type="button"
										onClick={() => {
											setSkins((prev) => prev.map((x) => (x.id === editingSkin.id ? editingSkin : x)));
											setEditingSkin(null);
										}}
										style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
									>
										Lưu
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
