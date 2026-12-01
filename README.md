# Cloud Search

A tiny, keyboard-first search app for very small screens, deployed on Vercel. The UI is a client component, while all data access runs in **server route handlers** — a deliberate home for future cloud logic.

## Architecture

- `app/api/state` — one GET on page load returns history and bookmarks together (one function invocation instead of two).
- `app/api/history`, `app/api/bookmarks`, `app/api/secret-bookmarks` — mutations. The client updates local state from the response, so writing does **not** trigger extra GETs.
- Route handlers share `lib/server/supabase.ts` (a small REST client) and `lib/server/route.ts` (validation/errors). Supabase credentials stay server-side unless you choose the publishable-key setup.
- The hidden-links code is checked in `/api/secret-bookmarks` (in the cloud), not just in the UI.

This keeps function usage low without removing the server layer.

## Features

- Three search modes in one bar: **DDG** (default), **Google**, and **URL** (open the typed address directly).
- Cloud **search history** (last 100 entries), shared across all your phones via Supabase.
- Cloud **bookmarks** (last 100) with custom names.
- Turn any history entry into a bookmark with the `☆` button — the name and URL are prefilled for you to confirm.
- Built for ~240×360 viewports and full tab/keyboard navigation; touch also works.
- Hidden, code-gated secret bookmarks.

## Setup

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it. This creates the tables, the anon RLS policies, and the insert/prune functions.
3. Go to **Project Settings → API Keys** (or the **Connect** dialog) and copy your keys.

Either setup works:

| Setup | Environment variables |
| --- | --- |
| Publishable key (recommended) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Secret key | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`) |
| Legacy keys | `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

A publishable key runs as the `anon` Postgres role and needs the policies from `supabase/schema.sql`. A secret key bypasses RLS and is never sent to the browser. Both are read only in server route handlers.

### 2. Local development

```bash
cp .env.local.example .env.local
# fill in the two values from step 1
npm install
npm run dev
```

Open http://localhost:3000. `npm run build` produces the deployable Next.js app.

### 3. Deploy to Vercel (GitHub repo)

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Add the environment variables from the table above.
4. Deploy. Open the Vercel URL in your phone's cloud-apps service.

If you use `NEXT_PUBLIC_*` variables, Vercel inlines them at build time — rebuild after changing them.

## Keyboard

| Key | Action |
| --- | --- |
| `1` | DuckDuckGo mode |
| `2` | Google mode |
| `3` | Direct URL mode |
| `4` | History panel |
| `5` | Links panel |
| `*`, then a digit | Same shortcuts while a text field is focused (so numbers can still be typed in queries) |
| `Tab` | Move through every control in order |
| `/` or `Ctrl/Cmd + K` | Focus the search box |
| `↑` / `↓` | Walk through history (or bookmark) rows |
| `Enter` | Run a search, open a bookmark, or submit a form |
| `Esc` | Blur the current input / cancel a pending `*` command |

Digits `1`-`5` work directly whenever focus is not in a text field. While typing a query, press `*` (or `#`) first to arm a one-shot command — the status line confirms it. The mode and panel selectors are plain buttons with visible number badges, so they also work by click/tap or Tab + Enter on feature phones. A skip link appears at the top when focused.

In the Links and secret panels the bookmark list comes **before** the add form in tab order, and arrow keys wrap around the list, since opening links is the common action. `5` focuses the first saved link (or the add form if the list is empty).

## History behaviour

- Re-running a history row does **not** add a duplicate entry.
- The engine badge on a history row is a button: activate it to run that same query on the other search engine (DDG ↔ Google). It does create a new history entry, because it is a new search.

## Hidden secret links

Nothing in the app advertises this feature — no button, label, or hint.

- Type the 4-digit code (default `9241`) and the hidden panel opens as soon as the last digit is entered. The code must start with `9`, and `9` is not bound to any other action.
- While the code is being entered, all digits are captured silently: pressing `2` after `9` will **not** switch to Google. A wrong code simply does nothing.
- If focus is inside a text field, press `*` first, then the code, so the digits aren't typed into the field.
- Press `0` to lock again. The secret links are immediately dropped from memory, and switching to History or Links via `4`/`5` does the same.
- Every request to `/api/secret-bookmarks` carries the code in an `x-secret-code` header; the route handler rejects a wrong code with 401.
- Change the code with the `NEXT_PUBLIC_SECRET_CODE` build variable (keep it 4 digits starting with 9).

**This is hiding, not security.** The code is in the browser bundle, and with a publishable key the anon role can read every table directly. Treat it as keeping casual users from stumbling on the links.

## Notes

- Direct URLs are normalized to `http(s)` and rejected if they use another scheme.
- History saves are best-effort: a storage failure will not stop a search from opening.
- With the publishable-key setup, anyone with the key can read or clear your data. Don't put anything sensitive in history or bookmarks.
