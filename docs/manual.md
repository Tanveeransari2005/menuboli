
# MenuBoli v2.0.0 — Setup & User Guide

**Multi-restaurant QR menus · English + हिंदी · Orders on WhatsApp · Dish stories**

This guide is written in simple English. Every step has a "Check" so you know it worked.

---

## 1. What you are getting

| Part | Who uses it | What it does |
|---|---|---|
| **Website** (web build zip) | Guests + restaurant owners | Guests scan the QR → menu opens in Chrome/Safari. **No app install for guests.** Owners can also use the dashboard here. |
| **Android app** (MenuBoli-v2.0.0.apk) | Restaurant owners only | Same dashboard as an app: add dishes, photos, print QR, see orders. |
| **Supabase** (free) | Runs in the background | Stores restaurants, dishes, photos and order history. Keeps every restaurant's data locked to its own account. |
| **Platform console** (secret address) | Only you | See all restaurants, preview menus, pause / resume a restaurant. Restaurants never see it. |

How an order works: Guest scans the table QR → `https://your-site/r/<restaurant>?table=7` opens → guest picks dishes → taps **Send order on WhatsApp** → WhatsApp opens with the full order (items, total, table number, note) addressed to **that restaurant's own WhatsApp number** → guest taps Send. The order is also saved in the owner's **Orders** tab.

There is **no demo data**. A fresh install is empty until a restaurant signs up.

---

## 2. What you need (all free)

1. A real **Gmail or GitHub account** (Supabase blocks temporary e-mail addresses).
2. A **Supabase** account → https://supabase.com
3. A **Netlify** account (easiest) → https://app.netlify.com — or GitHub Pages.
4. The files from this delivery: `MenuBoli-v2.0.0-web.zip`, `MenuBoli-v2.0.0.apk`, `MenuBoli-v2.0.0-source.zip` (the database file is inside the source zip at `supabase/migrations/20261208000000_menuboli_v2.sql`).

Time needed: about 30 minutes, one time only.

---

## 3. Step 1 — Create the Supabase project

1. Open **supabase.com** → **Start your project** → **Continue with GitHub** (or sign up with your Gmail).
2. Click **New project**.
   - Organization: your name (free plan)
   - Project name: `menuboli`
   - Database password: click **Generate a password** and save it somewhere safe
   - Region: **South Asia (Mumbai)** — fastest for India
3. Click **Create new project** and wait 1–2 minutes until the dashboard opens.

**Check:** You see your project's home page with "Project URL" and API keys.

> **Note:** Free Supabase projects **pause after 7 days with no activity**. A restaurant using the menu daily keeps it awake. If it pauses, open supabase.com and click **Restore project**.

---

## 4. Step 2 — Run the database file (one time)

1. In Supabase, left menu → **SQL Editor** → **New query**.
2. Open `supabase/migrations/20261208000000_menuboli_v2.sql` (from the source zip) in any text editor (Notepad is fine). Select all → copy.
3. Paste into the SQL Editor → click **Run** (or Ctrl + Enter).

**Check:** the result says **"Success. No rows returned"**.
Left menu → **Table Editor** shows: `restaurants`, `categories`, `dishes`, `orders`, `platform_admins`.
Left menu → **Storage** shows a bucket named `menu-images` (public).

Running it again later is safe — it only adds what is missing.

---

## 5. Step 3 — Copy your two keys

Supabase → **Project Settings** (gear icon) → **API** (in newer dashboards: **Data API** and **API Keys**).

Copy:
- **Project URL** — looks like `https://abcdxyz.supabase.co`
- **anon public key** — a long text starting with `eyJ…` (or a "publishable" key starting with `sb_publishable_`)

> **Safe:** The anon key is safe to put on a website — all security is enforced inside the database. **Never** use or share the `service_role` / secret key.

---

## 6. Step 4 — Put the keys into config.js

1. Unzip `MenuBoli-v2.0.0-web.zip` into a folder, e.g. `menuboli-web`.
2. Open `menuboli-web/config.js` in Notepad and fill it in:

```
window.MENUBOLI_CONFIG = {
  supabaseUrl: "https://abcdxyz.supabase.co",
  supabaseAnonKey: "eyJhbGciOi....",
  publicSiteUrl: "https://menuboli.netlify.app",
  supportEmail: "your@gmail.com"
};
```

- `publicSiteUrl` = the address where your website will live (step 5). It is printed inside every QR code.
- Save the file. No rebuild is needed — the website reads this file every time it opens.

---

## 7. Step 5 — Put the website online (Netlify, recommended)

1. Open **app.netlify.com** → sign in with GitHub/Gmail.
2. **Add new site → Deploy manually**.
3. Drag the whole `menuboli-web` folder (the one that contains `index.html` and `config.js`) onto the page.
4. When it finishes: **Site configuration → Change site name** → type `menuboli` → Save.
   Your site is now **https://menuboli.netlify.app**.
   - If `menuboli` is taken, choose another name (e.g. `menuboli-jaipur`). Then put that address in `config.js` (`publicSiteUrl`), upload again, and rebuild the APK with that address (section 13) so menu links open in the owner app.
