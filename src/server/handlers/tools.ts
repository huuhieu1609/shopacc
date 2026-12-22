import { prisma } from '@/lib/prisma';
import { requireAdminAuth, requireAuth } from '@/lib/auth';
import { getCache, setCache } from '@/lib/cache';
import { jsonError, jsonOk, parseJsonBody, toNumber } from '@/lib/helpers';
import {
  clearToolCaches,
  getToolApiConfig,
  maskToolToken,
  TOOL_CATALOG,
  TOOL_LIST_CACHE_KEY,
  ToolDefinition,
} from '@/lib/toolConfig';

function buildUpstreamHeaders(
  cfg: { api_token: string; client_domain: string },
  extra?: Record<string, string>,
  req?: Request,
) {
  const hostDomain = req?.headers.get('host')?.split(':')[0]?.trim() || '';
  const clientDomain = cfg.client_domain || hostDomain;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-api-token': cfg.api_token,
    Authorization: `Bearer ${cfg.api_token}`,
    ...extra,
  };
  if (clientDomain) {
    headers['X-Client-Domain'] = clientDomain;
  }
  return headers;
}

async function fetchUpstreamJson(
  url: string,
  init: RequestInit,
  maxAttempts = 1,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        parsed = { message: text || `HTTP ${res.status}` };
      }
      const result = { ok: res.ok && parsed.status !== false, status: res.status, data: parsed };
      if (res.status >= 500 && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      return result;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Lỗi kết nối API đối tác');
}

function applyMarkup(price: number, markupPercent: number): number {
  if (price <= 0 || markupPercent <= 0) return price;
  return Math.ceil(price * (1 + markupPercent / 100));
}

async function resolveToolList(includeDisabled = false): Promise<(ToolDefinition & { cost_price?: number; enabled?: boolean })[]> {
  const cfg = await getToolApiConfig();
  const disabledSet = new Set(cfg.disabled_tools);

  const cached = !includeDisabled ? getCache<ToolDefinition[]>(TOOL_LIST_CACHE_KEY) : null;
  if (cached) return cached;

  let merged: (ToolDefinition & { cost_price?: number; enabled?: boolean })[] = TOOL_CATALOG.map((t) => ({
    ...t,
    cost_price: t.api_price,
    api_price: applyMarkup(t.api_price, cfg.markup_percent),
    enabled: !disabledSet.has(t.tool_key),
  }));

  try {
    const res = await fetchUpstreamJson(`${cfg.api_url}/tools`, {
      method: 'GET',
      headers: buildUpstreamHeaders(cfg),
    });

    const remoteList = Array.isArray(res.data?.data)
      ? (res.data.data as Record<string, unknown>[])
      : [];

    if (res.ok && remoteList.length > 0) {
      const catalogByKey = new Map(TOOL_CATALOG.map((t) => [t.tool_key, t]));
      const catalogById = new Map(TOOL_CATALOG.map((t) => [String(t.tool_id), t]));

      merged = remoteList.map((r) => {
        const key = String(r.tool_key ?? '');
        const id = String(r.tool_id ?? '');
        const base = catalogByKey.get(key) ?? catalogById.get(id);
        const basePrice = Math.round(Number(r.api_price ?? base?.api_price ?? 0));
        return {
          tool_id: id || base?.tool_id || key,
          tool_key: key || base?.tool_key || id,
          name: String(r.name ?? base?.name ?? key),
          shortName: base?.shortName ?? String(r.name ?? key),
          description: base?.description ?? String(r.name ?? ''),
          server: String(r.server ?? base?.server ?? 'VN'),
          cost_price: basePrice,
          api_price: applyMarkup(basePrice, cfg.markup_percent),
          original_price: base?.original_price ?? basePrice,
          unit_label: base?.unit_label ?? (key === 'ghep-anh-lien-quan' ? 'Skin' : 'Tài khoản'),
          status: String(r.status ?? base?.status ?? 'active'),
          enabled: !disabledSet.has(key),
          category: base?.category ?? 'check',
          params: base?.params ?? ['accounts*', 'workers', 'request_id*'],
          badge: base?.badge,
        };
      });
    }
  } catch {
    // Fallback to static catalog seamlessly
  }

  const activeOnly = merged.filter((t) => t.enabled !== false && t.status !== 'inactive');
  setCache(TOOL_LIST_CACHE_KEY, activeOnly, 60);
  return includeDisabled ? merged : activeOnly;
}

