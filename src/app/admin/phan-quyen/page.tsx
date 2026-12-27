'use client';

import React from 'react';
import Link from 'next/link';

export default function Page() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f8fafc',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '18px',
          border: '1px solid #e2e8f0',
          borderTop: '4px solid #dc2626',
          padding: '32px',
          maxWidth: '460px',
          width: '100%',
          textAlign: 'center',
          boxShadow: '0 14px 36px rgba(0,0,0,0.08)',
        }}
      >
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#b91c1c', marginBottom: '10px' }}>
          Tính năng phân quyền đã bị tắt
        </h2>
        <p style={{ fontSize: '0.92rem', color: '#64748b', marginBottom: '22px' }}>
          Để bảo mật hệ thống, chỉ duy nhất tài khoản Admin gốc được phép đăng nhập quản trị. Không tài khoản nào có thể được cấp hoặc chỉnh sửa thành Admin.
        </p>
        <Link
          href="/admin"
          style={{
            display: 'inline-block',
            padding: '10px 22px',
            borderRadius: '10px',
            background: '#4f46e5',
            color: '#fff',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Quay lại trang Admin
        </Link>
      </div>
    </div>
  );
}