5. Supabase → **Authentication → URL Configuration**:
   - **Site URL**: `https://menuboli.netlify.app`
   - **Redirect URLs**: add `https://menuboli.netlify.app/dashboard`

**Check:** open `https://menuboli.netlify.app` — you see the MenuBoli home page. Open `/dashboard` — you see Sign in / Create account.

Updating later: change files → drag the folder again into **Deploys**.

**GitHub Pages instead?** Create a repository named `<your-username>.github.io`, upload all files from the web folder (including `404.html`, `.nojekyll`, `.well-known`), then **Settings → Pages → Deploy from branch → main / root**. Use `https://<your-username>.github.io` as `publicSiteUrl`. (A project page like `/<repo>/` needs a rebuild with `MENUBOLI_BASE=/<repo>/` — see section 13.)

**Vercel** also works: the zip contains `vercel.json`.

---

## 8. Step 6 — Make yourself the platform admin

1. On your website open `/dashboard` → **Create account** with your own Gmail → open the confirmation e-mail → click the link.
   (You can also set up your own restaurant with this account, or skip it.)
2. Supabase → **SQL Editor → New query**, paste this with **your** e-mail, then **Run**:

```
insert into public.platform_admins (user_id, note)
select id, 'owner' from auth.users where email = 'you@gmail.com';
```

**Check:** "Success. 1 row" (if it says 0 rows, the e-mail is wrong or you have not signed up yet).

3. Open your secret console address (given to you separately in the delivery report — format `https://your-site/console-xxxxxxxxxx`) and sign in.

What you can do there: see every restaurant (name, link, owner e-mail, WhatsApp, number of dishes and orders), preview any menu, **Pause** a restaurant (guests then see "Menu is paused") and **Resume** it.

Privacy of the console: it has no link anywhere, restaurants never see it, and the database itself refuses console data to anyone who is not in `platform_admins` — even if someone finds the address they only see "Page not found". Owners cannot un-pause themselves.

To remove an admin: `delete from public.platform_admins where user_id = (select id from auth.users where email = 'x@gmail.com');`

---

## 9. Step 7 — Install the owner app (Android)

1. Copy `MenuBoli-v2.0.0.apk` to the restaurant owner's phone (WhatsApp to yourself / Google Drive / USB).
2. Tap it → allow **Install unknown apps** for that source when asked → **Install**.
   - If MenuBoli v1 is installed, v2 installs over it as an update (same signing key).
3. Open MenuBoli → **Connect MenuBoli** screen → type your website address, e.g. `menuboli.netlify.app` → **Connect**.
   (Or open "Enter Supabase details instead" and paste the Project URL + anon key + website address.)
4. Create account / Sign in.

**Check:** the app shows the owner's dashboard. The details are saved only on that phone; **Profile → Disconnect this app** resets it.

The app asks for **no permissions** except internet. Photos are picked with the normal Android picker.

---

## 10. Daily use for a restaurant owner

**First time (one minute):** Restaurant name → menu link is filled automatically (e.g. `sharma-dhaba`) → WhatsApp number (country code +91 is already selected; type the 10-digit number) → optional address and a short line in English and Hindi → **Create my menu**.

**Menu tab**
- **Add section** (Starters, Main Course, Drinks…). One-tap suggestions appear when the menu is empty.
- **Add dish**: photo (camera or gallery — resized automatically on the phone), name in English and Hindi, price, section, Veg / Non-veg, spice level, description, **Available** switch.
- Arrows ↑ ↓ change the order of sections and dishes. The switch on each dish hides "Add" for guests when it is finished for the day.
- **Write your own story (optional)**: leave empty and MenuBoli writes it automatically. **Preview story** shows it right away.

**QR & print tab**
- Menu link with Copy / Share / Open.
- **Poster (PDF)**: one A4 page with your QR — for the entrance or counter.
- **QR image (PNG)**: for your own designs or social media.
- **Table tents (PDF)**: choose tables "from 1 to 20" → a fold-able card for each table. Each QR already contains its table number, so orders arrive with the table filled in. Print on A4 at 100%, cut, fold on the dotted line. Scan one before laminating.

**Orders tab**: every order sent from your menu (order code, table, items, total, note, time) with today's count and value. Orders themselves arrive on your WhatsApp.

**Profile tab**: edit details and WhatsApp number, logo and cover photo, change password, sign out, delete restaurant.
> Changing the menu link breaks QR codes you already printed — print new ones.

---

## 11. What guests see

- They scan the QR with the phone camera / Google Lens / any scanner → the menu opens in the browser instantly. **Nothing to install.**
- EN | हिंदी switch at the top; search; "Veg only"; sections bar.
- Tap a dish for a big photo and details; **Story** plays the dish film.
- **Add** → the order bar appears → **View order** → table number (already filled from the table tent) → note → **Send order on WhatsApp**.
- Only that restaurant's menu and that restaurant's WhatsApp number are ever used.
- Menus already opened also work offline (saved on the phone).