export async function handleGetToolsList() {
  const tools = await resolveToolList(false);
  return jsonOk(tools, 'Lấy danh sách công cụ thành công');
}

export async function handleSyncToolsAdmin(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  clearToolCaches();
  const tools = await resolveToolList(true);
  return jsonOk(tools, `Đã đồng bộ ${tools.length} công cụ từ ShopMinhThien`);
}

export async function handleGetToolConfigAdmin(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const cfg = await getToolApiConfig();
  return jsonOk(
    {
      api_url: cfg.api_url,
      masked_token: maskToolToken(cfg.api_token),
      client_domain: cfg.client_domain,
      markup_percent: cfg.markup_percent,
      disabled_tools: cfg.disabled_tools,
    },
    'Lấy cấu hình API Tool thành công',
  );
}

export async function handleUpdateToolConfigAdmin(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const updates: { khoa: string; gia_tri: string }[] = [];

  if (typeof body.api_url === 'string' && body.api_url.trim()) {
    updates.push({ khoa: 'tool_api_url', gia_tri: body.api_url.trim().replace(/\/+$/, '') });
  }
  if (typeof body.api_token === 'string' && body.api_token.trim()) {
    updates.push({ khoa: 'tool_api_token', gia_tri: body.api_token.trim() });
  }
  if (typeof body.client_domain === 'string') {
    updates.push({ khoa: 'tool_client_domain', gia_tri: body.client_domain.trim() });
  }
  if (body.markup_percent !== undefined) {
    const num = Math.max(0, Number(body.markup_percent) || 0);
    updates.push({ khoa: 'tool_markup_percent', gia_tri: String(num) });
  }
  if (Array.isArray(body.disabled_tools)) {
    const clean = body.disabled_tools.map((k) => String(k).trim()).filter(Boolean);
    updates.push({ khoa: 'tool_disabled_keys', gia_tri: JSON.stringify(clean) });
  }

  for (const item of updates) {
    await prisma.cauHinh.upsert({
      where: { khoa: item.khoa },
      update: { gia_tri: item.gia_tri },
      create: { khoa: item.khoa, gia_tri: item.gia_tri },
    });
  }

  clearToolCaches();
  return handleGetToolConfigAdmin(req);
}

export async function handleGetPartnerInfoAdmin(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const cfg = await getToolApiConfig();
  try {
    const res = await fetchUpstreamJson(`${cfg.api_url}/info`, {
      method: 'GET',
      headers: buildUpstreamHeaders(cfg),
    });
    if (!res.ok) {
      return jsonError(String(res.data?.message || 'Không thể kết nối tới API đối tác'), res.status || 502);
    }
    return jsonOk(res.data?.data ?? res.data, 'Kiểm tra kết nối API đối tác thành công');
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Lỗi kết nối API đối tác', 502);
  }
}

