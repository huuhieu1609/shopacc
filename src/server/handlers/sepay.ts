import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { formatUser, getClientIp, requireAuth, type AuthUserWithRelations } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { formatCodeTimestamp, jsonError, jsonOk, parseJsonBody, toNumber } from '@/lib/helpers';
import { checkRateLimit, rateLimitError } from '@/lib/rateLimit';
import type { Prisma } from '@prisma/client';

interface SePaySettings {
  apiToken: string;
  webhookSecret: string;
  baseUrl: string;
  bankAccount: string;
  bankName: string;
  accountName: string;
}

const globalSepay = globalThis as unknown as {
  __shopaccSepaySyncInflight?: Promise<{ transactions: Record<string, unknown>[]; creditedCount: number; creditedTotal: number }>;
};

function normalizeSePayToken(raw: string | undefined): string {
  if (!raw) return '';
  const cleaned = raw
    .trim()
    .replace(/^SEPAY_API_TOKEN\s*=\s*/i, '')
    .replace(/^Bearer\s+/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();
  // Reject Chrome autofill account credentials (e.g. user|pass|mail|pass) or whitespace/placeholder strings
  if (!cleaned || /[\s|@]/.test(cleaned) || cleaned.length < 16) {
    return '';
  }
  return cleaned;
}

async function getSePaySettings(): Promise<SePaySettings> {
  const rows = await prisma.cauHinh.findMany({
    where: {
      khoa: {
        in: [
          'sepay_api_token',
          'sepay_webhook_secret',
          'sepay_base_url',
          'sepay_bank_account',
          'sepay_bank_name',
          'sepay_account_name',
        ],
      },
    },
  });

  const dbMap: Record<string, string> = {};
  for (const r of rows) {
    if (r.gia_tri) dbMap[r.khoa] = r.gia_tri.trim();
  }

  const bankAccount =
    dbMap.sepay_bank_account || process.env.SEPAY_BANK_ACCOUNT?.trim() || '0342211914';
  const bankName =
    dbMap.sepay_bank_name || process.env.SEPAY_BANK_NAME?.trim() || 'MBBank';
  const baseUrl = (
    dbMap.sepay_base_url ||
    process.env.SEPAY_BASE_URL?.trim() ||
    'https://my.sepay.vn/userapi'
  ).replace(/\/+$/, '');
  const apiToken =
    normalizeSePayToken(dbMap.sepay_api_token) ||
    normalizeSePayToken(process.env.SEPAY_API_TOKEN) ||
    '';
  const webhookSecret =
    process.env.SEPAY_WEBHOOK_SECRET?.trim() || dbMap.sepay_webhook_secret || '';

  let accountName = dbMap.sepay_account_name || '';
  if (!accountName) {
    const dbBank =
      (await prisma.taiKhoanNganHang.findFirst({ where: { so_tai_khoan: bankAccount } })) ||
      (await prisma.taiKhoanNganHang.findFirst({
        where: { ten_ngan_hang: { contains: 'MB', mode: 'insensitive' } },
      }));
    accountName = dbBank?.ten_chu_tai_khoan || 'SHOPACC MBBANK';
  }

  return { apiToken, webhookSecret, baseUrl, bankAccount, bankName, accountName };
}

export async function handleSePayThongTin() {
  const cfg = await getSePaySettings();

  return jsonOk({
    bank_name: cfg.bankName,
    bank_display: `${cfg.bankName} (Ngân hàng nhận tự động SePay)`,
    account_number: cfg.bankAccount,
    account_name: cfg.accountName,
    min_amount: 2000,
  });
}

export async function handleGetSePayCauHinh(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;
  if (!formatUser(auth.user, auth.isAdminVerified).is_admin) {
    return jsonError('Chỉ quản trị viên mới có quyền xem cấu hình SePay', 403);
  }

  const cfg = await getSePaySettings();
  const maskedToken = cfg.apiToken
    ? `${cfg.apiToken.slice(0, 6)}...${cfg.apiToken.slice(-4)}`
    : '';

  return jsonOk({
    bank_name: cfg.bankName,
    bank_account: cfg.bankAccount,
    account_name: cfg.accountName,
    base_url: cfg.baseUrl,
    has_token: Boolean(cfg.apiToken),
    masked_token: maskedToken,
  });
}

export async function handleCapNhatSePayCauHinh(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;
  if (!formatUser(auth.user, auth.isAdminVerified).is_admin) {
    return jsonError('Chỉ quản trị viên mới có quyền cập nhật cấu hình SePay', 403);
  }

  const body = await parseJsonBody(req);
  const entries: [string, string | undefined][] = [
    ['sepay_bank_name', body.bank_name !== undefined ? String(body.bank_name).trim() : undefined],
    ['sepay_bank_account', body.bank_account !== undefined ? String(body.bank_account).trim() : undefined],
    ['sepay_account_name', body.account_name !== undefined ? String(body.account_name).trim() : undefined],
    ['sepay_base_url', body.base_url !== undefined ? String(body.base_url).trim() : undefined],
  ];

  // Only update token when admin enters a valid non-empty value (ignore Chrome password autofill)
  if (body.api_token && String(body.api_token).trim() !== '') {
    const cleanToken = normalizeSePayToken(String(body.api_token));
    if (!cleanToken) {
      return jsonError(
        'SePay API Token không hợp lệ (có thể trình duyệt đã tự điền nhầm mật khẩu acc). Vui lòng để trống hoặc dán đúng Token từ my.sepay.vn!',
        422,
      );
    }
    entries.push(['sepay_api_token', cleanToken]);
  }

  for (const [khoa, giaTri] of entries) {
    if (giaTri !== undefined) {
      await prisma.cauHinh.upsert({
        where: { khoa },
        update: { gia_tri: giaTri },
        create: { khoa, gia_tri: giaTri },
      });
    }
  }

  return handleGetSePayCauHinh(req);
}

async function processSePayTransaction(
  txData: Record<string, unknown>,
  preferredUser: AuthUserWithRelations | null,
  expectedBankAccount: string,
): Promise<number> {
  const rawId = String(txData.id || '').trim();
  const sepayTxId = `SEPAY-${rawId}`;
  // Reject forged or synthetic IDs; real SePay transaction IDs are non-empty and never start with wh_
  if (!rawId || rawId.startsWith('wh_')) return 0;

  const txAccount = String(txData.account_number || '').replace(/\s+/g, '');
  const cleanExpectedAccount = expectedBankAccount.replace(/\s+/g, '');
  if (txAccount && cleanExpectedAccount && txAccount !== cleanExpectedAccount) {
    return 0;
  }

  const alreadyProcessed = await prisma.giaoDichThanhToan.findFirst({
    where: { ma_giao_dich_ngoai: sepayTxId },
  });
  if (alreadyProcessed) return 0;

  const amountIn = toNumber(txData.amount_in, 0);
  const content = String(txData.transaction_content || '').toUpperCase();
  const contentCompact = content.replace(/[^A-Z0-9]/g, '');
  if (!Number.isFinite(amountIn) || amountIn < 2000 || !contentCompact) return 0;

  // 1. Match pending deposit order by unique NAP... code (never match short/arbitrary memo substrings)
  const pendingDeposits = await prisma.napTien.findMany({
    where: {
      trang_thai: 'cho_xu_ly',
      ...(preferredUser ? { id_nguoi_dung: preferredUser.id_nguoi_dung } : {}),
    },
    orderBy: { id_nap_tien: 'desc' },
  });

  let matchedDeposit = null;
  for (const dep of pendingDeposits) {
    const code = String(dep.ma_giao_dich || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length >= 10 && contentCompact.includes(code)) {
      matchedDeposit = dep;
      break;
    }
  }

  // 2. Fallback: exact boundary match for "SHOPACC <USERNAME>" (longest username first to prevent prefix collisions)
  let targetUserId: number | null = matchedDeposit?.id_nguoi_dung ?? null;
  if (!targetUserId) {
    const candidates = (
      preferredUser
        ? [{ id_nguoi_dung: preferredUser.id_nguoi_dung, ten_dang_nhap: preferredUser.ten_dang_nhap }]
        : await prisma.nguoiDung.findMany({
            select: { id_nguoi_dung: true, ten_dang_nhap: true },
          })
    ).sort((a, b) => b.ten_dang_nhap.length - a.ten_dang_nhap.length);

    const normalizedRaw = content.replace(/[^A-Z0-9]+/g, ' ');
    for (const u of candidates) {
      const unameCompact = u.ten_dang_nhap.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!unameCompact || unameCompact.length < 2) continue;
      const boundaryPattern = new RegExp(`(?:^|\\s)SHOPACC\\s*${unameCompact}(?:\\s|$)`);
      if (boundaryPattern.test(normalizedRaw) || contentCompact.includes(`SHOPACC${unameCompact}`)) {
        targetUserId = u.id_nguoi_dung;
        break;
      }
    }
  }

  if (!targetUserId) return 0;

  const now = new Date();
  const ptBank = await prisma.phuongThucThanhToan.findFirst({
    where: { ma_phuong_thuc: 'chuyen_khoan_ngan_hang' },
  });
  const anyPt = ptBank || (await prisma.phuongThucThanhToan.findFirst());
  if (!anyPt) return 0;

  const credited = await prisma.$transaction(async (tx) => {
    const dup = await tx.giaoDichThanhToan.findFirst({
      where: { ma_giao_dich_ngoai: sepayTxId },
    });
    if (dup) return 0;

    let napTien;
    if (matchedDeposit) {
      // Atomically claim the pending deposit so concurrent webhook + polling cannot double-credit
      const claimed = await tx.napTien.updateMany({
        where: { id_nap_tien: matchedDeposit.id_nap_tien, trang_thai: 'cho_xu_ly' },
        data: {
          so_tien: amountIn,
          trang_thai: 'thanh_cong',
          thoi_gian_thanh_toan: now,
        },
      });
      if (claimed.count !== 1) return 0;
      napTien = await tx.napTien.findUniqueOrThrow({
        where: { id_nap_tien: matchedDeposit.id_nap_tien },
      });
    } else {
      napTien = await tx.napTien.create({
        data: {
          id_nguoi_dung: targetUserId!,
          id_phuong_thuc_thanh_toan: anyPt.id_phuong_thuc_thanh_toan,
          ma_giao_dich: `NAP${formatCodeTimestamp(now)}${crypto.randomInt(10, 100)}`,
          so_tien: amountIn,
          noi_dung_chuyen_khoan: content,
          trang_thai: 'thanh_cong',
          thoi_gian_thanh_toan: now,
          ngay_tao: now,
        },
      });
    }

    let vi = await tx.viTien.findUnique({
      where: { id_nguoi_dung: targetUserId! },
    });
    if (!vi) {
      vi = await tx.viTien.create({
        data: {
          id_nguoi_dung: targetUserId!,
          so_du: 0,
          trang_thai: 'hoat_dong',
        },
      });
    }

    const updatedVi = await tx.viTien.update({
      where: { id_vi_tien: vi.id_vi_tien },
      data: { so_du: { increment: amountIn } },
    });
    const soDuSau = toNumber(updatedVi.so_du);
    const soDuTruoc = soDuSau - amountIn;

    await tx.giaoDichVi.create({
      data: {
        id_vi_tien: vi.id_vi_tien,
        loai_giao_dich: 'nap_tien',
        so_tien: amountIn,
        so_du_truoc: soDuTruoc,
        so_du_sau: soDuSau,
        ma_tham_chieu: napTien.ma_giao_dich,
        mo_ta: `Nạp tiền tự động MB Bank qua SePay (${sepayTxId})`,
        trang_thai: 'thanh_cong',
        ngay_tao: now,
      },
    });

    await tx.giaoDichThanhToan.create({
      data: {
        id_don_hang: null,
        id_nap_tien: napTien.id_nap_tien,
        id_phuong_thuc_thanh_toan: anyPt.id_phuong_thuc_thanh_toan,
        ma_giao_dich_ngoai: sepayTxId,
        so_tien: amountIn,
        noi_dung: content,
        du_lieu_phan_hoi: txData as Prisma.InputJsonValue,
        trang_thai: 'thanh_cong',
        ngay_thanh_toan: now,
        ngay_tao: now,
      },
    });

    return amountIn;
  }, { maxWait: 10000, timeout: 30000 });

  if (credited > 0) {
    forgetCache(HOME_CACHE_KEY);
  }
  return credited;
}

