---
title: "MenuBoli v2.0.0 — Complete Guide"
subtitle: "Kya hai, kaise kaam karta hai, kaise use karein, GitHub pe kaise daalein"
date: "11 December 2026"
---

# 1. MenuBoli kya hai

MenuBoli ek **multi-restaurant QR menu platform** hai (English + हिंदी).

- **Restaurant owner** signup karta hai, apni dishes aur photos daalta hai, apna QR print karta hai.
- **Customer (guest)** table pe QR scan karta hai, phone ke browser mein menu khulta hai (koi app nahi), dish choose karta hai, table number daalta hai, aur order seedha restaurant ke **WhatsApp** pe chala jata hai.
- **Tum (super-admin)** ek hidden console se saare restaurants dekh sakte ho. Restaurants ko pata nahi chalta ki admin exist karta hai.

| Hissa | Kahan chalta hai | Kaun use karta hai |
|---|---|---|
| Website (guest menu + dashboard + console) | https://menuboli.netlify.app (Netlify) | Sab |
| Database, login, photos | Supabase project `menuboli` (ref qbycrxnnbxgogvjprvas) | Backend |
| Android app (APK) | Owner ka phone | Sirf restaurant owners |

# 2. Live setup ka status (11 Dec 2026)

| Cheez | Status |
|---|---|
| Supabase project | Live, migration applied, RLS on, `menu-images` bucket public |
| Netlify site | Live at https://menuboli.netlify.app |
| Config (`config.js`) | Legacy anon JWT key + `publicSiteUrl` set |
| Super-admin | Tumhara account (tanveer25ansari082005@gmail.com) `platform_admins` mein add ho gaya |
| Keep-alive | Roz 10:00 AM IST Supabase ping, taaki free project pause na ho |
| Real phone test | Abhi baaki (section 10 dekho) |

# 3. Kaise kaam karta hai (architecture)

```
Guest phone (browser)            Owner (APK ya browser)          Tum (console)
        |                                 |                            |
        |  /r/<slug>                      |  /dashboard                |  /console-xxxx
        v                                 v                            v
   +--------------------- Netlify: static website (Vite build) ---------------+
   |  src/views/guest.js   src/views/dashboard.js   src/views/admin.js        |
   +------------------------------------+-------------------------------------+
                                        | HTTPS (anon key + user login token)
                                        v
   +--------------------------- Supabase -------------------------------------+
   |  Auth (email + password)   Postgres + RLS   Storage (menu-images)         |
   |  RPC: get_public_menu, slug_available, log_order, ops_* (admin only)      |
   +--------------------------------------------------------------------------+
                                        |
          Order button  ---->  wa.me link  ---->  Restaurant ka WhatsApp
```

**Flow, step by step:**

1. Owner `/dashboard` pe account banata hai (Supabase Auth). Email confirm hota hai.
2. Setup screen pe restaurant ka naam, slug (jaise `spice-story`), WhatsApp number bharta hai. Ek row `restaurants` table mein banti hai, `owner_id` = owner ka user id.
3. Owner categories aur dishes add karta hai. Photos browser mein hi chhoti (compress) hoti hain aur `menu-images` bucket mein `restaurant-id/...` folder mein upload hoti hain.
4. Dashboard QR banata hai jo `https://menuboli.netlify.app/r/<slug>?t=<table>` pe point karta hai. PDF poster / table tents bhi print ho sakte hain.
5. Guest QR scan karta hai, website `get_public_menu(slug)` RPC call karti hai, jo sirf us restaurant ka active menu deti hai (koi login nahi chahiye).
6. Guest cart banata hai, table number + note daalta hai, "Order on WhatsApp" dabata hai. Website `log_order` RPC se order count save karti hai aur `wa.me/<restaurant number>` pe pre-filled message kholti hai.
7. Tumhara console `ops_restaurants`, `ops_stats`, `ops_set_status`, `ops_menu` RPCs use karta hai. Yeh functions pehle `is_platform_admin()` check karte hain; tum na ho to error / "Page not found".

# 4. Code map — kis file mein kya hai

