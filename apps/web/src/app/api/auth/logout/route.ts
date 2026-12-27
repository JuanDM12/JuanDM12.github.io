import { clearAuthCookies, revokeRefreshToken } from '@/lib/auth';
import { handleApiError, ok } from '@/lib/api';
import { cookies } from 'next/headers';

export async function POST() {
  try {
    const jar = await cookies();
    const refresh = jar.get('refresh_token')?.value;
    if (refresh) await revokeRefreshToken(refresh);
    await clearAuthCookies();
    return ok({ ok: true });
  } catch (e) {
    return handleApiError(e);
  }
}