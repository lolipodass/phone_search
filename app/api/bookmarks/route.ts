import { NextRequest, NextResponse } from 'next/server';
import {
  errorMessage,
  jsonError,
  parseId,
  readBody,
  stringField,
  validBookmarkUrl,
} from '@/lib/server/route';
import { addBookmarkRecord, deleteBookmark } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await readBody(request);
    const label = stringField(body, 'label');
    const url = validBookmarkUrl(stringField(body, 'url'));

    if (!label) return jsonError('label is required', 400);
    if (!url) return jsonError('a valid http(s) url is required', 400);

    const item = await addBookmarkRecord('bookmarks', label, url);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = parseId(request.nextUrl.searchParams.get('id'));
    if (id === null) return jsonError('a valid id is required', 400);

    await deleteBookmark('bookmarks', id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}
