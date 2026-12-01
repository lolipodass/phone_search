import { NextRequest, NextResponse } from 'next/server';
import { SECRET_CODE } from '@/lib/config';
import {
  errorMessage,
  jsonError,
  parseId,
  readBody,
  stringField,
  validBookmarkUrl,
} from '@/lib/server/route';
import { addBookmarkRecord, deleteBookmark, getBookmarks } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

/** The code travels in a header and is checked here, in the cloud. */
function authorized(request: NextRequest): boolean {
  return request.headers.get('x-secret-code') === SECRET_CODE;
}

const unauthorized = () => jsonError('unauthorized', 401);

export async function GET(request: NextRequest) {
  if (!authorized(request)) return unauthorized();
  try {
    return NextResponse.json({ items: await getBookmarks('secret_bookmarks') });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return unauthorized();
  try {
    const body = await readBody(request);
    const label = stringField(body, 'label');
    const url = validBookmarkUrl(stringField(body, 'url'));

    if (!label) return jsonError('label is required', 400);
    if (!url) return jsonError('a valid http(s) url is required', 400);

    const item = await addBookmarkRecord('secret_bookmarks', label, url);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) return unauthorized();
  try {
    const id = parseId(request.nextUrl.searchParams.get('id'));
    if (id === null) return jsonError('a valid id is required', 400);

    await deleteBookmark('secret_bookmarks', id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(errorMessage(error), 500);
  }
}
