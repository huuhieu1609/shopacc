import { NextRequest } from 'next/server';
import { prisma, resolveDatabaseUrl } from '@/lib/prisma';
import { jsonError, jsonOk } from '@/lib/helpers';
import { handleAdminDangNhap, handleDangKy, handleDangNhap, handleDangXuat, handleThongTin } from '@/server/handlers/auth';
import { handleCapNhatCauHinh, handleGetCauHinh, handleUploadAnh } from '@/server/handlers/cauHinh';
import { handleDuLieuTrangChu, handleTongQuan } from '@/server/handlers/thongKe';
import {
  handleCapNhatSePayCauHinh,
  handleGetSePayCauHinh,
  handleSePayKiemTra,
  handleSePayThongTin,
  handleSePayWebhook,
} from '@/server/handlers/sepay';
import { handleChiTietDonHangCuaToi, handleDonHangCuaToi, handleMuaNgay } from '@/server/handlers/donHang';
import {
  handleCancelToolOrder,
  handleCreateToolOrder,
  handleGetPartnerInfoAdmin,
  handleGetToolConfigAdmin,
  handleGetToolOrderAccounts,
  handleGetToolOrderStatus,
  handleGetToolsList,
  handleSyncToolsAdmin,
  handleUpdateToolConfigAdmin,
  handleUploadAvatarAssets,
} from '@/server/handlers/tools';
import {
  handleNapTienCuaToi,
  handleNguoiDungGanVaiTro,
  handleTaiKhoanGameBulk,
  handleTaiKhoanGameXoaDaBan,
  handleVaiTroGanQuyen,
  handleViTienDieuChinh,
} from '@/server/handlers/customActions';
import { handleCrudRequest, isCrudResource } from '@/server/handlers/crud';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function routeApi(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  try {
    const { slug } = await context.params;
    const path = (slug || []).join('/');
    const method = req.method.toUpperCase();

    // Health check endpoint to verify DB connection on Vercel
    if (path === 'health' && method === 'GET') {
      const hasDbUrl = Boolean(resolveDatabaseUrl());
      if (!hasDbUrl) {
        return jsonError('Chưa cấu hình biến môi trường DATABASE_URL trên Vercel.', 500);
      }
      await prisma.$queryRaw`SELECT 1`;
      const [userCount, catCount, prodCount] = await Promise.all([
        prisma.nguoiDung.count(),
        prisma.danhMuc.count(),
        prisma.sanPham.count(),
      ]);
      return jsonOk(
        { db: 'connected', users: userCount, categories: catCount, products: prodCount },
        'Hệ thống & PostgreSQL hoạt động bình thường',
      );
    }

    // Auth routes
    if (path === 'auth/dang-nhap' && method === 'POST') return await handleDangNhap(req);
    if (path === 'auth/admin-dang-nhap' && method === 'POST') return await handleAdminDangNhap(req);
    if (path === 'auth/dang-ky' && method === 'POST') return await handleDangKy(req);
    if (path === 'auth/dang-xuat' && method === 'POST') return await handleDangXuat(req);
    if (path === 'auth/thong-tin' && method === 'GET') return await handleThongTin(req);

    // Site config & image upload
    if (path === 'cau-hinh' && method === 'GET') return await handleGetCauHinh();
    if (path === 'cau-hinh/cap-nhat' && method === 'POST') return await handleCapNhatCauHinh(req);
    if (path === 'upload-anh' && method === 'POST') return await handleUploadAnh(req);

    // Home bundle & Dashboard stats
    if (path === 'trang-chu/du-lieu' && method === 'GET') return await handleDuLieuTrangChu();
    if (path === 'thong-ke/tong-quan' && method === 'GET') return await handleTongQuan(req);

    // SePay auto deposit
    if (path === 'sepay/thong-tin' && method === 'GET') return await handleSePayThongTin();
    if (path === 'sepay/cau-hinh' && method === 'GET') return await handleGetSePayCauHinh(req);
    if (path === 'sepay/cau-hinh' && method === 'POST') return await handleCapNhatSePayCauHinh(req);
    if (path === 'sepay/kiem-tra' && method === 'POST') return await handleSePayKiemTra(req);
    if (path === 'sepay/webhook' && method === 'POST') return await handleSePayWebhook(req);

    // ShopMinhThien Tool API Proxy
    if (path === 'tools/list' && method === 'GET') return await handleGetToolsList();
    if (path === 'tools/sync' && method === 'POST') return await handleSyncToolsAdmin(req);
    if (path === 'tools/cau-hinh' && method === 'GET') return await handleGetToolConfigAdmin(req);
    if (path === 'tools/cau-hinh' && method === 'POST') return await handleUpdateToolConfigAdmin(req);
    if (path === 'tools/partner-info' && method === 'GET') return await handleGetPartnerInfoAdmin(req);
    if (path === 'tools/tool-avatar/assets' && method === 'POST') return await handleUploadAvatarAssets(req);
    if (path === 'tools/order/create' && method === 'POST') return await handleCreateToolOrder(req);
    if (slug?.[0] === 'tools' && slug?.[1] === 'order') {
      if (slug[2] === 'account' && slug[3] && method === 'GET') {
        return await handleGetToolOrderAccounts(req, slug[3]);
      }
      if (slug[2] === 'cancel' && slug[3] === 'fast' && slug[4] && method === 'GET') {
        return await handleCancelToolOrder(req, slug[4], true);
      }
      if (slug[2] === 'cancel' && slug[3] && method === 'POST') {
        return await handleCancelToolOrder(req, slug[3], false);
      }
      if (slug[2] && method === 'GET') {
        return await handleGetToolOrderStatus(req, slug[2]);
      }
    }

    // Orders & Deposits & Accounts custom endpoints
    if (path === 'don-hang/mua-ngay' && method === 'POST') return await handleMuaNgay(req);
    if (path === 'don-hang/cua-toi' && method === 'GET') return await handleDonHangCuaToi(req);
    if (path === 'don-hang/chi-tiet-cua-toi' && (method === 'GET' || method === 'POST')) {
      return await handleChiTietDonHangCuaToi(req);
    }
    if (path === 'nap-tien/cua-toi' && method === 'GET') return await handleNapTienCuaToi(req);
    if (path === 'tai-khoan-game/them-nhieu' && method === 'POST') return await handleTaiKhoanGameBulk(req);
    if (path === 'tai-khoan-game/xoa-da-ban' && (method === 'POST' || method === 'DELETE')) {
      return await handleTaiKhoanGameXoaDaBan(req);
    }

    // Wallet & RBAC sync endpoints
    if (path === 'vi-tien/dieu-chinh' && method === 'POST') return await handleViTienDieuChinh(req);
    if (path === 'vai-tro/gan-quyen' && method === 'POST') return await handleVaiTroGanQuyen(req);
    if (path === 'nguoi-dung/gan-vai-tro' && method === 'POST') return await handleNguoiDungGanVaiTro(req);

    // Generic CRUD for all 38 resources
    const [resource, action] = slug || [];
    if (resource && isCrudResource(resource)) {
      return await handleCrudRequest(req, resource, action);
    }

    return jsonError(`Endpoint /api/${path} không tồn tại`, 404);
  } catch (err: unknown) {
    console.error('[API Error]', err);
    const e = err as { code?: string; message?: string };
    const msg = e?.message || '';

    if (!resolveDatabaseUrl() || msg.includes('Environment variable not found: DATABASE_URL')) {
      return jsonError(
        'Chưa cấu hình biến môi trường DATABASE_URL trên Vercel. Vui lòng kết nối PostgreSQL (Neon/Supabase) trong Vercel Settings → Environment Variables.',
        500,
      );
    }
    if (e?.code === 'P2021' || msg.includes('does not exist')) {
      return jsonError(
        'Database PostgreSQL chưa có bảng dữ liệu. Vui lòng chạy lệnh: npx prisma db push && npm run db:seed',
        500,
      );
    }
    if (msg.includes('exceeded the quota')) {
      return jsonError(
        'Database PostgreSQL đã chạm trần giới hạn gói miễn phí (Neon Quota Exceeded). Vui lòng mở Neon Console giải phóng dung lượng / nâng cấp hoặc chuyển sang Supabase Free.',
        500,
      );
    }
    if (e?.code === 'P1001' || msg.includes("Can't reach database server")) {
      return jsonError(
        'Không thể kết nối tới máy chủ PostgreSQL. Vui lòng kiểm tra lại DATABASE_URL trên Vercel.',
        500,
      );
    }

    return jsonError(msg || 'Lỗi máy chủ không xác định', 500);
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  return routeApi(req, context);
}

export async function POST(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  return routeApi(req, context);
}

export async function PUT(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  return routeApi(req, context);
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  return routeApi(req, context);
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  return routeApi(req, context);
}
