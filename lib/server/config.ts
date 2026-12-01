/**
 * Server-only Supabase config. Accepts the new secret key, the legacy
 * service-role key, or the publishable key used by the browser.
 */
export function supabaseConfig(): { url: string; key: string } {
  const url =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!url || !key) {
    throw new Error(
      'Missing Supabase URL or key. Set SUPABASE_URL + SUPABASE_SECRET_KEY, or NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See .env.local.example and README.md.',
    );
  }

  return { url, key };
}
