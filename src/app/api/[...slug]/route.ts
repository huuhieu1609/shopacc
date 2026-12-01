import { NextRequest } from 'next/server';
import { jsonError } from '@/lib/helpers';
import { handleDangKy, handleDangNhap, handleDangXuat, handleThongTin } from '@/server/handlers/auth';
import { handleCapNhatCauHinh, handleGetCauHinh, handleUploadAnh } from '@/server/handlers/cauHinh';
import { handleDuLieuTrangChu, handleTongQuan } from '@/server/handlers/thongKe';
import { handleSePayKiemTra, handleSePayThongTin, handleSePayWebhook } from '@/server/handlers/sepay';
import { handleChiTietDonHangCuaToi, handleDonHangCuaToi, handleMuaNgay } from '@/server/handlers/donHang';
import {
  handleNapTienCuaToi,
  handleNguoiDungGanVaiTro,
  handleTaiKhoanGameBulk,
  handleVaiTroGanQuyen,
  handleViTienDieuChinh,
} from '@/server/handlers/customActions';
import { handleCrudRequest, isCrudResource } from '@/server/handlers/crud';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function routeApi(req: NextRequest, context: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await context.params;
  const path = (slug || []).join('/');
  const method = req.method.toUpperCase();

  // Auth routes
  if (path === 'auth/dang-nhap' && method === 'POST') return handleDangNhap(req);
  if (path === 'auth/dang-ky' && method === 'POST') return handleDangKy(req);
  if (path === 'auth/dang-xuat' && method === 'POST') return handleDangXuat(req);
  if (path === 'auth/thong-tin' && method === 'GET') return handleThongTin(req);

  // Site config & image upload
  if (path === 'cau-hinh' && method === 'GET') return handleGetCauHinh();
  if (path === 'cau-hinh/cap-nhat' && method === 'POST') return handleCapNhatCauHinh(req);
  if (path === 'upload-anh' && method === 'POST') return handleUploadAnh(req);

  // Home bundle & Dashboard stats
  if (path === 'trang-chu/du-lieu' && method === 'GET') return handleDuLieuTrangChu();
  if (path === 'thong-ke/tong-quan' && method === 'GET') return handleTongQuan(req);

  // SePay auto deposit
  if (path === 'sepay/thong-tin' && method === 'GET') return handleSePayThongTin();
  if (path === 'sepay/kiem-tra' && method === 'POST') return handleSePayKiemTra(req);
  if (path === 'sepay/webhook' && method === 'POST') return handleSePayWebhook(req);

  // Orders & Deposits & Accounts custom endpoints
  if (path === 'don-hang/mua-ngay' && method === 'POST') return handleMuaNgay(req);
  if (path === 'don-hang/cua-toi' && method === 'GET') return handleDonHangCuaToi(req);
  if (path === 'don-hang/chi-tiet-cua-toi' && (method === 'GET' || method === 'POST')) {
    return handleChiTietDonHangCuaToi(req);
  }
  if (path === 'nap-tien/cua-toi' && method === 'GET') return handleNapTienCuaToi(req);
  if (path === 'tai-khoan-game/them-nhieu' && method === 'POST') return handleTaiKhoanGameBulk(req);

  // Wallet & RBAC sync endpoints
  if (path === 'vi-tien/dieu-chinh' && method === 'POST') return handleViTienDieuChinh(req);
  if (path === 'vai-tro/gan-quyen' && method === 'POST') return handleVaiTroGanQuyen(req);
  if (path === 'nguoi-dung/gan-vai-tro' && method === 'POST') return handleNguoiDungGanVaiTro(req);

  // Generic CRUD for all 38 resources
  const [resource, action] = slug || [];
  if (resource && isCrudResource(resource)) {
    return handleCrudRequest(req, resource, action);
  }

  return jsonError(`Endpoint /api/${path} không tồn tại`, 404);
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
