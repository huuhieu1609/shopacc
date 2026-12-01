import { prisma } from '@/lib/prisma';

export async function syncSanPhamStockAndStatus(productId: number): Promise<void> {
  const sanPham = await prisma.sanPham.findUnique({
    where: { id_san_pham: productId },
  });
  if (!sanPham) return;

  const inStock = await prisma.taiKhoanGame.count({
    where: {
      id_san_pham: productId,
      trang_thai: 'trong_kho',
    },
  });

  let nextStatus = sanPham.trang_thai;
  if (inStock > 0 && sanPham.trang_thai !== 'dang_ban') {
    nextStatus = 'dang_ban';
  } else if (inStock <= 0 && sanPham.trang_thai === 'dang_ban') {
    nextStatus = 'an';
  }

  await prisma.sanPham.update({
    where: { id_san_pham: productId },
    data: {
      so_luong_ton: inStock,
      trang_thai: nextStatus,
    },
  });
}
