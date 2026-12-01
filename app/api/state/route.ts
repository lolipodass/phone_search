import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/server/route';
import { getBookmarks, getHistory } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

/** One call on page load instead of separate history and bookmark requests. */
export async function GET() {
  try {
    const [history, bookmarks] = await Promise.all([
      getHistory(),
      getBookmarks('bookmarks'),
    ]);
    return NextResponse.json({ history, bookmarks });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
