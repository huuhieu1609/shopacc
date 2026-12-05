import { prisma } from '@/lib/prisma';
import { formatUser, requireAuth, type AuthUserWithRelations } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { formatCodeTimestamp, jsonError, jsonOk, parseJsonBody, toNumber } from '@/lib/helpers';
import type { Prisma } from '@prisma/client';

interface SePaySettings {
  apiToken: string;
  baseUrl: string;
  bankAccount: string;
  bankName: string;
  accountName: string;
}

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

  let accountName = dbMap.sepay_account_name || '';
  if (!accountName) {
    const dbBank =
      (await prisma.taiKhoanNganHang.findFirst({ where: { so_tai_khoan: bankAccount } })) ||
      (await prisma.taiKhoanNganHang.findFirst({
        where: { ten_ngan_hang: { contains: 'MB', mode: 'insensitive' } },
      }));
    accountName = dbBank?.ten_chu_tai_khoan || 'SHOPACC MBBANK';
  }

  return { apiToken, baseUrl, bankAccount, bankName, accountName };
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
): Promise<number> {
  const rawId = String(txData.id || '').trim();
  const sepayTxId = `SEPAY-${rawId}`;
  if (!rawId) return 0;

  const alreadyProcessed = await prisma.giaoDichThanhToan.findFirst({
    where: { ma_giao_dich_ngoai: sepayTxId },
  });
  if (alreadyProcessed) return 0;

  const amountIn = toNumber(txData.amount_in, 0);
  const content = String(txData.transaction_content || '').toUpperCase();
  const contentCompact = content.replace(/[^A-Z0-9]/g, '');
  if (amountIn < 2000 || !contentCompact) return 0;

  // 1. Match pending deposit order (prioritize exact ma_giao_dich match before generic memo)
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
    if (code && contentCompact.includes(code)) {
      matchedDeposit = dep;
      break;
    }
  }

  if (!matchedDeposit) {
    for (const dep of pendingDeposits) {
      const memo = String(dep.noi_dung_chuyen_khoan || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (memo && contentCompact.includes(memo)) {
        matchedDeposit = dep;
        break;
      }
    }
  }

  // 2. Fallback: match "SHOPACC <USERNAME>"
  let targetUserId: number | null = matchedDeposit?.id_nguoi_dung ?? null;
  if (!targetUserId) {
    const candidates = preferredUser
      ? [{ id_nguoi_dung: preferredUser.id_nguoi_dung, ten_dang_nhap: preferredUser.ten_dang_nhap }]
      : await prisma.nguoiDung.findMany({
          select: { id_nguoi_dung: true, ten_dang_nhap: true },
        });

    for (const u of candidates) {
      const unameCompact = u.ten_dang_nhap.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (unameCompact && contentCompact.includes(`SHOPACC${unameCompact}`)) {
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
      napTien = await tx.napTien.update({
        where: { id_nap_tien: matchedDeposit.id_nap_tien },
        data: {
          so_tien: amountIn,
          trang_thai: 'thanh_cong',
          thoi_gian_thanh_toan: now,
        },
      });
    } else {
      napTien = await tx.napTien.create({
        data: {
          id_nguoi_dung: targetUserId!,
          id_phuong_thuc_thanh_toan: anyPt.id_phuong_thuc_thanh_toan,
          ma_giao_dich: `NAP${formatCodeTimestamp(now)}${Math.floor(10 + Math.random() * 90)}`,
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

    const soDuTruoc = toNumber(vi.so_du);
    const soDuSau = soDuTruoc + amountIn;

    await tx.viTien.update({
      where: { id_vi_tien: vi.id_vi_tien },
      data: { so_du: soDuSau },
    });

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

export async function handleSePayKiemTra(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const cfg = await getSePaySettings();

  if (!cfg.apiToken) {
    return jsonError(
      'Chưa cấu hình SEPAY_API_TOKEN. Vui lòng nhập SePay API Token trong Admin → Cấu hình Website hoặc biến môi trường Vercel.',
      500,
    );
  }

  let payload: { transactions?: Record<string, unknown>[] } = {};
  try {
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
      return jsonError(`SePay trả về lỗi HTTP ${res.status}`, 502);
    }

    payload = (await res.json()) as { transactions?: Record<string, unknown>[] };
  } catch (err) {
    return jsonError(`Không thể kết nối tới SePay: ${err instanceof Error ? err.message : 'Unknown error'}`, 502);
  }

  const transactions = Array.isArray(payload.transactions) ? payload.transactions : [];
  let creditedCount = 0;
  let creditedTotal = 0;

  for (const tx of transactions) {
    const amountIn = toNumber(tx.amount_in, 0);
    if (amountIn < 2000) continue;

    const credited = await processSePayTransaction(tx, auth.user);
    if (credited > 0) {
      creditedCount++;
      creditedTotal += credited;
    }
  }

  const vi = await prisma.viTien.findUnique({
    where: { id_nguoi_dung: auth.user.id_nguoi_dung },
  });

  const formattedTotal = new Intl.NumberFormat('vi-VN').format(creditedTotal);

  return jsonOk(
    {
      matched_count: creditedCount,
      credited_amount: creditedTotal,
      so_du_moi: toNumber(vi?.so_du, 0),
      transactions_checked: transactions.length,
    },
    creditedCount > 0
      ? `Nạp tiền thành công +${formattedTotal}đ qua SePay!`
      : 'Chưa phát hiện giao dịch chuyển khoản mới khớp với tài khoản của bạn.',
  );
}

export async function handleSePayWebhook(req: Request) {
  const tx = await parseJsonBody(req);
  const amountIn = toNumber(tx.transferAmount ?? tx.amount_in, 0);

  if (amountIn < 2000) {
    return jsonOk({ credited: 0 }, 'Bỏ qua giao dịch dưới 2.000đ');
  }

  const normalized = {
    id: tx.id ?? tx.referenceCode ?? `wh_${Date.now()}`,
    amount_in: amountIn,
    transaction_content: tx.content ?? tx.transaction_content ?? '',
    transaction_date: tx.transactionDate ?? tx.transaction_date ?? new Date().toISOString(),
    raw: tx,
  };

  const credited = await processSePayTransaction(normalized, null);
  return jsonOk({ credited }, 'Webhook processed');
}
