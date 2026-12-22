'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../../context/ToastContext';

export interface StudioSkinItem {
	id: string;
	skin_name: string;
	hero_name: string;
	grade: string;
	image_url?: string;
	crop_x: number; // 0-100 (%)
	crop_y: number; // 0-100 (%)
	zoom: number; // 100-220 (%)
}

interface SkinMergerStudioProps {
	apiPrice?: number;
}

const TIER_STYLES: Record<string, { bg: string; text: string; border: string }> = {
	'BẬC S+': { bg: '#dc2626', text: '#ffffff', border: '#fca5a5' },
	'BẬC S': { bg: '#2563eb', text: '#ffffff', border: '#93c5fd' },
	'BẬC A': { bg: '#475569', text: '#ffffff', border: '#cbd5e1' },
	'EVO III': { bg: '#0284c7', text: '#ffffff', border: '#7dd3fc' },
	'EVO I': { bg: '#0ea5e9', text: '#ffffff', border: '#bae6fd' },
	'HỮU HẠN': { bg: '#7c3aed', text: '#ffffff', border: '#ddd6fe' },
	'TUYỆT SẮC': { bg: '#db2777', text: '#ffffff', border: '#fbcfe8' },
	'THẦN THOẠI': { bg: '#b45309', text: '#fef08a', border: '#fcd34d' },
	'AIC': { bg: '#0f766e', text: '#ffffff', border: '#5eead4' },
	'FMVP': { bg: '#ca8a04', text: '#111827', border: '#fde047' },
	'MIỄN PHÍ': { bg: '#059669', text: '#ffffff', border: '#6ee7b7' },
	SSS: { bg: '#ef4444', text: '#ffffff', border: '#fca5a5' },
	SS: { bg: '#f59e0b', text: '#111827', border: '#fde68a' },
};

const TIER_OPTIONS = Object.keys(TIER_STYLES);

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

/**
 * Draw image inside target box (dx, dy, dw, dh) with object-fit: cover,
 * focal point (cropX%, cropY%), and zoom (100-220%).
 */
function drawCoveredImage(
	ctx: CanvasRenderingContext2D,
	img: HTMLImageElement,
	dx: number,
	dy: number,
	dw: number,
	dh: number,
	cropX = 50,
	cropY = 25,
	zoom = 100,
) {
	ctx.save();
	ctx.beginPath();
	ctx.rect(dx, dy, dw, dh);
	ctx.clip();

	const imgRatio = img.width / Math.max(1, img.height);
	const boxRatio = dw / Math.max(1, dh);
	const scaleFactor = Math.max(1, zoom / 100);

	let drawW = dw;
	let drawH = dh;
	if (imgRatio > boxRatio) {
		drawH = dh * scaleFactor;
		drawW = drawH * imgRatio;
	} else {
		drawW = dw * scaleFactor;
		drawH = drawW / imgRatio;
	}

	const offsetX = dx - (drawW - dw) * (cropX / 100);
	const offsetY = dy - (drawH - dh) * (cropY / 100);

	ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
	ctx.restore();
}

