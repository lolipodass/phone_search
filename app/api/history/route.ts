import { NextRequest, NextResponse } from 'next/server';
import { ENGINES } from '@/lib/constants';
import type { Engine } from '@/lib/types';
import {
  errorMessage,
  jsonError,
  parseId,
  readBody,
  stringField,
} from '@/lib/server/route';
import { addSearch, clearHistory, deleteHistory } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await readBody(request);
    const query = stringField(body, 'query');
    const engine = body.engine as Engine;

    if (!query) return jsonError('query is required', 400);
    if (!ENGINES.includes(engine)) return jsonError('invalid engine', 400);

    const item = await addSearch(query, engine);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.get('all') === '1') {
      await clearHistory();
      return NextResponse.json({ ok: true });
    }

    const id = parseId(request.nextUrl.searchParams.get('id'));
    if (id === null) return jsonError('a valid id is required', 400);

    await deleteHistory(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}