---

## 12. The dish story (free, no AI bill)

Each story is a 15–25 second animation drawn live on the guest's phone from the dish's **own photo** and details: title, ingredients falling into the right vessel (kadhai, handi, tandoor, grill, glass, bowl, cup), flames/steam/sizzle, then the final plate with your photo, name and price. Captions are written automatically in English and Hindi and narrated with the phone's built-in voice.

- Costs nothing: no video files, no paid API, nothing uploaded.
- Controls: play/pause, watch again, seek bar, voice on/off, captions on/off.
- Phones set to "reduce motion" see calm still frames with captions.
- If the phone has no Hindi voice, captions are shown (Settings → Text-to-speech → install Hindi to hear it).

---

## 13. Rebuilding (only if you change code or the website address)

On a computer with Node.js 20+, Android Studio (or JDK 21 + Android SDK 35):

```
unzip MenuBoli-v2.0.0-source.zip && cd menuboli-v2
npm install
echo "console-yoursecret" > .admin-path        # your secret console address
npm run build                                  # website → dist/  (zip it and upload)
npm run build:app && npx cap sync android      # app files
cd android && ./gradlew assembleRelease -PmenuboliHost=menuboli.netlify.app
cd .. && MENUBOLI_KEYSTORE=/path/menuboli-release.jks \
  MENUBOLI_KEYSTORE_PASSWORD_FILE=/path/keystore-password.txt sh scripts/sign.sh
```

- `-PmenuboliHost` = your website's domain (for App Links). The website already contains `/.well-known/assetlinks.json` with the MenuBoli signing fingerprint.
- **Always sign with the same keystore** (`menuboli-release.jks`, alias `menuboli`). Lose it and phones cannot update the app. Keep two backups, never upload it publicly.
- Increase `versionCode` / `versionName` in `android/app/build.gradle` for every new APK.
- Tests: `npm run test:sql` (database security) and `npm run test:e2e` (full browser flow) — need PostgreSQL 17 + PostgREST binaries, see `tests/stack/server.mjs`.

---

## 14. Security in one page

- Every table has **row-level security**. A restaurant can read and change only its own restaurant, sections, dishes, photos and orders.
- Guests (not logged in) can only call two functions: *read a menu* and *log an order*. Order prices are taken from the database, not from the phone.
- Photos: anyone can view menu photos; only the owner can upload or delete files in their own folder.
- Status (active / paused) can only be changed by a platform admin.
- Console functions (`ops_*`) check `platform_admins` on the server every time.
- Limits per restaurant: 500 dishes, 60 sections, 30 logged orders per minute (anti-spam).

---

## 15. Troubleshooting

| Problem | Fix |
|---|---|
| Website shows "Almost ready" | `config.js` is empty or has a typo. Check the URL and key, upload again. |
| Guests see "Menu not available yet" | Same as above — config.js on the website is empty. |
| "Signup is not allowed" | Supabase → Authentication → Sign In / Providers → enable **Email** and **Allow new users to sign up**. Temporary e-mail domains may be blocked. |
| No confirmation e-mail | Check spam. Supabase's free e-mail sender allows only a few e-mails per hour — for many restaurants add your own SMTP (Authentication → E-mails → SMTP). For testing you can switch off "Confirm email". |
| E-mail link opens the wrong site | Fix Site URL / Redirect URLs (step 5). |
| App says "Couldn't read settings" | Website address wrong, or config.js not filled. Try "Enter Supabase details instead". |
| QR tab says website address missing | Fill `publicSiteUrl` in config.js (or reconnect the app with the website address). |
| WhatsApp doesn't open | WhatsApp must be installed, or the browser will open web WhatsApp. Check the number in Profile. |
| Menu link opens in browser, not the app | Normal for guests. For owners, App Links work only on the domain the APK was built for. |
| Supabase project paused | supabase.com → project → Restore. |
| Photo upload fails | Use JPG/PNG/WebP under 25 MB; the app resizes it. |

---

## 16. Honest limits of v2.0.0

- No online payment, no kitchen printer, no push notifications — orders come through WhatsApp.
- Tested automatically in headless Chromium at 360 / 390 / 768 px in English and Hindi against a local copy of the backend; **not yet tested on a real Supabase project, real Android phone, iPhone Safari, or with real WhatsApp/voices**. Please do one full test (section 17) before giving it to restaurants.
- Free Supabase limits: 500 MB database, 1 GB photo storage, project pauses after 7 idle days.

## 17. Final 10-minute check before launch

1. Create a test restaurant with your own WhatsApp number.
2. Add 2 dishes, one with a photo.
3. Download table tents for tables 1–2, print one.
4. Scan it with another phone → menu opens with "Table 1".
5. Order → WhatsApp opens with the order to your number → send.
6. See it in the Orders tab.
7. Open the console → you can see the restaurant → Pause → guest sees "paused" → Resume.
8. Delete the test restaurant from Profile (or keep it as your own).
