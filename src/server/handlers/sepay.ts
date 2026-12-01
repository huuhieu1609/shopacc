import { prisma } from '@/lib/prisma';
import { requireAuth, type AuthUserWithRelations } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY } from '@/lib/cache';
import { formatCodeTimestamp, jsonError, jsonOk, parseJsonBody, toNumber } from '@/lib/helpers';
import type { Prisma } from '@prisma/client';

export async function handleSePayThongTin() {
  const bankAccount = process.env.SEPAY_BANK_ACCOUNT || '0342211914';
  const bankName = process.env.SEPAY_BANK_NAME || 'MBBank';

  const dbBank =
    (await prisma.taiKhoanNganHang.findFirst({ where: { so_tai_khoan: bankAccount } })) ||
    (await prisma.taiKhoanNganHang.findFirst({
      where: { ten_ngan_hang: { contains: 'MB', mode: 'insensitive' } },
    }));

  return jsonOk({
    bank_name: bankName,
    bank_display: 'MB Bank (Ngân hàng TMCP Quân Đội)',
    account_number: bankAccount,
    account_name: dbBank?.ten_chu_tai_khoan || 'SHOPACC MBBANK',
    min_amount: 2000,
  });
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

  // 1. Match pending deposit order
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
    const memo = String(dep.noi_dung_chuyen_khoan || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if ((code && contentCompact.includes(code)) || (memo && contentCompact.includes(memo))) {
      matchedDeposit = dep;
      break;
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
  });

  if (credited > 0) {
    forgetCache(HOME_CACHE_KEY);
  }
  return credited;
}

export async function handleSePayKiemTra(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const token = process.env.SEPAY_API_TOKEN;
  const baseUrl = (process.env.SEPAY_BASE_URL || 'https://my.sepay.vn/userapi').replace(/\/+$/, '');
  const accountNumber = process.env.SEPAY_BANK_ACCOUNT || '0342211914';

  if (!token) {
    return jsonError('Chưa cấu hình SEPAY_API_TOKEN trên hệ thống', 500);
  }

  let payload: { transactions?: Record<string, unknown>[] } = {};
  try {
    const res = await fetch(
      `${baseUrl}/transactions/list?account_number=${encodeURIComponent(accountNumber)}&limit=20`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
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