async function syncFromVerifiedSePayApi(
  cfg: SePaySettings,
  preferredUser: AuthUserWithRelations | null,
): Promise<{ transactions: Record<string, unknown>[]; creditedCount: number; creditedTotal: number }> {
  const res = await fetch(
    `${cfg.baseUrl}/transactions/list?account_number=${encodeURIComponent(cfg.bankAccount)}&limit=20`,
    {
      headers: {
        Authorization: `Bearer ${cfg.apiToken}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    },
  );

  if (!res.ok) {
    throw new Error(`SePay trả về lỗi HTTP ${res.status}`);
  }

  const payload = (await res.json()) as { transactions?: Record<string, unknown>[] };
  const transactions = Array.isArray(payload.transactions) ? payload.transactions : [];
  let creditedCount = 0;
  let creditedTotal = 0;

  for (const tx of transactions) {
    const amountIn = toNumber(tx.amount_in, 0);
    if (amountIn < 2000) continue;

    const credited = await processSePayTransaction(tx, preferredUser, cfg.bankAccount);
    if (credited > 0) {
      creditedCount++;
      creditedTotal += credited;
    }
  }

  return { transactions, creditedCount, creditedTotal };
}

export async function handleSePayKiemTra(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const ip = getClientIp(req);
  const rlUser = checkRateLimit(`sepay-check-u:${auth.user.id_nguoi_dung}`, 15, 60_000);
  if (!rlUser.allowed) return rateLimitError(rlUser.retryAfterSec);
  const rlIp = checkRateLimit(`sepay-check-ip:${ip}`, 30, 60_000);
  if (!rlIp.allowed) return rateLimitError(rlIp.retryAfterSec);

  const cfg = await getSePaySettings();

  if (!cfg.apiToken) {
    return jsonError(
      'Chưa cấu hình SEPAY_API_TOKEN. Vui lòng nhập SePay API Token trong Admin → Cấu hình Website hoặc biến môi trường.',
      500,
    );
  }

  let syncRes: { transactions: Record<string, unknown>[]; creditedCount: number; creditedTotal: number };
  try {
    syncRes = await syncFromVerifiedSePayApi(cfg, auth.user);
  } catch (err) {
    return jsonError(`Không thể kết nối tới SePay: ${err instanceof Error ? err.message : 'Unknown error'}`, 502);
  }

  const vi = await prisma.viTien.findUnique({
    where: { id_nguoi_dung: auth.user.id_nguoi_dung },
  });

  const formattedTotal = new Intl.NumberFormat('vi-VN').format(syncRes.creditedTotal);

  return jsonOk(
    {
      matched_count: syncRes.creditedCount,
      credited_amount: syncRes.creditedTotal,
      so_du_moi: toNumber(vi?.so_du, 0),
      transactions_checked: syncRes.transactions.length,
    },
    syncRes.creditedCount > 0
      ? `Nạp tiền thành công +${formattedTotal}đ qua SePay!`
      : 'Chưa phát hiện giao dịch chuyển khoản mới khớp với tài khoản của bạn.',
  );
}

function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function handleSePayWebhook(req: Request) {
  const ip = getClientIp(req);
  const rlIp = checkRateLimit(`sepay-wh-ip:${ip}`, 20, 60_000);
  if (!rlIp.allowed) return rateLimitError(rlIp.retryAfterSec);

  const cfg = await getSePaySettings();

  // If SEPAY_WEBHOOK_SECRET is configured, strictly verify Authorization header (Apikey <secret> or Bearer <secret>)
  if (cfg.webhookSecret) {
    const rawHeader =
      req.headers.get('authorization') ||
      req.headers.get('Authorization') ||
      req.headers.get('x-webhook-secret') ||
      '';
    const providedSecret = rawHeader
      .replace(/^(Apikey|Bearer)\s+/i, '')
      .trim();
    if (!providedSecret || !timingSafeSecretMatch(providedSecret, cfg.webhookSecret)) {
      return jsonError('Webhook signature / API key không hợp lệ', 401);
    }
  }

  if (!cfg.apiToken) {
    return jsonError('SePay API Token chưa được cấu hình để xác thực giao dịch', 503);
  }

  // SECURITY: Never trust transferAmount / content / id directly from incoming webhook body.
  // Always verify directly against SePay's authenticated REST API (with in-flight deduplication).
  await parseJsonBody(req);
  try {
    if (!globalSepay.__shopaccSepaySyncInflight) {
      globalSepay.__shopaccSepaySyncInflight = syncFromVerifiedSePayApi(cfg, null).finally(() => {
        globalSepay.__shopaccSepaySyncInflight = undefined;
      });
    }
    const syncRes = await globalSepay.__shopaccSepaySyncInflight;
    return jsonOk({ credited: syncRes.creditedTotal }, 'Webhook verified & processed');
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Không thể xác thực giao dịch với SePay', 502);
  }
}
