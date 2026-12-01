/**
 * Build-time setting visible in the browser. Server-side Supabase credentials
 * live in lib/server/config.ts and never reach the client bundle.
 */
export const SECRET_CODE = process.env.NEXT_PUBLIC_SECRET_CODE || '9241';