export async function handleUploadAvatarAssets(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const cfg = await getToolApiConfig();
  try {
    const formData = await req.formData();
    const files = formData.getAll('images[]');
    const altFiles = formData.getAll('images');
    const allFiles = [...files, ...altFiles].filter((f): f is File => f instanceof File);

    if (allFiles.length === 0) {
      return jsonError('Vui lòng chọn ít nhất 1 ảnh avatar để tải lên', 422);
    }

    const upstreamForm = new FormData();
    for (const file of allFiles) {
      upstreamForm.append('images[]', file, file.name);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${cfg.api_url}/tools/tool-avatar/assets`, {
        method: 'POST',
        headers: buildUpstreamHeaders(cfg),
        body: upstreamForm,
        signal: controller.signal,
      });
      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        parsed = { message: text };
      }

      if (!res.ok || parsed.status === false) {
        return jsonError(String(parsed.message || 'Tải ảnh avatar lên API thất bại'), res.status || 422);
      }

      return jsonOk(parsed.data ?? parsed, 'Tải ảnh avatar thành công');
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Lỗi tải ảnh avatar', 500);
  }
}

export async function handleCreateToolOrder(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error || !auth.user) return auth.error;

  const body = await parseJsonBody(req);
  const toolKey = String(body.tool_key || '').trim();
  const toolId = String(body.tool_id || '').trim();
  if (!toolKey && !toolId) {
    return jsonError('Vui lòng chọn công cụ muốn chạy', 422);
  }

  const tools = await resolveToolList();
  const tool = tools.find(
    (t) => (toolKey && t.tool_key === toolKey) || (toolId && String(t.tool_id) === toolId),
  );
  if (!tool) {
    return jsonError('Công cụ không tồn tại hoặc đã ngừng hoạt động', 404);
  }

  const requestId =
    String(body.request_id || req.headers.get('Idempotency-Key') || '').trim() ||
    `shopacc-${auth.user.id_nguoi_dung}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  // Idempotency guard: prevent double charging when retrying the exact same request_id
  if (body.request_id || req.headers.get('Idempotency-Key')) {
    const existingWallet = await prisma.viTien.findUnique({
      where: { id_nguoi_dung: auth.user.id_nguoi_dung },
    });
    if (existingWallet) {
      const existingCharge = await prisma.giaoDichVi.findFirst({
        where: {
          id_vi_tien: existingWallet.id_vi_tien,
          loai_giao_dich: 'chay_tool',
          ma_tham_chieu: requestId,
        },
      });
      if (existingCharge) {
        const existingRefund = await prisma.giaoDichVi.findFirst({
          where: {
            id_vi_tien: existingWallet.id_vi_tien,
            loai_giao_dich: 'hoan_tien',
            ma_tham_chieu: `RF-${requestId}`,
          },
        });
        if (!existingRefund) {
          return jsonError(
            'Đơn với mã request_id này đã được xử lý trước đó. Vui lòng kiểm tra tiến độ đơn thay vì tạo lại.',
            409,
          );
        }
      }
    }
  }

  // Normalize accounts
  let accountsList: string[] = [];
  if (Array.isArray(body.accounts)) {
    accountsList = body.accounts.map((a) => String(a).trim()).filter(Boolean);
  } else if (typeof body.accounts === 'string') {
    accountsList = body.accounts
      .split(/\r?\n/)
      .map((a) => a.trim())
      .filter(Boolean);
  }

  const skinsList = Array.isArray(body.skins) ? body.skins : [];
  const cardsList = Array.isArray(body.cards)
    ? body.cards.map((c) => String(c).trim()).filter(Boolean)
    : typeof body.cards === 'string'
      ? body.cards
          .split(/\r?\n/)
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

  const assetIds = Array.isArray(body.asset_ids)
    ? body.asset_ids.map((id) => String(id).trim()).filter(Boolean)
    : [];

  const workers = Math.min(50, Math.max(1, Number(body.workers || 10) || 10));

  // Validate required inputs per tool
  if (tool.tool_key === 'ghep-anh-lien-quan') {
    if (skinsList.length === 0) {
      return jsonError('Vui lòng thêm ít nhất 1 skin để ghép ảnh', 422);
    }
  } else {
    if (accountsList.length === 0) {
      return jsonError('Vui lòng nhập ít nhất 1 tài khoản (user|pass)', 422);
    }
    if (tool.tool_key === 'tool-avatar' && assetIds.length === 0) {
      return jsonError('Vui lòng tải lên ít nhất 1 ảnh avatar trước khi chạy tool', 422);
    }
    if (tool.tool_key === 'tool-nap-the-garena') {
      const hasInlineCards = accountsList.every((line) => line.split('|').length >= 3);
      if (!hasInlineCards && cardsList.length !== accountsList.length) {
        return jsonError(
          'Số lượng mã thẻ Garena phải khớp 1-1 với số tài khoản (hoặc nhập dạng user|pass|ma_the)',
          422,
        );
      }
    }
  }

  const unitCount = tool.tool_key === 'ghep-anh-lien-quan' ? skinsList.length : accountsList.length;
  const totalCost = Math.max(0, unitCount * Number(tool.api_price || 0));

  // Deduct user wallet first inside transaction
  let walletId = 0;
  let newBalance = 0;

  if (totalCost > 0) {
    try {
      const deductRes = await prisma.$transaction(async (tx) => {
        const vi = await tx.viTien.findUnique({
          where: { id_nguoi_dung: auth.user!.id_nguoi_dung },
        });
        if (!vi) {
          throw new Error('Không tìm thấy ví tiền của bạn');
        }
        const before = toNumber(vi.so_du);
        if (before < totalCost) {
          const thieu = new Intl.NumberFormat('vi-VN').format(totalCost - before);
          throw new Error(`Số dư ví không đủ (còn thiếu ${thieu}đ). Vui lòng nạp thêm tiền!`);
        }
        const after = before - totalCost;
        await tx.viTien.update({
          where: { id_vi_tien: vi.id_vi_tien },
          data: { so_du: after },
        });
        await tx.giaoDichVi.create({
          data: {
            id_vi_tien: vi.id_vi_tien,
            loai_giao_dich: 'chay_tool',
            so_tien: totalCost,
            so_du_truoc: before,
            so_du_sau: after,
            ma_tham_chieu: requestId,
            mo_ta: `Chạy ${tool.shortName} (${unitCount} ${tool.unit_label.toLowerCase()})`,
            trang_thai: 'thanh_cong',
            ngay_tao: new Date(),
          },
        });
        return { walletId: vi.id_vi_tien, after };
      });
      walletId = deductRes.walletId;
      newBalance = deductRes.after;
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : 'Không thể trừ tiền ví', 422);
    }
  } else {
    const vi = await prisma.viTien.findUnique({
      where: { id_nguoi_dung: auth.user.id_nguoi_dung },
    });
    newBalance = toNumber(vi?.so_du);
  }

  // Call upstream API
  const cfg = await getToolApiConfig();
  const upstreamPayload: Record<string, unknown> = {
    tool_id: tool.tool_id,
    tool_key: tool.tool_key,
    request_id: requestId,
  };

  if (tool.tool_key === 'ghep-anh-lien-quan') {
    upstreamPayload.skins = skinsList;
    if (body.options && typeof body.options === 'object') {
      upstreamPayload.options = body.options;
    }
  } else {
    upstreamPayload.accounts = accountsList;
    upstreamPayload.workers = workers;
    if (tool.tool_key === 'tool-avatar') {
      upstreamPayload.asset_ids = assetIds;
    }
    if (tool.tool_key === 'tool-nap-the-garena' && cardsList.length > 0) {
      upstreamPayload.cards = cardsList;
    }
  }

  try {
    const upstream = await fetchUpstreamJson(
      `${cfg.api_url}/order/create`,
      {
        method: 'POST',
        headers: buildUpstreamHeaders(
          cfg,
          {
            'Content-Type': 'application/json',
            'Idempotency-Key': requestId,
          },
          req,
        ),
        body: JSON.stringify(upstreamPayload),
      },
      2,
    );

    if (!upstream.ok) {
      // Refund user wallet if upstream rejected
      if (totalCost > 0 && walletId > 0) {
        newBalance = await refundWalletOnFailure(walletId, totalCost, requestId, tool.shortName);
      }
      const upstreamMsg = String(upstream.data?.message || upstream.data?.error || 'Hệ thống Tool đối tác từ chối đơn');
      return jsonError(upstreamMsg, upstream.status >= 400 ? upstream.status : 422);
    }

    const innerData =
      upstream.data?.data && typeof upstream.data.data === 'object' && !Array.isArray(upstream.data.data)
        ? (upstream.data.data as Record<string, unknown>)
        : {};
    const orderId = innerData.order_id ?? upstream.data?.order_id ?? null;
    return jsonOk(
      {
        order_id: orderId,
        request_id: requestId,
        tool_key: tool.tool_key,
        tool_name: tool.name,
        charged_amount: totalCost,
        so_du_moi: newBalance,
        upstream: { ...upstream.data, ...innerData },
      },
      'Đã khởi tạo đơn chạy Tool thành công',
    );
  } catch (err) {
    if (totalCost > 0 && walletId > 0) {
      newBalance = await refundWalletOnFailure(walletId, totalCost, requestId, tool.shortName);
    }
    return jsonError(
      err instanceof Error ? `Lỗi kết nối API Tool: ${err.message}` : 'Không thể kết nối API Tool',
      502,
    );
  }
}

async function refundWalletOnFailure(
  walletId: number,
  amount: number,
  requestId: string,
  toolName: string,
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const vi = await tx.viTien.findUnique({ where: { id_vi_tien: walletId } });
    if (!vi) return 0;
    const before = toNumber(vi.so_du);
    const after = before + amount;
    await tx.viTien.update({
      where: { id_vi_tien: walletId },
      data: { so_du: after },
    });
    await tx.giaoDichVi.create({
      data: {
        id_vi_tien: walletId,
        loai_giao_dich: 'hoan_tien',
        so_tien: amount,
        so_du_truoc: before,
        so_du_sau: after,
        ma_tham_chieu: `RF-${requestId}`,
        mo_ta: `Hoàn tiền do tạo đơn ${toolName} thất bại`,
        trang_thai: 'thanh_cong',
        ngay_tao: new Date(),
      },
    });
    return after;
  });
}

