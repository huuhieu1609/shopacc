import { Suspense } from 'react';
import PageView from '@/views/BuyAccounts';

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center' }}>Đang tải...</div>}>
      <PageView />
    </Suspense>
  );
}
