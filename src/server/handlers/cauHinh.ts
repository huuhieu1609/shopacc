import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY, SITE_CONFIG_CACHE_KEY } from '@/lib/cache';
import { encryptString, safeDecrypt } from '@/lib/crypto';
import { getSiteConfigData } from '@/lib/siteConfig';
import { jsonError, jsonOk, parseJsonBody } from '@/lib/helpers';

export async function handleGetCauHinh() {
  const data = await getSiteConfigData();
  return jsonOk(data, 'Lấy cấu hình trang web thành công');
}

export async function handleCapNhatCauHinh(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const fields = ['site_name', 'site_suffix', 'hotline', 'email', 'notice_title', 'notice_content'];

  for (const key of fields) {
    if (key in body && body[key] !== undefined && body[key] !== null) {
      await prisma.cauHinh.upsert({
        where: { khoa: key },
        update: { gia_tri: String(body[key]) },
        create: { khoa: key, gia_tri: String(body[key]) },
      });
    }
  }

  if (Array.isArray(body.banners)) {
    await prisma.cauHinh.upsert({
      where: { khoa: 'banners' },
      update: { gia_tri: JSON.stringify(body.banners) },
      create: { khoa: 'banners', gia_tri: JSON.stringify(body.banners) },
    });
  }

  if ('snow_enabled' in body && body.snow_enabled !== undefined && body.snow_enabled !== null) {
    const enabledVal =
      body.snow_enabled === true || body.snow_enabled === 'true' || body.snow_enabled === '1'
        ? 'true'
        : 'false';
    await prisma.cauHinh.upsert({
      where: { khoa: 'snow_enabled' },
      update: { gia_tri: enabledVal },
      create: { khoa: 'snow_enabled', gia_tri: enabledVal },
    });
  }

  forgetCache(SITE_CONFIG_CACHE_KEY);
  forgetCache(HOME_CACHE_KEY);

  return handleGetCauHinh();
}

function maskSecret(val: string): string {
  if (!val) return '';
  if (val.length <= 4) return '****';
  return `${val.slice(0, 2)}${'*'.repeat(Math.min(10, val.length - 4))}${val.slice(-2)}`;
}

export async function handleGetSmtpCauHinh(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const rows = await prisma.cauHinh.findMany({
    where: {
      khoa: { in: ['smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'smtp_from', 'smtp_secure'] },
    },
  });
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r.gia_tri !== null) map[r.khoa] = r.gia_tri;
  }

  const decryptedPass = map.smtp_pass ? safeDecrypt(map.smtp_pass) : process.env.SMTP_PASS || '';

  return jsonOk(
    {
      smtp_host: map.smtp_host || process.env.SMTP_HOST || 'smtp.gmail.com',
      smtp_port: map.smtp_port || process.env.SMTP_PORT || '587',
      smtp_user: map.smtp_user || process.env.SMTP_USER || '',
      smtp_from: map.smtp_from || process.env.SMTP_FROM || '',
      smtp_secure: map.smtp_secure ?? (process.env.SMTP_SECURE || 'false'),
      masked_pass: maskSecret(decryptedPass),
    },
    'Lấy cấu hình SMTP thành công',
  );
}

export async function handleCapNhatSmtpCauHinh(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  const body = await parseJsonBody(req);
  const plainFields: Array<[string, string]> = [
    ['smtp_host', String(body.smtp_host ?? '').trim()],
    ['smtp_port', String(body.smtp_port ?? '587').trim() || '587'],
    ['smtp_user', String(body.smtp_user ?? '').trim()],
    ['smtp_from', String(body.smtp_from ?? '').trim()],
    ['smtp_secure', body.smtp_secure === true || body.smtp_secure === 'true' ? 'true' : 'false'],
  ];

  for (const [key, val] of plainFields) {
    await prisma.cauHinh.upsert({
      where: { khoa: key },
      update: { gia_tri: val },
      create: { khoa: key, gia_tri: val },
    });
  }

  const rawPass = String(body.smtp_pass ?? '').trim();
  if (rawPass) {
    await prisma.cauHinh.upsert({
      where: { khoa: 'smtp_pass' },
      update: { gia_tri: encryptString(rawPass) },
      create: { khoa: 'smtp_pass', gia_tri: encryptString(rawPass) },
    });
  }

  return handleGetSmtpCauHinh(req);
}

export async function handleUploadAnh(req: Request) {
  const auth = await requireAdminAuth(req);
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return jsonError('Vui lòng chọn tệp ảnh hợp lệ', 422);
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return jsonError('Chỉ hỗ trợ định dạng ảnh JPEG, PNG, GIF, WEBP', 422);
    }

    if (file.size > 5 * 1024 * 1024) {
      return jsonError('Kích thước ảnh tối đa 5MB', 422);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // Serverless-safe (Vercel read-only FS): return a data URL so uploaded banners persist directly in PostgreSQL
    const dataUrl = `data:${file.type};base64,${buffer.toString('base64')}`;

    return jsonOk(
      {
        url: dataUrl,
        path: file.name,
      },
      'Tải ảnh lên thành công',
      201,
    );
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Tải ảnh lên thất bại', 500);
  }
}