| File / folder | Kaam |
|---|---|
| `index.html` | Single page app ka shell |
| `src/main.js` | Router: `/`, `/r/<slug>`, `/dashboard`, hidden console path, `/privacy` |
| `src/config.js` | `public/config.js` se Supabase URL, anon key, site URL padhta hai; `isConfigured()` |
| `src/api.js` | Owner ke saare database calls (restaurants, categories, dishes, orders, uploads) |
| `src/opsApi.js` | Super-admin console ke calls (`ops_*` RPCs) |
| `src/lib/publicApi.js` | Guest ke calls (`get_public_menu`, `log_order`) |
| `src/lib/order.js` | Cart aur WhatsApp message banana |
| `src/lib/image.js` | Photo resize/compress before upload |
| `src/lib/qrprint.js`, `src/lib/pdf.js` | QR, poster aur table tents ka PDF |
| `src/lib/files.js`, `src/lib/util.js` | Chhote helpers |
| `src/views/landing.js` | Home page (`/`) |
| `src/views/guest.js` | Customer menu (`/r/<slug>`) |
| `src/views/setup.js` | Pehli baar restaurant setup |
| `src/views/dashboard.js` | Owner dashboard: menu editor, QR, settings, orders |
| `src/views/admin.js` | Hidden super-admin console |
| `src/views/privacy.js` | Privacy page |
| `src/story/*` | Dish "story": free animated cooking scene + captions + voice (TTS), koi AI bill nahi |
| `src/i18n/*` | Saari English + हिंदी strings |
| `src/ui.js`, `src/styles/base.css` | Common UI parts aur design |
| `src/native.js` | Android app ke liye: Connect screen, back button, share |
| `public/config.js` | **Live keys yahin** (URL, anon key, site URL). Badalne ke liye rebuild nahi chahiye |
| `public/sw.js` | Service worker (offline cache) |
| `public/.well-known/assetlinks.json` | Android App Link verification |
| `supabase/migrations/20261208000000_menuboli_v2.sql` | Poora database, RLS, functions, storage rules |
| `android/` | Capacitor Android project (package `in.menuboli.app`) |
| `scripts/sign.sh` | APK sign karna (v1+v2+v3) |
| `scripts/postbuild.mjs` | Build ke baad console path ka hash daalna |
| `tests/` | SQL/RLS tests aur Playwright end-to-end tests |
| `docs/manual.md` | Purana setup manual |

# 5. Database (Supabase)

| Table | Kya rakhta hai | Kaun dekh sakta hai |
|---|---|---|
| `platform_admins` | Super-admin user ids | Koi nahi (sirf functions) |
| `restaurants` | Naam, slug, WhatsApp, status, owner_id | Sirf us restaurant ka owner (aur admin functions) |
| `categories` | Menu sections | Owner |
| `dishes` | Naam (EN/HI), price, photo, veg, availability, story | Owner |
| `orders` | Order log (count/summary) | Owner |

- **RLS (Row Level Security)** har table pe on hai: ek restaurant doosre ka data kabhi nahi dekh sakta.
- Guest ko tables ka direct access nahi; sirf `get_public_menu` aur `log_order` functions.
- `menu_limits` aur `restaurants_guard` galat ya bahut zyada data rokte hain.
- Naya super-admin banana ho to Supabase SQL Editor mein:

```sql
insert into public.platform_admins (user_id, note)
select id, 'owner' from auth.users where email = 'naya-email@gmail.com';
```

# 6. Kaise use karein

## 6.1 Tum (super-admin)
1. https://menuboli.netlify.app/dashboard pe apne Gmail + MenuBoli password se login.
2. Console kholo: `https://menuboli.netlify.app/console-7fe960b7c2` (kisi ko mat dena).
3. Wahan saare restaurants, unke stats, menu, aur restaurant ko pause/activate karne ka option hai.

## 6.2 Restaurant owner
1. APK install karo (ya browser mein `/dashboard`).
2. App pehli baar khulne pe Connect screen pe `https://menuboli.netlify.app` daalo (sirf ek baar).
3. **Create account** → email confirm → login.
4. Restaurant naam, slug, WhatsApp number bharo.
5. Categories aur dishes add karo (photo, price, veg/non-veg, available on/off).
6. **QR** tab se QR / poster / table tents download karke print karo.
7. Orders WhatsApp pe aayenge, table number ke saath.

## 6.3 Customer
1. Table ka QR scan karo → menu browser mein khulta hai.
2. EN | हिंदी chuno, dish ki story dekho (optional).
3. Cart → table number → **Order on WhatsApp** → WhatsApp mein Send.

