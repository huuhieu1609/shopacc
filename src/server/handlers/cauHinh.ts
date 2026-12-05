import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/auth';
import { forgetCache, HOME_CACHE_KEY, SITE_CONFIG_CACHE_KEY } from '@/lib/cache';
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

  forgetCache(SITE_CONFIG_CACHE_KEY);
  forgetCache(HOME_CACHE_KEY);

  return handleGetCauHinh();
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
