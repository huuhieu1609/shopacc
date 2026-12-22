import { prisma } from './prisma';
import { getCache, setCache, forgetCache } from './cache';

export const TOOL_CONFIG_CACHE_KEY = 'tool_api_config_v1';
export const TOOL_LIST_CACHE_KEY = 'tool_api_list_v1';

export type ToolCategory = 'check' | 'buff' | 'media' | 'topup';

export interface ToolDefinition {
  tool_id: string;
  tool_key: string;
  name: string;
  shortName: string;
  description: string;
  server: string;
  api_price: number;
  original_price: number;
  unit_label: string;
  status: string;
  category: ToolCategory;
  params: string[];
  badge?: string;
}

export const TOOL_CATALOG: ToolDefinition[] = [
  {
    tool_id: '101',
    tool_key: 'tool-rank-check',
    name: 'Check Full Hồ Sơ Nhân Vật Liên Quân',
    shortName: 'Check Hồ Sơ LQ',
    description: 'Kiểm tra dấu ấn, rank, sao, uy tín, túi đồ, tướng, skin chi tiết từng tài khoản.',
    server: 'VN',
    api_price: 160,
    original_price: 200,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'check',
    params: ['accounts*', 'workers', 'request_id*'],
    badge: 'HOT',
  },
  {
    tool_id: '102',
    tool_key: 'tool-avatar',
    name: 'Thay Avatar Liên Quân Tự Động',
    shortName: 'Thay Avatar LQ',
    description: 'Tải ảnh đại diện lên hệ thống rồi tự động đổi avatar hàng loạt cho acc Liên Quân.',
    server: 'VN',
    api_price: 400,
    original_price: 500,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'media',
    params: ['accounts*', 'workers', 'asset_ids*', 'request_id*'],
  },
  {
    tool_id: '111',
    tool_key: 'ghep-anh-lien-quan',
    name: 'Ghép Ảnh Liên Quân',
    shortName: 'Ghép Ảnh LQ',
    description: 'Ghép ảnh danh sách tướng & skin Liên Quân chuyên nghiệp để đăng bán acc.',
    server: 'VN',
    api_price: 0,
    original_price: 0,
    unit_label: 'Skin',
    status: 'active',
    category: 'media',
    params: ['skins*', 'options', 'request_id*'],
    badge: 'MIỄN PHÍ',
  },
  {
    tool_id: '112',
    tool_key: 'check-anh-skin-lq',
    name: 'Check Ảnh Skin Liên Quân',
    shortName: 'Check Ảnh Skin',
    description: 'Tự động trích xuất hình ảnh skin & thông tin tướng của tài khoản Liên Quân.',
    server: 'VN',
    api_price: 120,
    original_price: 150,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'check',
    params: ['accounts*', 'workers', 'request_id*'],
    badge: 'PHỔ BIẾN',
  },
  {
    tool_id: '114',
    tool_key: 'tool-check-full-tt',
    name: 'Check Full Thông Tin Liên Quân',
    shortName: 'Check Full TT',
    description: 'Quét đầy đủ thông tin tài khoản, trạng thái liên kết và bảo mật acc Liên Quân.',
    server: 'VN',
    api_price: 40,
    original_price: 50,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'check',
    params: ['accounts*', 'workers', 'request_id*'],
  },
  {
    tool_id: '115',
    tool_key: 'tool-check-ban',
    name: 'Check Ban & Rank Liên Quân',
    shortName: 'Check Ban & Rank',
    description: 'Kiểm tra nhanh tình trạng khóa (ban) và bậc rank hiện tại hàng loạt.',
    server: 'VN',
    api_price: 24,
    original_price: 30,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'check',
    params: ['accounts*', 'workers', 'request_id*'],
    badge: 'GIÁ RẺ',
  },
  {
    tool_id: '116',
    tool_key: 'tool-check-ten-skin',
    name: 'Check Tên Skin Liên Quân',
    shortName: 'Check Tên Skin',
    description: 'Liệt kê danh sách tên toàn bộ skin đang có trên từng tài khoản Liên Quân.',
    server: 'VN',
    api_price: 24,
    original_price: 30,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'check',
    params: ['accounts*', 'workers', 'request_id*'],
  },
  {
    tool_id: '117',
    tool_key: 'tool-ve-bua-giay-s',
    name: 'Auto Vẽ Bùa Giấy S Liên Quân',
    shortName: 'Vẽ Bùa Giấy S',
    description: 'Tự động vẽ bùa giấy S hàng loạt cho danh sách tài khoản Liên Quân.',
    server: 'VN',
    api_price: 40,
    original_price: 50,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'buff',
    params: ['accounts*', 'workers', 'request_id*'],
  },
  {
    tool_id: '118',
    tool_key: 'tool-ve-bua-tuyet-sac',
    name: 'Auto Vẽ Bùa Tuyệt Sắc Liên Quân',
    shortName: 'Vẽ Bùa Tuyệt Sắc',
    description: 'Tự động vẽ bùa Tuyệt Sắc hàng loạt nhanh chóng và an toàn.',
    server: 'VN',
    api_price: 40,
    original_price: 50,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'buff',
    params: ['accounts*', 'workers', 'request_id*'],
  },
  {
    tool_id: '119',
    tool_key: 'tool-nap-the-garena',
    name: 'Tool Nạp Thẻ Garena Liên Quân',
    shortName: 'Nạp Thẻ Garena',
    description: 'Tự động nạp mã thẻ Garena theo cặp tài khoản hoặc danh sách user|pass|ma_the.',
    server: 'VN',
    api_price: 80,
    original_price: 100,
    unit_label: 'Tài khoản',
    status: 'active',
    category: 'topup',
    params: ['accounts*', 'workers', 'cards', 'request_id*'],
  },
];

