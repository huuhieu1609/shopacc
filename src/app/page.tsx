import PageView from '@/views/Home';
import { getHomeBundlePayload } from '@/server/handlers/thongKe';
import { resolveDatabaseUrl } from '@/lib/prisma';
import type { HomeBundleData } from '@/services/homeCache';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let initialData: HomeBundleData | null = null;

  if (resolveDatabaseUrl()) {
    try {
      initialData = (await getHomeBundlePayload()) as unknown as HomeBundleData;
    } catch {
      initialData = null;
    }
  }

  return <PageView initialData={initialData} />;
}
