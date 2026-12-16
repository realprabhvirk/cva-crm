# CVA Painting — CRM Build Instructions

## READ THIS FIRST — NON-NEGOTIABLE RULES

1. **The existing invoice, quote, and letterhead PDF/document designs must not change — at all.** Not the fonts, spacing, layout, colours, logo placement, nothing. Find the current working files in this project folder (the existing invoice generator HTML and the `letterhead/` folder) and **copy the exact rendering function and exact CSS rules** for the printable document into the new app, unmodified. Verify by rendering both old and new with identical sample data and diffing the output — it must be byte-for-byte or visually identical.
2. Only the **app chrome** (dashboard, navigation, sidebar, buttons, modals, forms) is being redesigned. The **printable output** is not being touched.
3. This app is for **elderly tradespeople** who are not tech-savvy. Every screen must be big, obvious, high-contrast, minimal choices per screen, minimal typing. No jargon, no clutter, no hidden menus.
4. Do not proceed to build any app code until Phase 0 (setup) is fully complete and confirmed working (i.e. you can connect to Supabase and see the tables, and a blank Vercel deployment is live).

---

## PHASE 0 — ACCOUNTS & INFRASTRUCTURE SETUP (do this before writing app code)

### 0.1 Supabase setup
1. Create a new Supabase project (I will do this manually and give you the credentials, OR walk me through exactly what to click if you want me to do it live).
2. Once the project exists, gather and store these in a local `.env.local` file (never commit this file — add it to `.gitignore` immediately):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only, never exposed to the browser)
3. In Supabase Auth settings:
   - **Disable public sign-ups** entirely. Users are added manually by me via the Supabase dashboard (Authentication → Users → Add User). There is no sign-up screen in this app, ever.
   - Enable **Email/Password** login.
   - Enable **Google OAuth** provider (I will supply Google Cloud OAuth client ID/secret — walk me through creating those in Google Cloud Console if needed, including the correct redirect URI to paste back into Supabase).
   - Enable **Apple OAuth** provider (I will supply Apple Developer credentials — same, walk me through it if needed).
4. Confirm Row Level Security (RLS) will be enabled on every table (see schema below) — no table is left public.

### 0.2 Database schema (run as SQL in Supabase SQL editor)
Create these tables. Use `uuid` primary keys, `created_at`/`updated_at` timestamps with defaults, and a `deleted_at` (soft delete, nullable) on everything so nothing is ever hard-deleted by accident — elderly users will fat-finger delete buttons.

