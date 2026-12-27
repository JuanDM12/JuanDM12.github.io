import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { categorySchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { searchParams } = new URL(req.url);
    const kind = searchParams.get('kind') || undefined;
    const categories = await prisma.category.findMany({
      where: { userId: user.id, deletedAt: null, ...(kind ? { kind } : {}) },
      orderBy: [{ kind: 'asc' }, { name: 'asc' }],
    });
    return ok({ categories });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = categorySchema.parse(await readJson(req));
    const category = await prisma.category.create({
      data: { userId: user.id, name: body.name.trim(), kind: body.kind, isFixed: body.isFixed ?? false, color: body.color ?? null, icon: body.icon ?? null },
    });
    return ok({ category }, 201);
  } catch (e) { return handleApiError(e); }
}