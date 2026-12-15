# Cloud Search

A tiny, keyboard-first search app for very small screens, hosted on Vercel.

## Features

- Three search modes in one bar: **DDG** (default), **Google**, and **URL** (open the typed address directly).
- Cloud **search history** (last 100 entries), shared across all your phones via Supabase.
- Cloud **bookmarks** (last 100) with custom names.
- **Echo Run** roguelike (Game tab, key `6`) with cloud saves: meta progress and the current run are written to Supabase automatically. Status effects, relics, achievements, and seven playable classes.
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

Key handling is centralized in `hooks/useKeyController.ts`. There are two modes; `*` toggles between them. The badge in the bottom-right corner shows the current mode and language.

### T9 typing mode (default)

Predictive text works in **every text field** (search, bookmark names, and URLs). In this mode the fields are rendered as non-focusable displays instead of `<input>` elements, so the phone never opens its own native text dialog over the app's key handling. Click/Tab to a display to choose which field receives the letters; the active one is highlighted.

| Key | Action |
| --- | --- |
| `2`-`9` | Letter keys. One press per letter; the best matching word is written into the active display |
| `0` | Commit the word and insert a space |
| `1` | Backspace |
| `#` | Switch English ↔ Russian |
| `*` | Switch to selecting mode |

Suggested words appear in a strip below the search field. Tab to a suggestion and press Enter to pick it. Words come from bundled ~5,000-word dictionaries for each language (`lib/dictionaries/`), ordered with common words first. Russian uses the keypad groups `2 абвг`, `3 деёжз`, `4 ийкл`, `5 мноп`, `6 рсту`, `7 фхцч`, `8 шщъы`, `9 ьэюя`; English uses the standard `abc`/`def`/… layout.

### Plain text

Press `*` to switch to selecting mode. Real inputs are mounted there, so normal keyboard or touch typing works in any field.

### Selecting mode

| Key | Action |
| --- | --- |
| `1` | DuckDuckGo mode |
| `2` | Google mode |
| `3` | Direct URL mode |
| `4` | History panel |
| `5` | Links panel |
| `9` | Start the secret code |
| `0` | Lock the secret area |
| `*` | Switch back to T9 typing mode |

The mode and panel selectors are also plain buttons with number badges, so they work by click/tap or Tab + Enter. `Tab` moves through controls, `↑`/`↓` walk history/bookmark rows, `Enter` activates, and `Esc` blurs the current field. The old `/` and `Ctrl/Cmd+K` shortcuts were removed because they do not work on feature phones.

In the Links and secret panels the bookmark list comes **before** the add form in tab order, and arrow keys wrap around the list, since opening links is the common action. `5` focuses the first saved link (or the add form if the list is empty).

## Layout

History and bookmarks are shown as a grid of compact tiles: 3 columns on small screens, 4 from ~420px and 6 from ~640px. Each tile contains the query or link name (up to two lines), plus small engine/bookmark/delete controls in its corners. Secret bookmarks use the same grid.

Arrow keys navigate by **grid position**, not DOM order: `←`/`→` move within a row and `↑`/`↓` move by a whole column (the column count is read from the rendered CSS grid). This works from any button inside a tile, and `↑`/`↓` from the search field jump into the history grid.

## History behaviour

- Re-running a history row does **not** add a duplicate entry.
- The engine badge on a history row is a button: activate it to run that same query on the other search engine (DDG ↔ Google). It does create a new history entry, because it is a new search.

## Hidden secret links

Nothing in the app advertises this feature — no button, label, or hint.

- In **selecting mode** (press `*` once if you are in T9 mode), type the 4-digit code — default `9241`. The hidden panel opens on the last digit.
- The code starts with `9`, which is unbound in selecting mode. While the code is being entered, every digit is captured silently: pressing `2` after `9` will **not** switch to Google. A wrong code simply does nothing.
- Press `0` to lock again. The secret links are immediately dropped from memory, and switching to History or Links via `4`/`5` does the same.
- Searching while unlocked **never writes to history**. Secret links live in their own table and every request to `/api/secret-bookmarks` must carry the code in an `x-secret-code` header.
- Change the code with the `NEXT_PUBLIC_SECRET_CODE` build variable (keep it 4 digits starting with 9). Because a 4-digit code is short, treat this as hiding links from casual users, not strong security.
- Run the updated `supabase/schema.sql` again so the `secret_bookmarks` table is created.

## Echo Run saves

Game progress is stored in one row (`id = 1`) of the `game_saves` table created by `supabase/schema.sql`: the versioned JSON holds meta progress (echoes, upgrades, unlocks, codex) and the active run. Re-run the schema in the Supabase SQL editor if you deployed before the game was added; without the table the app falls back to saving on the current device only.

Saves are written a moment after any change, on exit, and when the tab is hidden or closed. Writes are serialized so an older state cannot overwrite a newer one, and a local snapshot is kept as a safety net if Supabase is unreachable. The header badge shows `saved`, `saving…`, or `offline`.

## Echo Run gameplay

Turns are AP-based and enemy attacks are telegraphed in red on the board. Step out of danger or cancel an intent with a skill. Damage-over-time (Burn, Poison, Bleed) ticks after enemy actions; Weak reduces damage dealt, Vulnerable increases damage taken, and Slow/Haste change how far a foe moves before telegraphing. Ranged foes back away if you close in; armored foes shrug off small hits; bosses act faster once enraged.

- **Surge (key `8`)** is an active resource built by hitting foes. Spending 3 charges bursts every foe within 2 tiles, grants +2 AP and +2 ATK, clears your ailments, and makes you immune to new statuses for one enemy phase. **This is when relics fire** — Ember Heart burns, Venom Fang poisons, Ward Stone shields, Swift Boots add AP, and so on. Nothing is automatic: choosing the moment is the decision.
- **Stance (key `9`)** cycles Steady (+1 DEF) → Aggressive (+2 ATK) → Reckless (+4 ATK, −1 DEF, +25% damage taken). Switching is free; living with the trade-off is not. Switch Aggressive to finish a foe, Steady before a beacon, Reckless when you need a burst.
- **Hazard waves** mark a full row or column two turns ahead, then sweep it for heavy true damage plus Burn or Slow. Enemies can be caught in it too, so you can lure them onto the line.
- **Boss charges** telegraph a nine-tile slam one turn before it lands. Either leave the marked footprint or land a single 4+ damage hit to disrupt it — light chip damage will not save you.
- **Relics** are found in chests, dropped by bosses, and occasionally offered on level-up. Their descriptions all begin with "Surge:" so their value depends on your timing. Your collection is listed on the `#` character sheet.
- **Achievements** are meta goals (win without killing, reach a x10 combo, win at heat 5, carry three relics, and so on). Each pays echoes once; browse them from the title menu. Echoes buy permanent upgrades and unlock the Mystic, Echo, Pyromancer, and Alchemist classes.
- Foes are tougher than before: more enemies per floor, more HP/ATK scaling, armor on bruisers and bosses, less campfire healing, and wave hazards from floor 6 onward.

Save version 4 adds active systems and retuned relics. Existing meta progress migrates automatically, but an in-progress run saved by an older engine is discarded on load (start a new one).

## Notes

- Direct URLs are normalized to `http(s)` and rejected if they use another scheme.
- History saves are best-effort: a storage failure will not stop a search from opening.
- The API routes are intentionally open (single user, no token). Anyone with the URL can read or clear your history.
