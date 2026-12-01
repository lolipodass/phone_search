import { NextResponse } from 'next/server';
import { normalizeUrl } from '@/lib/url';

/** Shared helpers for the route handlers so validation stays in one place. */
export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  return request.json().catch(() => ({} as Record<string, unknown>));
}

export function stringField(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function parseId(raw: string | null): number | null {
  if (!raw) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function validBookmarkUrl(raw: string): string | null {
  return normalizeUrl(raw);
}