export async function handleGetToolOrderStatus(req: Request, orderId: string) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  const cfg = await getToolApiConfig();
  try {
    const res = await fetchUpstreamJson(`${cfg.api_url}/order/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers: buildUpstreamHeaders(cfg, undefined, req),
    });
    if (!res.ok) {
      return jsonError(String(res.data?.message || res.data?.error || 'Không lấy được tiến độ đơn hàng'), res.status || 422);
    }
    const inner =
      res.data?.data && typeof res.data.data === 'object' && !Array.isArray(res.data.data)
        ? (res.data.data as Record<string, unknown>)
        : {};
    const merged = {
      ...res.data,
      ...inner,
      status: inner.status ?? (typeof res.data?.status === 'string' ? res.data.status : undefined),
    };
    return jsonOk(merged, 'Lấy tiến độ đơn thành công');
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Lỗi kiểm tra tiến độ đơn', 502);
  }
}

export async function handleGetToolOrderAccounts(req: Request, orderId: string) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  const cfg = await getToolApiConfig();
  try {
    const res = await fetchUpstreamJson(`${cfg.api_url}/order/account/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers: buildUpstreamHeaders(cfg, undefined, req),
    });
    if (!res.ok) {
      return jsonError(String(res.data?.message || res.data?.error || 'Không lấy được kết quả acc'), res.status || 422);
    }
    return jsonOk(res.data?.data ?? res.data?.accounts ?? res.data, 'Lấy danh sách acc kết quả thành công');
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Lỗi lấy danh sách kết quả', 502);
  }
}

export async function handleCancelToolOrder(req: Request, orderId: string, fast = false) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  const cfg = await getToolApiConfig();
  try {
    const endpoint = fast
      ? `${cfg.api_url}/order/cancel/fast/${encodeURIComponent(orderId)}`
      : `${cfg.api_url}/order/cancel/${encodeURIComponent(orderId)}`;
    const res = await fetchUpstreamJson(endpoint, {
      method: fast ? 'GET' : 'POST',
      headers: buildUpstreamHeaders(cfg, undefined, req),
    });
    if (!res.ok) {
      return jsonError(String(res.data?.message || res.data?.error || 'Không thể dừng đơn hàng'), res.status || 422);
    }
    return jsonOk(res.data?.data ?? res.data, 'Đã gửi yêu cầu dừng đơn thành công');
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Lỗi dừng đơn hàng', 502);
  }
}