# 7. GitHub pe kaise daalein

> **Kabhi GitHub pe mat daalna:** `keys/` folder, `*.jks` keystore, `keystore-password.txt`, `.admin-path`, Supabase **service_role / secret key**, DB password, management token. Zip mein yeh pehle se nahi hain aur `.gitignore` inhe rokta hai.

`public/config.js` mein sirf **anon (public) key** hai — yeh browser mein public hoti hi hai, isse GitHub pe daalna theek hai, kyunki security RLS se aati hai.

## 7.1 Website se (sabse aasaan)
1. https://github.com pe login → **New repository** → naam `menuboli` → Private chuno → Create.
2. Zip ko computer pe extract karo.
3. Repo page pe **uploading an existing file** → saari files/folders drag karo (node_modules nahi hai, theek hai) → **Commit changes**.

## 7.2 Git command se
```bash
cd menuboli
git init
git add .
git commit -m "MenuBoli v2.0.0"
git branch -M main
git remote add origin https://github.com/<tumhara-username>/menuboli.git
git push -u origin main
```

## 7.3 GitHub se Netlify auto-deploy (optional)
1. Netlify → site `menuboli` → **Site configuration → Build & deploy → Link repository** → GitHub repo chuno.
2. Build command: `npm run build` · Publish directory: `dist`.
3. **Environment variable** add karo: `MENUBOLI_ADMIN_PATH` = `console-7fe960b7c2` (console ka raasta; `.admin-path` file GitHub pe nahi jaati, isliye yahan dena zaroori hai).
3. Ab har `git push` pe site apne aap update hogi. (Free plan pe har deploy credits leta hai, isliye zarurat pe hi push karo.)

# 8. Code badalna aur dobara build karna

```bash
npm install
npm run dev            # local pe chalao: http://localhost:5173
npm run build          # website -> dist/
npm run build:app && npx cap sync android
cd android && ./gradlew assembleRelease -PmenuboliHost=menuboli.netlify.app
cd .. && sh scripts/sign.sh   # same keystore se sign (zaroori)
```

- APK update hamesha **same keystore** (`menuboli-release.jks`, alias `menuboli`) se sign karo, warna phone pe update install nahi hoga. Keystore alag private zip mein hai — iska backup rakho.
- Har naye APK mein `android/app/build.gradle` mein `versionCode` +1 karo.
- Sirf keys ya site URL badalna ho to `dist/config.js` edit karke dobara deploy karo; rebuild nahi chahiye.
- Android build ke liye JDK 21 + Android SDK 35 chahiye (Android Studio install karna sabse aasaan).

# 9. Tests

```bash
npm run test:sql     # RLS tests (local PostgreSQL)
npm run test:e2e     # Playwright end-to-end
```

Pichhli run: RLS 76/76 pass, e2e pass (headless Chromium, local stack). Real phone pe abhi test nahi hua.

# 10. Launch se pehle phone pe check

1. WhatsApp order sahi number pe, table number ke saath jata hai?
2. Hindi voice (TTS) bolti hai? (Phone mein Hindi voice na ho to sirf captions dikhenge.)
3. Android back button sahi kaam karta hai?
4. Play Protect warning aaye to "Install anyway" (apna APK hai).
5. iPhone Safari pe guest menu theek dikhta hai?

# 11. Free plans ki limits

- **Supabase Free:** 7 din activity na ho to project pause hota hai — roz ka keep-alive yeh rokta hai. 500 MB database, 1 GB storage.
- **Netlify Free:** mahine ke 300 credits; har production deploy ~15 credits. Credits khatam to site ruk sakti hai.
- **Google:** January 2027 se Android pe APK install ke liye developer verification zaroori hoga.

# 12. Problem aaye to

| Problem | Hal |
|---|---|
| "Not configured" / connect fail | `config.js` mein anon key `eyJ...` wali (3 hisson wali JWT) honi chahiye |
| Login ke baad email link galat site pe | Supabase → Auth → URL Configuration: Site URL `https://menuboli.netlify.app` |
| Console "Page not found" | Usi account se login karo jo `platform_admins` mein hai |
| Photos upload nahi | Bucket `menu-images` public hai aur owner logged in hai? |
| Site band | Netlify credits ya Supabase paused check karo |
