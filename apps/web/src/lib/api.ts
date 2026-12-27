import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function err(message: string, status = 400, code?: string, details?: unknown) {
  return NextResponse.json({ error: { code: code || ('HTTP_' + status), message, details } }, { status });
}

export function handleApiError(e: unknown) {
  if (e instanceof ZodError) {
    return err('Datos inválidos', 400, 'VALIDATION_ERROR', e.flatten());
  }
  if (e instanceof Error) {
    const msg = e.message;
    if (msg === 'UNAUTHORIZED') return err('No autorizado', 401, 'UNAUTHORIZED');
    if (msg === 'FORBIDDEN') return err('No tienes permiso para esta acción', 403, 'FORBIDDEN');
    if (msg === 'NOT_FOUND') return err('No encontrado', 404, 'NOT_FOUND');
    if (msg.startsWith('CONFLICT:')) return err(msg.slice(9), 409, 'CONFLICT');
    if (msg.startsWith('BAD_REQUEST:')) return err(msg.slice(12), 400, 'BAD_REQUEST');
    console.error('[API_ERROR]', e);
    return err('Error interno del servidor', 500, 'INTERNAL_ERROR');
  }
  console.error('[API_ERROR_UNKNOWN]', e);
  return err('Error interno del servidor', 500, 'INTERNAL_ERROR');
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error('BAD_REQUEST:JSON inválido');
  }
}