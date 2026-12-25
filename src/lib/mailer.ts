import nodemailer from 'nodemailer';
import { prisma } from './prisma';
import { safeDecrypt } from './crypto';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const rows = await prisma.cauHinh.findMany({
    where: {
      khoa: {
        in: ['smtp_host', 'smtp_port', 'smtp_secure', 'smtp_user', 'smtp_pass', 'smtp_from'],
      },
    },
  });

  const dbMap: Record<string, string> = {};
  for (const r of rows) {
    if (r.gia_tri !== null) {
      dbMap[r.khoa] = r.gia_tri;
    }
  }

  const host = (dbMap.smtp_host || process.env.SMTP_HOST || '').trim();
  const user = (dbMap.smtp_user || process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const rawPass = dbMap.smtp_pass ? safeDecrypt(dbMap.smtp_pass) : '';
  const pass = (rawPass || process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const portRaw = dbMap.smtp_port || process.env.SMTP_PORT || '587';
  const port = Number.parseInt(portRaw, 10) || 587;
  const secure =
    dbMap.smtp_secure !== undefined
      ? dbMap.smtp_secure === 'true' || dbMap.smtp_secure === '1'
      : process.env.SMTP_SECURE === 'true' || port === 465;

  // Auto-default to Gmail SMTP if user/pass are set without explicit host
  const resolvedHost = host || (user.endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const from = (dbMap.smtp_from || process.env.SMTP_FROM || user).trim();

  if (!resolvedHost || !user || !pass) {
    return null;
  }

  return {
    host: resolvedHost,
    port,
    secure,
    user,
    pass,
    from: from || user,
  };
}

export async function sendPasswordResetEmail(params: {
  to: string;
  username: string;
  code: string;
  siteName?: string;
}): Promise<void> {
  const smtp = await getSmtpConfig();
  if (!smtp) {
    throw new Error(
      'Hệ thống chưa cấu hình máy chủ gửi Email (SMTP). Vui lòng liên hệ Admin cấu hình SMTP trong mục Cấu hình.',
    );
  }

  const siteTitle = params.siteName || 'ShopAcc.VN';
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #fffaf5; border: 1px solid #f3dfd0; border-radius: 14px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #ff6b35 0%, #e85d2c 100%); padding: 20px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px; font-weight: 800;">${siteTitle} — Khôi phục mật khẩu</h2>
      </div>
      <div style="padding: 24px; color: #2d1f18; line-height: 1.6;">
        <p style="margin-top: 0;">Xin chào <strong>${params.username}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng nhập mã xác nhận dưới đây để đổi mật khẩu mới:</p>
        <div style="margin: 22px 0; text-align: center;">
          <span style="display: inline-block; padding: 14px 28px; background: #ffffff; border: 2px dashed #ff6b35; border-radius: 12px; font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #d84315;">
            ${params.code}
          </span>
        </div>
        <p style="font-size: 13px; color: #6b564b;">
          • Mã xác nhận có hiệu lực trong vòng <strong>10 phút</strong>.<br/>
          • Tuyệt đối không chia sẻ mã này cho bất kỳ ai.<br/>
          • Nếu bạn không yêu cầu đổi mật khẩu, hãy bỏ qua email này.
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"${siteTitle}" <${smtp.from}>`,
    to: params.to,
    subject: `[${siteTitle}] Mã xác nhận đặt lại mật khẩu: ${params.code}`,
    text: `Xin chào ${params.username}, mã xác nhận đặt lại mật khẩu của bạn là: ${params.code} (hiệu lực 10 phút).`,
    html,
  });
}