export interface ToolApiConfig {
  api_url: string;
  api_token: string;
  client_domain: string;
  markup_percent: number;
  disabled_tools: string[];
}

const DEFAULT_TOOL_API_URL = 'https://shopminhthien.com/api/v1';
const DEFAULT_TOOL_API_TOKEN =
  process.env.SHOPMINHTHIEN_API_TOKEN || '1KJ0Ycf350dMfSza4xxDFbxFnehkIWCSE3O8PbNT483a760c';

export function maskToolToken(token: string): string {
  const t = String(token || '').trim();
  if (!t) return '';
  if (t.length <= 10) return `${t.slice(0, 3)}***`;
  return `${t.slice(0, 6)}...${t.slice(-6)}`;
}

export async function getToolApiConfig(): Promise<ToolApiConfig> {
  const cached = getCache<ToolApiConfig>(TOOL_CONFIG_CACHE_KEY);
  if (cached) return cached;

  const rows = await prisma.cauHinh.findMany({
    where: {
      khoa: {
        in: ['tool_api_url', 'tool_api_token', 'tool_client_domain', 'tool_markup_percent', 'tool_disabled_keys'],
      },
    },
  });

  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r.gia_tri !== null) map[r.khoa] = r.gia_tri;
  }

  let disabledTools: string[] = [];
  if (map.tool_disabled_keys) {
    try {
      const parsed = JSON.parse(map.tool_disabled_keys);
      if (Array.isArray(parsed)) {
        disabledTools = parsed.map((k) => String(k).trim()).filter(Boolean);
      }
    } catch {
      disabledTools = map.tool_disabled_keys.split(',').map((k) => k.trim()).filter(Boolean);
    }
  }

  const rawUrl = (map.tool_api_url || process.env.SHOPMINHTHIEN_API_URL || DEFAULT_TOOL_API_URL).trim();
  const cfg: ToolApiConfig = {
    api_url: rawUrl.replace(/\/+$/, ''),
    api_token: (map.tool_api_token || DEFAULT_TOOL_API_TOKEN).trim(),
    client_domain: (map.tool_client_domain || '').trim(),
    markup_percent: Math.max(0, Number(map.tool_markup_percent || 0) || 0),
    disabled_tools: disabledTools,
  };

  setCache(TOOL_CONFIG_CACHE_KEY, cfg, 300);
  return cfg;
}

export function clearToolCaches(): void {
  forgetCache(TOOL_CONFIG_CACHE_KEY);
  forgetCache(TOOL_LIST_CACHE_KEY);
}
