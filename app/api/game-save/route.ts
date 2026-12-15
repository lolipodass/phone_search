import { NextRequest, NextResponse } from 'next/server';
import { errorMessage, getSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 200_000;
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  try {
    const { data, error } = await getSupabase()
      .from('game_saves')
      .select('version, data')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ save: null }, { headers: NO_STORE });
    const save = data.data as Record<string, unknown>;
    return NextResponse.json(
      { save: { ...save, version: data.version } },
      { headers: NO_STORE },
    );
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) {
      return NextResponse.json({ error: 'save too large' }, { status: 413, headers: NO_STORE });
    }
    const body = JSON.parse(text) as { version?: unknown; meta?: unknown; run?: unknown };
    if (typeof body.version !== 'number' || !Number.isInteger(body.version)) {
      return NextResponse.json({ error: 'version is required' }, { status: 400, headers: NO_STORE });
    }
    if (!body.meta || typeof body.meta !== 'object') {
      return NextResponse.json({ error: 'meta is required' }, { status: 400, headers: NO_STORE });
    }
    if (body.run !== null && typeof body.run !== 'object') {
      return NextResponse.json({ error: 'run must be an object or null' }, { status: 400, headers: NO_STORE });
    }

    const { error } = await getSupabase()
      .from('game_saves')
      .upsert({
        id: 1,
        version: body.version,
        data: { meta: body.meta, run: body.run ?? null },
        updated_at: new Date().toISOString(),
      });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: 'invalid JSON' }, { status: 400, headers: NO_STORE });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500, headers: NO_STORE });
  }
}
