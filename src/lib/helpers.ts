import { NextResponse } from 'next/server';

export function jsonOk<T>(data: T, message = 'Thành công', status = 200) {
  return NextResponse.json(
    {
      status: true,
      message,
      data: serializeForJson(data),
    },
    { status },
  );
}

export function jsonError(message: string, status = 400, errors?: Record<string, string[]>) {
  return NextResponse.json(
    {
      status: false,
      message,
      ...(errors ? { errors } : {}),
    },
    { status },
  );
}

const MAX_JSON_BODY_BYTES = 5 * 1024 * 1024;

export async function parseJsonBody(req: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    return {};
  }

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const text = await req.text();
      if (!text || text.length > MAX_JSON_BODY_BYTES) return {};
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    try {
      const formData = await req.formData();
      const obj: Record<string, unknown> = {};
      formData.forEach((value, key) => {
        if (typeof value === 'string') {
          obj[key] = value;
        }
      });
      return obj;
    } catch {
      return {};
    }
  }
  try {
    const text = await req.text();
    if (!text || text.length > MAX_JSON_BODY_BYTES) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function toNumber(val: unknown, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'object' && val !== null && 'toNumber' in val && typeof (val as { toNumber: () => number }).toNumber === 'function') {
    return (val as { toNumber: () => number }).toNumber();
  }
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export function toInt(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isInteger(n) ? n : Number.isFinite(n) ? Math.trunc(n) : null;
}

export function toBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === '1' || val === 'true') return true;
  if (val === 0 || val === '0' || val === 'false') return false;
  return fallback;
}

export function formatDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatCodeTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export function diffForHumansVi(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return 'Vừa xong';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return `${Math.floor(diffDay / 30)} tháng trước`;
}

/**
 * Recursively normalizes Prisma results for Laravel-compatible JSON responses:
 * - Converts Prisma Decimal objects to plain JS numbers
 * - Converts Date objects to readable ISO/datetime strings
 * - Flattens many-to-many pivot arrays (`nguoi_dung_vai_tro` -> `vai_tro`, `vai_tro_quyen_han` -> `quyen_han`, `san_pham_nhan` -> `nhan`, `san_pham_khuyen_mai` -> `san_pham`)
 * - Strips sensitive `mat_khau` field from serialized user objects
 */
export function serializeForJson<T>(input: T): unknown {
  if (input === null || input === undefined) return input;
  if (input instanceof Date) {
    return formatDateTime(input);
  }
  if (typeof input === 'bigint') {
    return Number(input);
  }
  if (
    typeof input === 'object' &&
    'toNumber' in (input as Record<string, unknown>) &&
    typeof (input as { toNumber?: unknown }).toNumber === 'function'
  ) {
    return (input as unknown as { toNumber: () => number }).toNumber();
  }
  if (Array.isArray(input)) {
    return input.map((item) => serializeForJson(item));
  }
  if (typeof input === 'object') {
    const raw = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};

    for (const [key, val] of Object.entries(raw)) {
      if (key === 'mat_khau' && 'id_nguoi_dung' in raw && !('id_tai_khoan_game' in raw)) continue;

      if (key === 'nguoi_dung_vai_tro' && Array.isArray(val)) {
        out['vai_tro'] = val
          .map((pivot) => (pivot && typeof pivot === 'object' ? (pivot as Record<string, unknown>).vai_tro : null))
          .filter(Boolean)
          .map((r) => serializeForJson(r));
        continue;
      }

      if (key === 'vai_tro_quyen_han' && Array.isArray(val)) {
        out['quyen_han'] = val
          .map((pivot) => (pivot && typeof pivot === 'object' ? (pivot as Record<string, unknown>).quyen_han : null))
          .filter(Boolean)
          .map((p) => serializeForJson(p));
        continue;
      }

      if (key === 'san_pham_nhan' && Array.isArray(val)) {
        out['nhan'] = val
          .map((pivot) => (pivot && typeof pivot === 'object' ? (pivot as Record<string, unknown>).nhan : null))
          .filter(Boolean)
          .map((n) => serializeForJson(n));
        continue;
      }

      if (key === 'san_pham_khuyen_mai' && Array.isArray(val)) {
        out['san_pham'] = val
          .map((pivot) => (pivot && typeof pivot === 'object' ? (pivot as Record<string, unknown>).san_pham : null))
          .filter(Boolean)
          .map((sp) => serializeForJson(sp));
        continue;
      }

      if (key === '_count' && val && typeof val === 'object') {
        const countObj = val as Record<string, unknown>;
        if ('tai_khoan_game' in countObj) {
          out['tai_khoan_trong_kho_count'] = countObj.tai_khoan_game;
        }
        continue;
      }

      out[key] = serializeForJson(val);
    }

    return out;
  }

  return input;
}
