# Cloud Search

A tiny, keyboard-first search app for very small screens, hosted on Vercel.

## Features

- Three search modes in one bar: **DDG** (default), **Google**, and **URL** (open the typed address directly).
- Cloud **search history** (last 100 entries), shared across all your phones via Supabase.
- Cloud **bookmarks** (last 100) with custom names.
- Turn any history entry into a bookmark with the `☆` button — the name and URL are prefilled for you to confirm.
- Built for ~240×360 viewports and full tab/keyboard navigation; touch also works.

## Setup

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it. This creates the tables and the anon RLS policies.
3. Go to **Project Settings → API Keys** (or the **Connect** dialog) and copy your keys.

The app accepts either key setup:

| Setup | Environment variables |
| --- | --- |
| Secret key (recommended if available) | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`) |
| Publishable key only | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) |
| Legacy keys | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |

A publishable key runs as the `anon` Postgres role, so it needs the anon policies from `supabase/schema.sql`. A secret key bypasses RLS. Both are read only in server API routes — neither key is required in client code.

> New Supabase projects show `sb_publishable_...` / `sb_secret_...` keys. If you only see the publishable key, use Setup 2 above — no secret key is required.

### 2. Local development

```bash
cp .env.local.example .env.local
# fill in the two values from step 1
npm install
npm run dev
```

Open http://localhost:3000.

### 3. Deploy to Vercel (GitHub repo)

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Add the environment variables from the table above — for example `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. Deploy. Open the Vercel URL in your phone's cloud-apps service.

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
- Searching while unlocked **never writes to history**. Secret links live in their own table and every request to `/api/secret-bookmarks` must carry the code in an `x-secret-code` header.
- Change the code with the `NEXT_PUBLIC_SECRET_CODE` build variable (keep it 4 digits starting with 9). Because a 4-digit code is short, treat this as hiding links from casual users, not strong security.
- Run the updated `supabase/schema.sql` again so the `secret_bookmarks` table is created.

## Notes

- Direct URLs are normalized to `http(s)` and rejected if they use another scheme.
- History saves are best-effort: a storage failure will not stop a search from opening.
- The API routes are intentionally open (single user, no token). Anyone with the URL can read or clear your history.