- `business_settings` — single row (or one row per business if we ever expand), holds: business name, ABN, logo URL, address, phone, email, bank name, BSB, account number, account name, payment terms/notes, default colour theme, default letterhead selection.
- `clients` — id, name, company name (nullable), email, phone, address, notes, created_at, updated_at, deleted_at.
- `documents` — a single table for **both invoices and quotes** (they're the same shape, differentiated by a `type` column: `'quote'` or `'invoice'`), containing: id, client_id (nullable — a document can exist with no client), type, document_number (e.g. CVA-Q-#### / CVA-I-####), status, line_items (jsonb), gst_enabled (bool), notes, template/theme chosen, issue_date, due_date (nullable), converted_from_id (nullable, points back to the quote it was converted from, if applicable), created_at, updated_at, deleted_at.
- `letters` — id, client_id (nullable), headline, recipient_name, date, body (text/html), letterhead_selected, created_at, updated_at, deleted_at.
- Set up **RLS policies** so authenticated users can only read/write rows belonging to their business (if this ever supports multiple businesses/logins beyond just the one client — for now, simplest safe policy is: any authenticated user can read/write all rows, since this is a single small business with a handful of trusted logins I create manually).

### 0.3 Vercel setup
1. Create a new Vercel project connected to this repo/folder.
2. Add the Supabase env vars above into Vercel's Environment Variables settings (Production + Preview).
3. Confirm a blank deploy goes live successfully before any real app code is added — this confirms the pipeline works.
4. Set up automatic deploys on push to `main`.

### 0.4 Repo/folder setup
- Do this work in a **new subfolder** so the currently-working files stay untouched and usable as reference and as a fallback.
- Add `.env.local`, `node_modules`, and build output folders to `.gitignore`.

Once all of Phase 0 is confirmed working, stop and tell me it's ready before moving to Phase 1.

---

## PHASE 1 — TECH STACK

- Framework: React (via Vite) — lightweight, fine for the old laptop since Vercel does the building, not the client machine. Keep dependencies minimal.
- Local database: **IndexedDB via Dexie.js** — this is the app's real "read/write" layer day to day, works fully offline.
- Backend/cloud database + auth: **Supabase**.
- Sync layer: custom sync queue (see Phase 4) — local-first, background push/pull to Supabase.
- PWA: `vite-plugin-pwa` for manifest + service worker generation, offline caching of app shell.
- Hosting: Vercel.
- No heavy UI framework needed — hand-roll simple, large, high-contrast components, or use a minimal component set if it speeds things up without adding bloat.

---

## PHASE 2 — AUTH & OFFLINE LOGIN

This is the trickiest part — get it right:

1. Login screen: simple, centered, big buttons. Three options: **Email/Password**, **Continue with Google**, **Continue with Apple**. No sign-up link anywhere — this app has no self-service account creation.
2. On successful login, **cache the Supabase session (access token + refresh token) in IndexedDB**, not just relying on Supabase's default localStorage session handling — we need this retrievable reliably offline.
3. On app load:
   - Check IndexedDB for a cached valid session.
   - If found → let the user straight into the app immediately, no network call required, no spinner blocking access.
   - If online, silently attempt to refresh/validate the token in the background; if the refresh fails (e.g. revoked), gracefully log out.
   - If no cached session exists at all → show the login screen (requires internet for this first-time login only).
4. Once logged in once on a device, that device should be able to open the app fully offline indefinitely (until token refresh fails, which requires being online again — normal expected behaviour).

---

## PHASE 3 — APP STRUCTURE

### Navigation (5 tabs, always visible, big and simple — bottom nav bar on iPad/iPhone, side nav on laptop)
1. **Dashboard**
2. **Invoice**
3. **Letter**
4. **Clients**
5. **Settings**

### Dashboard
- Large, friendly stats at a glance: e.g. total clients, open quotes, unpaid invoices, recent activity — keep it to 3-4 stat cards max, don't overwhelm.
- Below stats: **big, obvious quick-access buttons/cards** for the three things they'll use most: **New Invoice**, **New Letter**, **Clients**. These should be the visually dominant thing on the page — bigger than the stats.
- Recent documents list (last few invoices/quotes/letters, tap to reopen).

### Invoice tab (general, standalone)
- Create a new quote or invoice **without requiring a client** — walk straight into the editor.
- Inside the editor, an optional "Assign a client" picker (search existing clients or pick "None"). Assigning a client later links this document into that client's profile automatically — same document, not a duplicate.
- Preserve **all existing functionality** from the current invoice generator: line items, GST toggle, notes, auto-numbering (continue existing CVA-I-#### / CVA-Q-#### counters), template/theme selection, live preview, save, print/export PDF, undo/redo.
- Toast notifications instead of `alert()`. In-app confirm dialog (not browser native `confirm()`) for deletes.

### Letter tab (general, standalone)
- Same logic as Invoice: create a letter with no client, or assign a client (existing or none).
- Preserve the exact current letterhead design, fonts (Montserrat/Open Sans via Google Fonts), A4 print sizing, the SVG corner graphics, contenteditable editing behaviour, plain-text paste stripping, the live tab-title-updates-to-recipient-name trick, and the floating Export/Print PDF button that hides on print.

### Clients tab
- List of clients — big, simple list, searchable (by name or company).
- Tap a client → **client profile page**, showing:
  - Client's contact details (edit inline).
  - Tabs or clearly separated sections within the profile for **Quotes**, **Invoices**, and **Letters** belonging to that client.
  - A big "New Quote," "New Invoice," and "New Letter" button right there in the client profile — creates the document pre-assigned to this client, skips the client picker step.
  - Tapping any existing quote/invoice/letter in the list reopens it in the editor, fully editable, same as opening it from the general tabs.
- **Quote → Invoice conversion**, from within a client's saved quote (same behaviour as the current app, kept):
  - Button: "Convert to Invoice."
  - On click, before converting, prompt for a **due date** — this is mandatory by default, but include a clear "No due date" checkbox/toggle option to skip it if they choose.
  - Carries over client details, line items, notes, template, colour theme; assigns a new invoice number from the existing counter; sets today's date as issue date; saves as a new invoice, linked via `converted_from_id`; leaves the original quote untouched and still viewable.
- "New Client" button — simple form, big fields, minimal required inputs (just name is enough to start; everything else optional and editable later).

### Settings tab
- This is where all the business info lives, mirroring what the current app's Settings modal already holds — pull the exact structure from the existing file so nothing is missed:
  - Business name, logo (upload + "Reset to Default" back to `cva logo new.png`).
  - ABN.
  - Address, phone, email.
  - Bank/payment details (bank name, BSB, account number, account name, any payment terms/notes).
  - Colour theme — base the default palette on the navy/blue in the current logo and letterhead design; keep the existing colour-theme preset system (presets + custom RGB sliders), and **fix the known bug** where the settings modal used to close itself when dragging a colour slider.
  - Letterhead picker — make this its own **clearly labelled, dedicated section** with a visible name and thumbnail (not buried as one tile in a grid) so it's obvious and easy to find, listing available letterheads from the `letterhead` folder.
- Changes here should apply as defaults across new invoices/quotes/letters app-wide.

---

## PHASE 4 — LOCAL-FIRST DATA & SYNC

1. **All reads and writes in the app go to IndexedDB first**, always — this makes the app feel instant regardless of connection, and is what makes offline mode actually work for creating/editing invoices, not just viewing.
2. Every write to IndexedDB also gets queued in a small local "pending sync" table/list.
3. A background sync process:
   - Runs whenever the app detects it's online (on load, on reconnect, and periodically while open).
   - Pushes queued local changes up to Supabase.
   - Pulls down any changes from Supabase that aren't yet reflected locally (in case the client edited something on the iPad and now opens the laptop).
   - Simple **last-write-wins** conflict resolution based on `updated_at` timestamp — this is an invoicing app for one small business, don't overbuild merge logic here.
4. No sync spinners or blocking UI — sync happens quietly in the background. A small, subtle "last synced" indicator somewhere (e.g. in Settings or a corner of the dashboard) is enough for peace of mind, nothing intrusive.

---

## PHASE 5 — PWA / INSTALLABILITY

1. Add a web app manifest (name, icons at multiple sizes generated from the existing logo, theme colour matching the app's navy/blue palette, `display: standalone`).
2. Add a service worker (via `vite-plugin-pwa`) that caches the app shell (HTML/CSS/JS) so the app **loads fully offline** once installed, including on first launch after being installed without internet present at that exact moment (as long as it was installed while online at least once).
3. Confirm install works and looks correct on: iPad Safari (Add to Home Screen), iPhone Safari (Add to Home Screen), and desktop Chrome/Edge on Windows 10 (install icon in address bar, appears as its own taskbar/desktop icon, opens in its own window with no browser chrome).

---

## PHASE 6 — TESTING CHECKLIST (do all of this before calling it done)

- Fresh install on a Windows 10 laptop, logs in with internet once, then works fully with wifi disabled: create a client, create a quote, create an invoice, create a letter, edit settings, convert a quote to invoice with a due date and with "no due date."
- Reconnect to internet and confirm everything created offline syncs up to Supabase (check the Supabase table data directly to confirm).
- Same flow on iPad (Safari, installed to home screen).
- Log in on a second device and confirm data created on device one appears on device two after both have synced.
- Diff the rendered invoice/quote/letter output against the current live files with identical sample data — confirm the printable document is visually and structurally unchanged.
- Delete a client/invoice/letter — confirm the in-app confirm dialog appears (not a browser popup) and the item is soft-deleted, recoverable if needed.
- Test on an older/slower device or throttled connection in dev tools to confirm nothing feels sluggish.

---

## SUMMARY OF WHAT MUST NOT CHANGE

- The invoice, quote, and letterhead **printed/exported document design** — fonts, layout, spacing, colours, logo placement, all of it.
- The existing document numbering counters (CVA-I-####, CVA-Q-####) — continue them, don't reset.
- The letterhead's Google Fonts (Montserrat, Open Sans), A4 print sizing, SVG corner graphics, contenteditable behaviour.

## SUMMARY OF WHAT'S NEW

- Full CRM structure: Dashboard, Invoice, Letter, Clients, Settings.
- Client profiles containing their own quotes, invoices, and letters.
- Supabase-backed accounts (manually created, no public sign-up), Google/Apple/email login.
- Offline-first local storage (IndexedDB) with background sync to Supabase.
- Installable PWA on iPad, iPhone, and Windows 10 laptop, working fully offline after first login.
- Redesigned, elderly-friendly app chrome — big buttons, simple navigation, minimal clutter — while the documents themselves stay identical.
