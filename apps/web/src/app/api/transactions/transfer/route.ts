import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { transferSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { createTransfer } from '@/lib/finance-service';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = transferSchema.parse(await readJson(req));
    const result = await createTransfer({
      userId: user.id,
      timezone: user.timezone,
      fromAccountId: body.fromAccountId,
      toAccountId: body.toAccountId,
      amount: body.amount,
      occurredAt: body.occurredAt,
      description: body.description ?? null,
      status: body.status ?? 'CONFIRMED',
    });
    return ok({ transfer: result }, 201);
  } catch (e) { return handleApiError(e); }
}