export function SkinMergerStudio({ apiPrice = 0 }: SkinMergerStudioProps): JSX.Element {
	const toast = useToast();

	// Top bar controls
	const [accMode, setAccMode] = useState<'ACC LOG' | 'ACC REG'>('ACC LOG');
	const [brightness, setBrightness] = useState<number>(100);
	const [activeTab, setActiveTab] = useState<'preview' | 'list'>('preview');
	const [zoomMode, setZoomMode] = useState<'fit' | 'scroll'>('fit');
	const [statusText, setStatusText] = useState('Sẵn sàng - Tải ảnh Skin hoặc dán danh sách để ghép ngay');

	// Step 1: Skins text / batch image upload
	const [textInput, setTextInput] = useState('');
	const [manualSkinName, setManualSkinName] = useState('');
	const [manualHeroName, setManualHeroName] = useState('');
	const [manualGrade, setManualGrade] = useState('BẬC S+');
	const [manualImgUrl, setManualImgUrl] = useState('');

	// Step 2: Avatar & Profile Stats (Row 1 Col 1 + Row 2 Cols 1-4)
	const [avatarUrl, setAvatarUrl] = useState('');
	const [levelText, setLevelText] = useState('Lv.30');
	const [heroCount, setHeroCount] = useState<number>(119);
	const [skinCount, setSkinCount] = useState<number>(223);
	const [currentRank, setCurrentRank] = useState('Cao Thủ');
	const [peakRank, setPeakRank] = useState('Chiến Tướng');
	const [matchesCount, setMatchesCount] = useState('2818');
	const [winrateText, setWinrateText] = useState('61.6%');
	const [reputationText, setReputationText] = useState('98');
	const [showProfileCard, setShowProfileCard] = useState(true);
	const [customStatsBgUrl, setCustomStatsBgUrl] = useState('');

	// Step 3: ACC REG options
	const [showRegStatBoxes, setShowRegStatBoxes] = useState(true);
	const [showRegSubStrip, setShowRegSubStrip] = useState(true);

	// Step 4: Grid layout
	const [columns, setColumns] = useState<number>(18);
	const [rows, setRows] = useState<number>(6);

	// Step 5: Borders & background & watermark
	const [outerBorderWidth, setOuterBorderWidth] = useState<number>(3);
	const [outerBorderColor, setOuterBorderColor] = useState<string>('#38bdf8');
	const [rowBorderWidth, setRowBorderWidth] = useState<number>(2);
	const [rowBorderColor, setRowBorderColor] = useState<string>('#38bdf8');
	const [bgColor, setBgColor] = useState<string>('#0a1529');
	const [watermarkText, setWatermarkText] = useState<string>('');

	// Skins list & interactive editing
	const [skins, setSkins] = useState<StudioSkinItem[]>([]);
	const [dragIdx, setDragIdx] = useState<number | null>(null);
	const [editingSkin, setEditingSkin] = useState<StudioSkinItem | null>(null);
	const [exporting, setExporting] = useState(false);

	const avatarInputRef = useRef<HTMLInputElement>(null);
	const statsBgInputRef = useRef<HTMLInputElement>(null);
	const skinFilesInputRef = useRef<HTMLInputElement>(null);
	const replaceSkinImgRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (skins.length > 0) setSkinCount(skins.length);
	}, [skins.length]);

	const handleSwitchMode = (mode: 'ACC LOG' | 'ACC REG') => {
		setAccMode(mode);
		setOuterBorderColor(mode === 'ACC REG' ? '#f59e0b' : '#38bdf8');
	};

	const handleResetAll = () => {
		setTextInput('');
		setAvatarUrl('');
		setCustomStatsBgUrl('');
		setSkins([]);
		setStatusText('Đã làm mới toàn bộ Studio');
	};

	const handleAddFromText = () => {
		const lines = textInput
			.split(/\r?\n|[,;]+/)
			.map((l) => l.trim())
			.filter(Boolean);
		if (lines.length === 0) {
			toast.error('Vui lòng nhập hoặc dán danh sách tên Skin');
			return;
		}
		const added: StudioSkinItem[] = lines.map((line, i) => {
			const tierMatch = line.match(/\[(BẬC S\+|BẬC S|BẬC A|EVO III|EVO I|HỮU HẠN|TUYỆT SẮC|THẦN THOẠI|AIC|FMVP|MIỄN PHÍ|SSS|SS)\]/i);
			const grade = tierMatch ? tierMatch[1].toUpperCase() : manualGrade;
			const cleaned = line.replace(/\[[^\]]+\]/g, '').trim();
			const parts = cleaned.split(/\s*[-–|]\s*/);
			const hero_name = parts.length >= 2 ? parts[0].trim() : '';
			const skin_name = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : cleaned;
			return {
				id: `txt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
				skin_name,
				hero_name,
				grade,
				crop_x: 50,
				crop_y: 25,
				zoom: 100,
			};
		});
		setSkins((prev) => [...prev, ...added]);
		setTextInput('');
		setStatusText(`Đã thêm ${added.length} skin vào lưới ghép ảnh`);
		toast.success(`Đã thêm ${added.length} skin!`);
	};

	const handleUploadSkinImages = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const added: StudioSkinItem[] = [];
		for (let i = 0; i < files.length; i++) {
			const file = files[i];
			const dataUrl = await readFileAsDataUrl(file);
			const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
			added.push({
				id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
				skin_name: cleanName || `Skin #${skins.length + i + 1}`,
				hero_name: '',
				grade: manualGrade,
				image_url: dataUrl,
				crop_x: 50,
				crop_y: 22,
				zoom: 100,
			});
		}
		setSkins((prev) => [...prev, ...added]);
		setStatusText(`Đã nạp ${added.length} ảnh skin — kéo thả để đổi vị trí`);
		toast.success(`Đã thêm ${added.length} ảnh skin!`);
	};

	const handleAddManualSkin = () => {
		if (!manualSkinName.trim() && !manualImgUrl.trim()) {
			toast.error('Vui lòng nhập tên Skin hoặc dán link ảnh');
			return;
		}
		setSkins((prev) => [
			...prev,
			{
				id: `man-${Date.now()}`,
				skin_name: manualSkinName.trim() || `Skin #${prev.length + 1}`,
				hero_name: manualHeroName.trim(),
				grade: manualGrade,
				image_url: manualImgUrl.trim() || undefined,
				crop_x: 50,
				crop_y: 22,
				zoom: 100,
			},
		]);
		setManualSkinName('');
		setManualHeroName('');
		setManualImgUrl('');
		setStatusText('Đã thêm 1 skin vào bố cục');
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
		setStatusText('Đã đổi vị trí skin thành công');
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
		if (accMode === 'ACC REG') {
			const canvasW = 1032;
			const canvasH = 492;
			const canvas = document.createElement('canvas');
			canvas.width = canvasW;
			canvas.height = canvasH;
			const ctx = canvas.getContext('2d')!;

			ctx.fillStyle = bgColor;
			ctx.fillRect(0, 0, canvasW, canvasH);
			ctx.filter = `brightness(${brightness}%)`;

			const mainSkin = skins.find((s) => s.image_url) ?? skins[0];
			if (mainSkin?.image_url) {
				try {
					const mImg = await loadImageElement(mainSkin.image_url);
					drawCoveredImage(ctx, mImg, 240, 0, canvasW - 240, canvasH, mainSkin.crop_x, mainSkin.crop_y, mainSkin.zoom);
				} catch {
					// Ignore
				}
			}

			// Gradient blend left
			const grad = ctx.createLinearGradient(0, 0, 520, 0);
			grad.addColorStop(0, bgColor);
			grad.addColorStop(0.55, 'rgba(10, 21, 41, 0.72)');
			grad.addColorStop(1, 'rgba(10, 21, 41, 0)');
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, 520, canvasH);

			if (avatarUrl) {
				try {
					const pImg = await loadImageElement(avatarUrl);
					drawCoveredImage(ctx, pImg, 16, 16, 224, 375, 50, 25, 100);
					ctx.strokeStyle = outerBorderColor;
					ctx.lineWidth = 2;
					ctx.strokeRect(16, 16, 224, 375);
				} catch {
					// Ignore
				}
			}

			if (showRegStatBoxes) {
				ctx.fillStyle = '#0f172a';
				ctx.fillRect(16, 412, 110, 56);
				ctx.strokeStyle = '#fbbf24';
				ctx.lineWidth = 2;
				ctx.strokeRect(16, 412, 110, 56);

				ctx.fillRect(134, 412, 110, 56);
				ctx.strokeRect(134, 412, 110, 56);

				ctx.fillStyle = '#fde047';
				ctx.font = 'bold italic 19px sans-serif';
				ctx.fillText(`Tướng: ${heroCount}`, 24, 446);
				ctx.fillText(`Skin: ${skinCount}`, 144, 446);
			}

			if (showRegSubStrip && skins.length > 0) {
				const strip = skins.slice(0, 6);
				const cardW = 114;
				const cardH = 152;
				const gap = 8;
				const stripStartX = canvasW - (strip.length * cardW + (strip.length - 1) * gap) - 18;
				const stripY = canvasH - cardH - 18;

				for (let i = 0; i < strip.length; i++) {
					const sk = strip[i];
					const x = stripStartX + i * (cardW + gap);
					ctx.fillStyle = '#1e293b';
					ctx.fillRect(x, stripY, cardW, cardH);
					if (sk.image_url) {
						try {
							const sImg = await loadImageElement(sk.image_url);
							drawCoveredImage(ctx, sImg, x, stripY, cardW, cardH, sk.crop_x, sk.crop_y, sk.zoom);
						} catch {
							// Ignore
						}
					}
					ctx.strokeStyle = rowBorderColor;
					ctx.lineWidth = Math.max(1, rowBorderWidth);
					ctx.strokeRect(x, stripY, cardW, cardH);

					const tier = TIER_STYLES[sk.grade] ?? TIER_STYLES['BẬC S+'];
					ctx.fillStyle = tier.bg;
					ctx.fillRect(x + 18, stripY + 4, cardW - 36, 17);
					ctx.fillStyle = tier.text;
					ctx.font = 'bold 10px sans-serif';
					ctx.textAlign = 'center';
					ctx.fillText(sk.grade, x + cardW / 2, stripY + 16);

					ctx.fillStyle = 'rgba(0,0,0,0.8)';
					ctx.fillRect(x, stripY + cardH - 32, cardW, 32);
					ctx.fillStyle = '#ffffff';
					ctx.font = 'bold 11px sans-serif';
					ctx.fillText(sk.skin_name.slice(0, 16), x + cardW / 2, stripY + cardH - 12);
					ctx.textAlign = 'left';
				}
			}

			if (outerBorderWidth > 0) {
				ctx.strokeStyle = outerBorderColor;
				ctx.lineWidth = outerBorderWidth * 2;
				ctx.strokeRect(outerBorderWidth, outerBorderWidth, canvasW - outerBorderWidth * 2, canvasH - outerBorderWidth * 2);
			}
			ctx.filter = 'none';
			return canvas;
		}

		// Authentic Liên Quân 18-col (or custom cols) ACC LOG collage
		const cols = Math.max(4, Math.min(24, columns));
		const cardW = 104;
		const cardH = 148;
		const gap = 4;
		const pad = outerBorderWidth + 6;

		// Calculate total rows needed for Avatar (1 slot in Row 1) + Stats (4 slots in Row 2) + skins
		const hasTopProfile = showProfileCard;
		const row1SkinCap = hasTopProfile ? cols - 1 : cols;
		const row2SkinCap = hasTopProfile ? Math.max(0, cols - 4) : cols;
		const remainingSkins = Math.max(0, skins.length - row1SkinCap - row2SkinCap);
		const extraRows = Math.ceil(remainingSkins / cols);
		const totalRows = Math.max(rows, (hasTopProfile ? 2 : 0) + extraRows, 1);

		const canvasW = pad * 2 + cols * cardW + (cols - 1) * gap;
		const canvasH = pad * 2 + totalRows * cardH + (totalRows - 1) * gap;

		const canvas = document.createElement('canvas');
		canvas.width = canvasW;
		canvas.height = canvasH;
		const ctx = canvas.getContext('2d')!;

		ctx.fillStyle = bgColor;
		ctx.fillRect(0, 0, canvasW, canvasH);
		ctx.filter = `brightness(${brightness}%)`;

		const cellX = (c: number) => pad + c * (cardW + gap);
		const cellY = (r: number) => pad + r * (cardH + gap);

		// Draw Row 1 Col 0 Avatar + Row 2 Cols 0..3 Profile Stats if enabled
		if (hasTopProfile) {
			// Avatar box (Row 0, Col 0)
			const ax = cellX(0);
			const ay = cellY(0);
			ctx.fillStyle = '#1e293b';
			ctx.fillRect(ax, ay, cardW, cardH);
			if (avatarUrl) {
				try {
					const aImg = await loadImageElement(avatarUrl);
					drawCoveredImage(ctx, aImg, ax, ay, cardW, cardH, 50, 25, 100);
				} catch {
					// Ignore
				}
			} else {
				ctx.fillStyle = '#334155';
				ctx.fillRect(ax, ay, cardW, cardH);
				ctx.fillStyle = '#94a3b8';
				ctx.font = 'bold 13px sans-serif';
				ctx.textAlign = 'center';
				ctx.fillText('AVATAR', ax + cardW / 2, ay + cardH / 2);
				ctx.textAlign = 'left';
			}
			ctx.strokeStyle = rowBorderColor;
			ctx.lineWidth = Math.max(1, rowBorderWidth);
			ctx.strokeRect(ax, ay, cardW, cardH);

			// Level badge
			if (levelText.trim()) {
				ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
				ctx.fillRect(ax + cardW - 46, ay + cardH - 22, 44, 20);
				ctx.fillStyle = '#fde047';
				ctx.font = 'bold 11px sans-serif';
				ctx.textAlign = 'center';
				ctx.fillText(levelText.trim(), ax + cardW - 24, ay + cardH - 8);
				ctx.textAlign = 'left';
			}

			// Row 2 Cols 0..3: Profile Stats Card
			const sx = cellX(0);
			const sy = cellY(1);
			const sw = cardW * 4 + gap * 3;
			const sh = cardH;

			const statsGrad = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
			statsGrad.addColorStop(0, '#0f2547');
			statsGrad.addColorStop(1, '#1e3a6e');
			ctx.fillStyle = statsGrad;
			ctx.fillRect(sx, sy, sw, sh);

			if (customStatsBgUrl) {
				try {
					const bgImg = await loadImageElement(customStatsBgUrl);
					drawCoveredImage(ctx, bgImg, sx, sy, sw, sh, 50, 50, 100);
				} catch {
					// Ignore
				}
			} else {
				// Left column inside stats: Tướng & Skin
				ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
				ctx.fillRect(sx + 6, sy + 6, 98, sh - 12);
				ctx.fillStyle = '#93c5fd';
				ctx.font = 'bold 11px sans-serif';
				ctx.fillText('Tướng', sx + 14, sy + 28);
				ctx.fillStyle = '#ffffff';
				ctx.font = 'bold 24px sans-serif';
				ctx.fillText(String(heroCount), sx + 14, sy + 56);

				ctx.fillStyle = '#93c5fd';
				ctx.font = 'bold 11px sans-serif';
				ctx.fillText('Skin', sx + 14, sy + 88);
				ctx.fillStyle = '#fde047';
				ctx.font = 'bold 24px sans-serif';
				ctx.fillText(String(skinCount), sx + 14, sy + 116);

				// Right stats block
				const rx = sx + 116;
				ctx.fillStyle = '#bae6fd';
				ctx.font = 'bold 11px sans-serif';
				ctx.fillText('Hiện tại:', rx, sy + 28);
				ctx.fillStyle = '#ffffff';
				ctx.fillText(currentRank, rx + 58, sy + 28);

				ctx.fillStyle = '#bae6fd';
				ctx.fillText('Lịch sử:', rx, sy + 52);
				ctx.fillStyle = '#fde047';
				ctx.fillText(peakRank, rx + 58, sy + 52);

				ctx.fillStyle = '#ffffff';
				ctx.font = 'bold 22px sans-serif';
				ctx.fillText(matchesCount, rx, sy + 100);
				ctx.fillText(winrateText, rx + 96, sy + 100);
				ctx.fillText(reputationText, rx + 196, sy + 100);

				ctx.fillStyle = '#93c5fd';
				ctx.font = 'bold 11px sans-serif';
				ctx.fillText('Trận', rx, sy + 120);
				ctx.fillText('Tỷ lệ thắng', rx + 96, sy + 120);
				ctx.fillText('Uy tín', rx + 196, sy + 120);
			}

			ctx.strokeStyle = rowBorderColor;
			ctx.lineWidth = Math.max(1, rowBorderWidth);
			ctx.strokeRect(sx, sy, sw, sh);
		}

		// Map each skin index to (row, col) slot skipping Avatar & Profile Stats
		const slots: { r: number; c: number }[] = [];
		for (let r = 0; r < totalRows; r++) {
			for (let c = 0; c < cols; c++) {
				if (hasTopProfile) {
					if (r === 0 && c === 0) continue;
					if (r === 1 && c < 4) continue;
				}
				slots.push({ r, c });
			}
		}

		for (let i = 0; i < skins.length && i < slots.length; i++) {
			const sk = skins[i];
			const { r, c } = slots[i];
			const x = cellX(c);
			const y = cellY(r);

			ctx.fillStyle = '#1e293b';
			ctx.fillRect(x, y, cardW, cardH);

			if (sk.image_url) {
				try {
					const sImg = await loadImageElement(sk.image_url);
					drawCoveredImage(ctx, sImg, x, y, cardW, cardH, sk.crop_x, sk.crop_y, sk.zoom);
				} catch {
					// Keep gradient fallback
				}
			} else {
				const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
				cardGrad.addColorStop(0, '#1e3a5f');
				cardGrad.addColorStop(1, '#0f172a');
				ctx.fillStyle = cardGrad;
				ctx.fillRect(x, y, cardW, cardH);
			}

			if (rowBorderWidth > 0) {
				ctx.strokeStyle = rowBorderColor;
				ctx.lineWidth = rowBorderWidth;
				ctx.strokeRect(x, y, cardW, cardH);
			}

			// Top centered Tier Badge
			const tier = TIER_STYLES[sk.grade] ?? TIER_STYLES['BẬC S+'];
			const badgeW = Math.min(cardW - 14, 72);
			const badgeX = x + (cardW - badgeW) / 2;
			ctx.fillStyle = tier.bg;
			ctx.fillRect(badgeX, y + 3, badgeW, 16);
			ctx.strokeStyle = tier.border;
			ctx.lineWidth = 1;
			ctx.strokeRect(badgeX, y + 3, badgeW, 16);
			ctx.fillStyle = tier.text;
			ctx.font = 'bold 9px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText(sk.grade, x + cardW / 2, y + 14);

			// Bottom gradient & centered skin name
			const botGrad = ctx.createLinearGradient(x, y + cardH - 42, x, y + cardH);
			botGrad.addColorStop(0, 'rgba(0,0,0,0)');
			botGrad.addColorStop(0.45, 'rgba(0,0,0,0.82)');
			botGrad.addColorStop(1, 'rgba(0,0,0,0.94)');
			ctx.fillStyle = botGrad;
			ctx.fillRect(x, y + cardH - 42, cardW, 42);

			ctx.fillStyle = '#ffffff';
			ctx.font = 'bold 10px sans-serif';
			ctx.fillText(sk.skin_name.slice(0, 16), x + cardW / 2, y + cardH - 10);
			if (sk.hero_name) {
				ctx.fillStyle = '#93c5fd';
				ctx.font = 'bold 9px sans-serif';
				ctx.fillText(sk.hero_name.slice(0, 16), x + cardW / 2, y + cardH - 23);
			}
			ctx.textAlign = 'left';
		}

		// Optional diagonal watermark
		if (watermarkText.trim()) {
			ctx.save();
			ctx.globalAlpha = 0.18;
			ctx.fillStyle = '#ffffff';
			ctx.font = 'bold 28px sans-serif';
			ctx.rotate((-24 * Math.PI) / 180);
			for (let wy = -canvasH; wy < canvasH * 2; wy += 180) {
				for (let wx = -canvasW; wx < canvasW * 2; wx += 320) {
					ctx.fillText(watermarkText.trim(), wx, wy);
				}
			}
			ctx.restore();
		}

		if (outerBorderWidth > 0) {
			ctx.strokeStyle = outerBorderColor;
			ctx.lineWidth = outerBorderWidth * 2;
			ctx.strokeRect(outerBorderWidth, outerBorderWidth, canvasW - outerBorderWidth * 2, canvasH - outerBorderWidth * 2);
		}
		ctx.filter = 'none';
		return canvas;
	}, [
		accMode,
		avatarUrl,
		bgColor,
		brightness,
		columns,
		currentRank,
		customStatsBgUrl,
		heroCount,
		levelText,
		matchesCount,
		outerBorderColor,
		outerBorderWidth,
		peakRank,
		reputationText,
		rowBorderColor,
		rowBorderWidth,
		rows,
		showProfileCard,
		showRegStatBoxes,
		showRegSubStrip,
		skinCount,
		skins,
		watermarkText,
		winrateText,
	]);

	const handleExportPng = async () => {
		if (skins.length === 0 && !avatarUrl && !customStatsBgUrl) {
			toast.error('Vui lòng tải ảnh Skin hoặc thêm danh sách Skin trước khi xuất ảnh');
			return;
		}
		setExporting(true);
		try {
			const canvas = await drawBannerToCanvas();
			const pngUrl = canvas.toDataURL('image/png');
			const a = document.createElement('a');
			a.href = pngUrl;
			a.download = `banner-lien-quan-${accMode === 'ACC REG' ? 'reg' : 'log'}-${Date.now()}.png`;
			a.click();
			setStatusText(`Đã xuất ảnh PNG (${canvas.width}×${canvas.height}px) thành công!`);
			toast.success(`Đã xuất ảnh Banner (${canvas.width}×${canvas.height}px)!`);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Xuất ảnh thất bại');
		} finally {
			setExporting(false);
		}
	};

	const regMainSkin = skins.find((s) => s.image_url) ?? skins[0];
	const regSubStrip = skins.slice(0, 6);

	return (
		<div className="skin-studio-wrap skin-studio-dark">
			{/* Top Studio Bar */}
			<div className="skin-studio-topbar">
				<div className="skin-studio-top-left">
					<span className="skin-studio-brand">⚡ STUDIO GHÉP ẢNH LIÊN QUÂN</span>
					<span className="skin-studio-price-chip">
						{apiPrice > 0 ? `${apiPrice.toLocaleString('vi-VN')}đ` : 'Miễn phí 100%'}
					</span>
				</div>

				<div className="skin-studio-mode-group">
					<button
						type="button"
						onClick={() => handleSwitchMode('ACC LOG')}
						className={`skin-studio-mode-btn ${accMode === 'ACC LOG' ? 'active-log' : ''}`}
					>
						🔥 ACC LOG (Lưới 18 cột)
					</button>
					<button
						type="button"
						onClick={() => handleSwitchMode('ACC REG')}
						className={`skin-studio-mode-btn ${accMode === 'ACC REG' ? 'active-reg' : ''}`}
					>
						⭐ ACC REG (Splash + 6 Skin)
					</button>
				</div>

				<div className="skin-studio-top-right">
					<label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontWeight: 700, color: '#e2e8f0' }}>
						<span>☀️ Độ sáng</span>
						<input
							type="range"
							min={50}
							max={150}
							value={brightness}
							onChange={(e) => setBrightness(Number(e.target.value))}
							style={{ width: '90px', accentColor: '#38bdf8' }}
						/>
						<span>{brightness}%</span>
					</label>

					<button
						type="button"
						onClick={handleResetAll}
						style={{
							padding: '5px 11px',
							borderRadius: '8px',
							border: '1px solid #334155',
							background: '#1e293b',
							color: '#f8fafc',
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
				{/* Left Studio Controls */}
				<div className="skin-studio-controls">
					{/* Step 1: Add Skin Images / Text */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">1. TẢI ẢNH SKIN / THÊM SKIN VÀO LƯỚI</div>
						<button
							type="button"
							onClick={() => skinFilesInputRef.current?.click()}
							className="skin-studio-btn skin-studio-btn--green"
						>
							🖼️ Chọn Nhiều Ảnh Skin Từ Máy...
						</button>
						<input
							ref={skinFilesInputRef}
							type="file"
							accept="image/*"
							multiple
							onChange={(e) => {
								void handleUploadSkinImages(e.target.files);
								e.target.value = '';
							}}
							style={{ display: 'none' }}
						/>

						<div style={{ display: 'grid', gridTemplateColumns: '1fr 0.75fr 84px', gap: '5px' }}>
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
								{TIER_OPTIONS.map((t) => (
									<option key={t} value={t}>{t}</option>
								))}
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
								style={{ background: '#2563eb', color: '#fff', border: 'none' }}
							>
								+ Thêm
							</button>
						</div>

						<textarea
							rows={2}
							placeholder="Hoặc dán nhiều tên skin (mỗi dòng 1 skin)..."
							value={textInput}
							onChange={(e) => setTextInput(e.target.value)}
							className="skin-studio-input"
							style={{ resize: 'vertical' }}
						/>
						<button
							type="button"
							onClick={handleAddFromText}
							className="skin-studio-btn skin-studio-btn--blue"
						>
							+ Nạp Danh Sách Tên Skin
						</button>
					</div>

					{/* Step 2: Avatar & Profile Stats */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">2. AVATAR &amp; BẢNG THÔNG SỐ LIÊN QUÂN</div>
						<div style={{ display: 'flex', gap: '6px' }}>
							<button
								type="button"
								onClick={() => avatarInputRef.current?.click()}
								className="skin-studio-btn skin-studio-btn--purple"
								style={{ flex: 1 }}
							>
								🖼️ Chọn Ảnh Avatar...
							</button>
							<button
								type="button"
								onClick={() => setAvatarUrl('')}
								className="skin-studio-btn skin-studio-btn--red"
								style={{ width: 'auto', padding: '8px 12px' }}
							>
								🗑️
							</button>
							<input
								ref={avatarInputRef}
								type="file"
								accept="image/*"
								onChange={async (e) => {
									const f = e.target.files?.[0];
									if (f) setAvatarUrl(await readFileAsDataUrl(f));
									e.target.value = '';
								}}
								style={{ display: 'none' }}
							/>
						</div>

						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
							<div>
								<label style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700 }}>Level</label>
								<input type="text" value={levelText} onChange={(e) => setLevelText(e.target.value)} className="skin-studio-input" />
							</div>
							<div>
								<label style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700 }}>Tướng</label>
								<input type="number" min={0} value={heroCount} onChange={(e) => setHeroCount(Number(e.target.value))} className="skin-studio-input" />
							</div>
							<div>
								<label style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700 }}>Skin</label>
								<input type="number" min={0} value={skinCount} onChange={(e) => setSkinCount(Number(e.target.value))} className="skin-studio-input" />
							</div>
						</div>

						{accMode === 'ACC LOG' ? (
							<>
								<label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0', cursor: 'pointer' }}>
									<input type="checkbox" checked={showProfileCard} onChange={(e) => setShowProfileCard(e.target.checked)} />
									<span>Hiện ô Avatar (Hàng 1) &amp; Thông số (Hàng 2)</span>
								</label>

								<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
									<input type="text" placeholder="Rank hiện tại" value={currentRank} onChange={(e) => setCurrentRank(e.target.value)} className="skin-studio-input" />
									<input type="text" placeholder="Rank lịch sử" value={peakRank} onChange={(e) => setPeakRank(e.target.value)} className="skin-studio-input" />
								</div>
								<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
									<input type="text" placeholder="Số trận" value={matchesCount} onChange={(e) => setMatchesCount(e.target.value)} className="skin-studio-input" />
									<input type="text" placeholder="Tỷ lệ thắng" value={winrateText} onChange={(e) => setWinrateText(e.target.value)} className="skin-studio-input" />
									<input type="text" placeholder="Uy tín" value={reputationText} onChange={(e) => setReputationText(e.target.value)} className="skin-studio-input" />
								</div>

								<div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
									<button
										type="button"
										onClick={() => statsBgInputRef.current?.click()}
										className="skin-studio-btn skin-studio-btn--amber"
										style={{ flex: 1, padding: '7px 10px', fontSize: '0.75rem' }}
									>
										✨ Hoặc Tải Ảnh Thông Số Riêng...
									</button>
									{customStatsBgUrl && (
										<button
											type="button"
											onClick={() => setCustomStatsBgUrl('')}
											className="skin-studio-btn skin-studio-btn--red"
											style={{ width: 'auto', padding: '7px 10px' }}
										>
											✕
										</button>
									)}
									<input
										ref={statsBgInputRef}
										type="file"
										accept="image/*"
										onChange={async (e) => {
											const f = e.target.files?.[0];
											if (f) setCustomStatsBgUrl(await readFileAsDataUrl(f));
											e.target.value = '';
										}}
										style={{ display: 'none' }}
									/>
								</div>
							</>
						) : (
							<>
								<label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0', cursor: 'pointer' }}>
									<input type="checkbox" checked={showRegStatBoxes} onChange={(e) => setShowRegStatBoxes(e.target.checked)} />
									<span>Vẽ 2 Ô Thông Số (Tướng / Skin)</span>
								</label>
								<label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0', cursor: 'pointer' }}>
									<input type="checkbox" checked={showRegSubStrip} onChange={(e) => setShowRegSubStrip(e.target.checked)} />
									<span>Hiện Dải 6 Skin Con (Tầng 2)</span>
								</label>
							</>
						)}
					</div>

					{/* Step 3: Layout & Borders */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">3. BỐ CỤC LƯỚI &amp; VIỀN BANNER</div>
						{accMode === 'ACC LOG' && (
							<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0' }}>
								<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
									<span>Số cột:</span>
									<input
										type="number"
										min={4}
										max={24}
										value={columns}
										onChange={(e) => setColumns(Math.min(24, Math.max(4, Number(e.target.value) || 18)))}
										className="skin-studio-input"
										style={{ width: '68px', padding: '4px 6px' }}
									/>
								</label>
								<label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
									<span>Số hàng:</span>
									<input
										type="number"
										min={1}
										max={20}
										value={rows}
										onChange={(e) => setRows(Math.min(20, Math.max(1, Number(e.target.value) || 6)))}
										className="skin-studio-input"
										style={{ width: '68px', padding: '4px 6px' }}
									/>
								</label>
							</div>
						)}

						<div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0' }}>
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
										style={{ width: '56px', padding: '4px 6px' }}
									/>
									<span>px</span>
									<input
										type="color"
										value={outerBorderColor}
										onChange={(e) => setOuterBorderColor(e.target.value)}
										style={{ width: '30px', height: '24px', border: 'none', cursor: 'pointer', background: 'transparent' }}
									/>
								</div>
							</div>

							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
								<span>Viền Ô Skin:</span>
								<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
									<input
										type="number"
										min={0}
										max={12}
										value={rowBorderWidth}
										onChange={(e) => setRowBorderWidth(Number(e.target.value))}
										className="skin-studio-input"
										style={{ width: '56px', padding: '4px 6px' }}
									/>
									<span>px</span>
									<input
										type="color"
										value={rowBorderColor}
										onChange={(e) => setRowBorderColor(e.target.value)}
										style={{ width: '30px', height: '24px', border: 'none', cursor: 'pointer', background: 'transparent' }}
									/>
								</div>
							</div>

							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
								<span>Màu nền:</span>
								<input
									type="color"
									value={bgColor}
									onChange={(e) => setBgColor(e.target.value)}
									style={{ width: '48px', height: '24px', border: 'none', cursor: 'pointer', background: 'transparent' }}
								/>
							</div>

							<input
								type="text"
								placeholder="Chữ đóng dấu (Watermark - tùy chọn)..."
								value={watermarkText}
								onChange={(e) => setWatermarkText(e.target.value)}
								className="skin-studio-input"
							/>
						</div>
					</div>

					{/* Step 4: Instant PNG Export */}
					<div className="skin-studio-box">
						<div className="skin-studio-box-title">4. XUẤT ẢNH BANNER HOÀN CHỈNH</div>
						<button
							type="button"
							disabled={exporting}
							onClick={() => void handleExportPng()}
							className="skin-studio-btn skin-studio-btn--green"
							style={{ padding: '12px 14px', fontSize: '0.86rem' }}
						>
							{exporting ? '⏳ Đang render ảnh PNG...' : `📥 XUẤT & TẢI ẢNH PNG (${skins.length} SKIN)`}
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
								🖼️ Xem Trước Ghép Ảnh
							</button>
							<button
								type="button"
								onClick={() => setActiveTab('list')}
								className={`skin-studio-tab ${activeTab === 'list' ? 'active' : ''}`}
							>
								📋 Danh Sách &amp; Thứ Tự ( {skins.length} )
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
						<span>⚡ Kéo thả trực tiếp các ô Skin để đổi vị trí | Bấm vào từng Skin để cắt/zoom căn khuôn mặt &amp; đổi bậc</span>
						<span style={{ color: '#64748b' }}>
							{accMode === 'ACC REG' ? 'ACC REG (1032×492px)' : `Lưới chuẩn ${columns} cột × ${rows} hàng`}
						</span>
					</div>

					{activeTab === 'preview' ? (
						<div
							className="skin-studio-canvas-area"
							style={{ overflowX: zoomMode === 'scroll' ? 'auto' : 'hidden' }}
						>
							{skins.length === 0 && !avatarUrl && !customStatsBgUrl ? (
								<div style={{ textAlign: 'center', padding: '72px 20px', color: '#64748b' }}>
									<div style={{ fontSize: '2.2rem', marginBottom: '8px' }}>🖼️</div>
									<div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#0f172a', marginBottom: '6px' }}>
										Chưa có hình ảnh Skin để ghép
									</div>
									<div style={{ fontSize: '0.86rem', maxWidth: '460px', margin: '0 auto 14px' }}>
										Bấm &ldquo;Chọn Nhiều Ảnh Skin Từ Máy&rdquo; ở cột bên trái để tự động xếp lưới chuẩn Liên Quân 18 cột, kéo thả đổi vị trí và chỉnh sửa từng ô.
									</div>
									<button
										type="button"
										onClick={() => skinFilesInputRef.current?.click()}
										style={{
											padding: '10px 20px',
											borderRadius: '10px',
											border: 'none',
											background: 'var(--gradient-primary)',
											color: '#fff',
											fontWeight: 800,
											cursor: 'pointer',
										}}
									>
										+ Chọn Nhiều Ảnh Skin Ngay
									</button>
								</div>
							) : accMode === 'ACC REG' ? (
								/* ACC REG Preview */
								<div
									style={{
										position: 'relative',
										aspectRatio: '1032 / 492',
										minWidth: zoomMode === 'scroll' ? '960px' : '100%',
										background: bgColor,
										border: `${outerBorderWidth}px solid ${outerBorderColor}`,
										borderRadius: '8px',
										overflow: 'hidden',
										filter: `brightness(${brightness}%)`,
										boxSizing: 'border-box',
									}}
								>
									{regMainSkin?.image_url && (
										<img
											src={regMainSkin.image_url}
											alt={regMainSkin.skin_name}
											style={{
												position: 'absolute',
												inset: 0,
												width: '100%',
												height: '100%',
												objectFit: 'cover',
												objectPosition: `${regMainSkin.crop_x}% ${regMainSkin.crop_y}%`,
												transform: `scale(${regMainSkin.zoom / 100})`,
											}}
										/>
									)}
									<div
										style={{
											position: 'absolute',
											inset: 0,
											background: `linear-gradient(90deg, ${bgColor} 22%, rgba(10,21,41,0.45) 55%, transparent 100%)`,
										}}
									/>

									{avatarUrl && (
										<img
											src={avatarUrl}
											alt="Profile"
											style={{
												position: 'relative',
												zIndex: 2,
												margin: '14px',
												width: '21%',
												height: '74%',
												objectFit: 'cover',
												borderRadius: '8px',
												border: `2px solid ${outerBorderColor}`,
											}}
										/>
									)}

									{showRegStatBoxes && (
										<div style={{ position: 'absolute', left: '14px', bottom: '14px', zIndex: 3, display: 'flex', gap: '8px' }}>
											<div style={{ padding: '7px 14px', background: 'rgba(15,23,42,0.92)', border: '2px solid #fbbf24', borderRadius: '6px', color: '#fde047', fontWeight: 900, fontStyle: 'italic', fontSize: '0.95rem' }}>
												Tướng: {heroCount}
											</div>
											<div style={{ padding: '7px 14px', background: 'rgba(15,23,42,0.92)', border: '2px solid #fbbf24', borderRadius: '6px', color: '#fde047', fontWeight: 900, fontStyle: 'italic', fontSize: '0.95rem' }}>
												Skin: {skinCount}
											</div>
										</div>
									)}

									{showRegSubStrip && regSubStrip.length > 0 && (
										<div
											style={{
												position: 'absolute',
												right: '14px',
												bottom: '14px',
												zIndex: 3,
												display: 'grid',
												gridTemplateColumns: `repeat(${regSubStrip.length}, minmax(60px, 94px))`,
												gap: '6px',
											}}
										>
											{regSubStrip.map((sk, idx) => {
												const tier = TIER_STYLES[sk.grade] ?? TIER_STYLES['BẬC S+'];
												return (
													<div
														key={sk.id}
														draggable
														onDragStart={() => setDragIdx(idx)}
														onDragOver={(e) => e.preventDefault()}
														onDrop={() => handleDropOnSkin(idx)}
														onClick={() => setEditingSkin(sk)}
														style={{
															position: 'relative',
															aspectRatio: '3 / 4',
															borderRadius: '5px',
															overflow: 'hidden',
															border: `${rowBorderWidth}px solid ${rowBorderColor}`,
															background: '#1e293b',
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
																	objectPosition: `${sk.crop_x}% ${sk.crop_y}%`,
																	transform: `scale(${sk.zoom / 100})`,
																}}
															/>
														)}
														<span
															style={{
																position: 'absolute',
																top: '3px',
																left: '50%',
																transform: 'translateX(-50%)',
																padding: '1px 6px',
																borderRadius: '3px',
																background: tier.bg,
																color: tier.text,
																border: `1px solid ${tier.border}`,
																fontSize: '0.52rem',
																fontWeight: 900,
																whiteSpace: 'nowrap',
															}}
														>
															{sk.grade}
														</span>
														<div
															style={{
																position: 'absolute',
																inset: 'auto 0 0 0',
																padding: '3px 4px',
																background: 'rgba(0,0,0,0.85)',
																color: '#fff',
																fontSize: '0.58rem',
																fontWeight: 700,
																textAlign: 'center',
																overflow: 'hidden',
																textOverflow: 'ellipsis',
																whiteSpace: 'nowrap',
															}}
														>
															{sk.skin_name}
														</div>
													</div>
												);
											})}
										</div>
									)}
								</div>
							) : (
								/* Authentic 18-col Liên Quân Collage Grid */
								<div
									style={{
										background: bgColor,
										border: `${outerBorderWidth}px solid ${outerBorderColor}`,
										borderRadius: '8px',
										padding: '6px',
										filter: `brightness(${brightness}%)`,
										minWidth: zoomMode === 'scroll' ? `${Math.max(1180, columns * 74)}px` : '100%',
										boxSizing: 'border-box',
									}}
								>
									<div
										style={{
											display: 'grid',
											gridTemplateColumns: `repeat(${Math.max(4, columns)}, minmax(0, 1fr))`,
											gap: '3px',
										}}
									>
										{/* Row 1 Col 1: Avatar Card */}
										{showProfileCard && (
											<div
												onClick={() => avatarInputRef.current?.click()}
												title="Bấm để đổi ảnh Avatar"
												style={{
													position: 'relative',
													aspectRatio: '104 / 148',
													borderRadius: '4px',
													overflow: 'hidden',
													border: `${rowBorderWidth}px solid ${rowBorderColor}`,
													background: '#1e293b',
													cursor: 'pointer',
													gridColumn: '1 / 2',
													gridRow: '1 / 2',
												}}
											>
												{avatarUrl ? (
													<img
														src={avatarUrl}
														alt="Avatar"
														style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
													/>
												) : (
													<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.62rem', fontWeight: 800, textAlign: 'center', padding: '4px' }}>
														+ AVATAR
													</div>
												)}
												{levelText && (
													<span
														style={{
															position: 'absolute',
															right: '2px',
															bottom: '2px',
															padding: '1px 4px',
															borderRadius: '3px',
															background: 'rgba(15, 23, 42, 0.88)',
															color: '#fde047',
															fontSize: '0.56rem',
															fontWeight: 900,
														}}
													>
														{levelText}
													</span>
												)}
											</div>
										)}

										{/* Row 2 Cols 1-4: Profile Stats Card */}
										{showProfileCard && (
											<div
												onClick={() => statsBgInputRef.current?.click()}
												title="Bảng thông số (bấm để tải ảnh thông số riêng hoặc sửa ở cột trái)"
												style={{
													gridColumn: '1 / span 4',
													gridRow: '2 / 3',
													borderRadius: '4px',
													overflow: 'hidden',
													border: `${rowBorderWidth}px solid ${rowBorderColor}`,
													background: customStatsBgUrl
														? `url(${customStatsBgUrl}) center/cover no-repeat`
														: 'linear-gradient(135deg, #0f2547 0%, #1e3a6e 100%)',
													padding: '6px 8px',
													display: 'flex',
													alignItems: 'center',
													gap: '8px',
													cursor: 'pointer',
													color: '#ffffff',
												}}
											>
												{!customStatsBgUrl && (
													<>
														<div style={{ background: 'rgba(15,23,42,0.58)', borderRadius: '4px', padding: '4px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: '58px' }}>
															<div style={{ fontSize: '0.56rem', color: '#93c5fd', fontWeight: 700 }}>Tướng</div>
															<div style={{ fontSize: '0.92rem', fontWeight: 900, lineHeight: 1.1 }}>{heroCount}</div>
															<div style={{ fontSize: '0.56rem', color: '#93c5fd', fontWeight: 700, marginTop: '3px' }}>Skin</div>
															<div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#fde047', lineHeight: 1.1 }}>{skinCount}</div>
														</div>
														<div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '4px' }}>
															<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.58rem', gap: '4px', flexWrap: 'wrap' }}>
																<span><span style={{ color: '#93c5fd' }}>Hiện tại:</span> <strong>{currentRank}</strong></span>
																<span><span style={{ color: '#93c5fd' }}>Lịch sử:</span> <strong style={{ color: '#fde047' }}>{peakRank}</strong></span>
															</div>
															<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', textAlign: 'center' }}>
																<div>
																	<div style={{ fontSize: '0.78rem', fontWeight: 900 }}>{matchesCount}</div>
																	<div style={{ fontSize: '0.52rem', color: '#93c5fd' }}>Trận</div>
																</div>
																<div>
																	<div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#34d399' }}>{winrateText}</div>
																	<div style={{ fontSize: '0.52rem', color: '#93c5fd' }}>Tỷ lệ thắng</div>
																</div>
																<div>
																	<div style={{ fontSize: '0.78rem', fontWeight: 900 }}>{reputationText}</div>
																	<div style={{ fontSize: '0.52rem', color: '#93c5fd' }}>Uy tín</div>
																</div>
															</div>
														</div>
													</>
												)}
											</div>
										)}

										{/* All Skins */}
										{skins.map((sk, idx) => {
											const tier = TIER_STYLES[sk.grade] ?? TIER_STYLES['BẬC S+'];
											return (
												<div
													key={sk.id}
													draggable
													onDragStart={() => setDragIdx(idx)}
													onDragOver={(e) => e.preventDefault()}
													onDrop={() => handleDropOnSkin(idx)}
													onClick={() => setEditingSkin(sk)}
													title="Kéo thả để đổi vị trí • Bấm để cắt/zoom/sửa bậc"
													style={{
														position: 'relative',
														aspectRatio: '104 / 148',
														borderRadius: '4px',
														overflow: 'hidden',
														border: `${rowBorderWidth}px solid ${rowBorderColor}`,
														background: 'linear-gradient(180deg, #1e3a5f 0%, #0f172a 100%)',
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
																objectPosition: `${sk.crop_x}% ${sk.crop_y}%`,
																transform: `scale(${sk.zoom / 100})`,
																display: 'block',
															}}
														/>
													)}
													<span
														style={{
															position: 'absolute',
															top: '2px',
															left: '50%',
															transform: 'translateX(-50%)',
															padding: '1px 5px',
															borderRadius: '3px',
															background: tier.bg,
															color: tier.text,
															border: `1px solid ${tier.border}`,
															fontSize: '0.48rem',
															fontWeight: 900,
															whiteSpace: 'nowrap',
															maxWidth: '90%',
															overflow: 'hidden',
															textOverflow: 'ellipsis',
														}}
													>
														{sk.grade}
													</span>
													<div
														style={{
															position: 'absolute',
															inset: 'auto 0 0 0',
															padding: '3px 3px',
															background: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.92) 45%)',
															color: '#ffffff',
															fontSize: '0.5rem',
															lineHeight: 1.15,
															textAlign: 'center',
														}}
													>
														{sk.hero_name && (
															<div style={{ color: '#93c5fd', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
																{sk.hero_name}
															</div>
														)}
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
								<div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
									Chưa có skin nào trong danh sách
								</div>
							) : (
								<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
									{skins.map((sk, idx) => {
										const tier = TIER_STYLES[sk.grade] ?? TIER_STYLES['BẬC S+'];
										return (
											<div
												key={sk.id}
												draggable
												onDragStart={() => setDragIdx(idx)}
												onDragOver={(e) => e.preventDefault()}
												onDrop={() => handleDropOnSkin(idx)}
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
													cursor: 'grab',
												}}
											>
												<div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
													<strong>#{idx + 1}</strong>
													{sk.image_url && (
														<img
															src={sk.image_url}
															alt={sk.skin_name}
															style={{ width: '36px', height: '48px', objectFit: 'cover', borderRadius: '5px', border: '1px solid var(--border)' }}
														/>
													)}
													<span
														style={{
															padding: '2px 7px',
															borderRadius: '5px',
															background: tier.bg,
															color: tier.text,
															fontSize: '0.72rem',
															fontWeight: 800,
														}}
													>
														{sk.grade}
													</span>
													<div style={{ minWidth: 0 }}>
														<div style={{ fontWeight: 800, fontSize: '0.86rem' }}>{sk.skin_name}</div>
														<div style={{ fontSize: '0.74rem', color: '#64748b' }}>{sk.hero_name || 'Liên Quân'}</div>
													</div>
												</div>
												<div style={{ display: 'flex', gap: '6px' }}>
													<button type="button" onClick={() => moveSkin(idx, -1)} className="skin-studio-mini-btn">↑</button>
													<button type="button" onClick={() => moveSkin(idx, 1)} className="skin-studio-mini-btn">↓</button>
													<button type="button" onClick={() => setEditingSkin(sk)} className="skin-studio-mini-btn">Cắt / Sửa</button>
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
										);
									})}
								</div>
							)}
						</div>
					)}
				</div>
			</div>

			{/* Modal chỉnh sửa Skin: Cắt ngang/dọc, Zoom, Đổi ảnh, Đổi bậc */}
			{editingSkin && (
				<div className="admin-modal-overlay">
					<div className="admin-modal-card" style={{ maxWidth: '460px' }}>
						<h3 style={{ margin: '0 0 12px', fontSize: '1.08rem', fontWeight: 800 }}>
							Chỉnh sửa &amp; Căn Khung Skin
						</h3>
						<div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
							{editingSkin.image_url && (
								<div style={{ display: 'flex', justifyContent: 'center' }}>
									<div
										style={{
											width: '126px',
											height: '180px',
											borderRadius: '8px',
											overflow: 'hidden',
											border: `2px solid ${rowBorderColor}`,
											position: 'relative',
											background: '#0f172a',
										}}
									>
										<img
											src={editingSkin.image_url}
											alt={editingSkin.skin_name}
											style={{
												width: '100%',
												height: '100%',
												objectFit: 'cover',
												objectPosition: `${editingSkin.crop_x}% ${editingSkin.crop_y}%`,
												transform: `scale(${editingSkin.zoom / 100})`,
											}}
										/>
									</div>
								</div>
							)}

							<div style={{ display: 'flex', gap: '8px' }}>
								<button
									type="button"
									onClick={() => replaceSkinImgRef.current?.click()}
									style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--primary)', background: '#eff6ff', color: 'var(--primary-dark)', fontWeight: 700, cursor: 'pointer' }}
								>
									🖼️ Đổi ảnh khác...
								</button>
								<input
									ref={replaceSkinImgRef}
									type="file"
									accept="image/*"
									onChange={async (e) => {
										const f = e.target.files?.[0];
										if (f) {
											const url = await readFileAsDataUrl(f);
											setEditingSkin({ ...editingSkin, image_url: url });
										}
										e.target.value = '';
									}}
									style={{ display: 'none' }}
								/>
							</div>

							<div>
								<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Tên Skin</label>
								<input
									type="text"
									value={editingSkin.skin_name}
									onChange={(e) => setEditingSkin({ ...editingSkin, skin_name: e.target.value })}
									className="skin-studio-input"
									style={{ background: '#fff', color: '#0f172a', borderColor: '#cbd5e1' }}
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
										style={{ background: '#fff', color: '#0f172a', borderColor: '#cbd5e1' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Bậc Skin</label>
									<select
										value={editingSkin.grade}
										onChange={(e) => setEditingSkin({ ...editingSkin, grade: e.target.value })}
										className="skin-studio-input"
										style={{ background: '#fff', color: '#0f172a', borderColor: '#cbd5e1' }}
									>
										{TIER_OPTIONS.map((t) => (
											<option key={t} value={t}>{t}</option>
										))}
									</select>
								</div>
							</div>

							<div className="admin-grid-3">
								<div>
									<label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700 }}>Ngang ({editingSkin.crop_x}%)</label>
									<input
										type="range"
										min={0}
										max={100}
										value={editingSkin.crop_x}
										onChange={(e) => setEditingSkin({ ...editingSkin, crop_x: Number(e.target.value) })}
										style={{ width: '100%', accentColor: 'var(--primary)' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700 }}>Dọc ({editingSkin.crop_y}%)</label>
									<input
										type="range"
										min={0}
										max={100}
										value={editingSkin.crop_y}
										onChange={(e) => setEditingSkin({ ...editingSkin, crop_y: Number(e.target.value) })}
										style={{ width: '100%', accentColor: 'var(--primary)' }}
									/>
								</div>
								<div>
									<label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700 }}>Zoom ({editingSkin.zoom}%)</label>
									<input
										type="range"
										min={100}
										max={220}
										value={editingSkin.zoom}
										onChange={(e) => setEditingSkin({ ...editingSkin, zoom: Number(e.target.value) })}
										style={{ width: '100%', accentColor: 'var(--primary)' }}
									/>
								</div>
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
