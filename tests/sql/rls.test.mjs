// Tests the real migration + RLS policies on a real PostgreSQL 17.
// Each check switches to the API role (anon / authenticated) and sets request.jwt.claims,
// exactly like Supabase's PostgREST and Storage servers do, so auth.uid() is simulated faithfully.
import { startStack, stopStack, db } from "../stack/server.mjs";

let pass = 0, fail = 0;
const results = [];
function ok(name, cond, extra = "") {
  if (cond) { pass++; results.push(`  ✓ ${name}`); } else { fail++; results.push(`  ✗ ${name} ${extra}`); }
}
async function as(user, sql, args = []) {
  const c = await db().connect();
  try {
    await c.query("begin");
    const claims = user ? { sub: user, role: "authenticated", aud: "authenticated" } : { role: "anon" };
    await c.query("select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)", [claims.role, JSON.stringify(claims)]);
    const r = await c.query(sql, args);
    await c.query("commit");
    return { rows: r.rows, count: r.rowCount };
  } catch (e) { await c.query("rollback").catch(() => {}); return { error: e }; } finally { c.release(); }
}
const denied = (r) => !!r.error;
const code = (r) => r.error?.code;

await startStack();
try {
  const P = db();
  const mk = async (email) => (await P.query("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [email])).rows[0].id;
  const A = await mk("a@test.in"), B = await mk("b@test.in"), ADMIN = await mk("ops@test.in"), D = await mk("d@test.in");
  await P.query("insert into public.platform_admins (user_id) values ($1)", [ADMIN]);

  // ---- restaurants: create own
  let r = await as(A, "insert into restaurants (slug, name, whatsapp) values ('Annapurna-Dhaba','Annapurna Dhaba','919812345678') returning id, slug, owner_id, status");
  ok("A creates own restaurant", !r.error && r.rows[0].owner_id === A, r.error?.message);
  const RA = r.rows[0].id;
  ok("slug is normalised to lowercase", r.rows[0].slug === "annapurna-dhaba");
  r = await as(A, "insert into restaurants (slug, name, whatsapp) values ('second-one','Second','919812345678')");
  ok("one restaurant per owner", denied(r) && code(r) === "23505");
  r = await as(B, "insert into restaurants (slug, name, whatsapp) values ('annapurna-dhaba','Copy','919800000000')");
  ok("slug must be unique (case-insensitive)", denied(r) && code(r) === "23505");
  r = await as(B, "insert into restaurants (slug, name, whatsapp) values ('admin','X Cafe','919800000000')");
  ok("reserved slug rejected", denied(r) && code(r) === "23514");
  r = await as(B, "insert into restaurants (slug, name, whatsapp) values ('b-cafe','B Cafe','12345')");
  ok("bad WhatsApp number rejected", denied(r) && code(r) === "23514");
  r = await as(B, "insert into restaurants (slug, name, whatsapp, owner_id) values ('b-cafe','B Cafe','919800000000', $1)", [A]);
  ok("cannot create a restaurant for someone else", denied(r));
  r = await as(B, "insert into restaurants (slug, name, whatsapp, status) values ('b-cafe','B Cafe','919800000000','disabled')");
  ok("owner cannot set status on insert", denied(r) && code(r) === "42501");
  r = await as(B, "insert into restaurants (slug, name, whatsapp) values ('b-cafe','B Cafe','447700900123') returning id");
  ok("B creates own restaurant (UK number)", !r.error, r.error?.message);
  const RB = r.rows[0].id;

  // ---- menu data
  r = await as(A, "insert into categories (restaurant_id, name_en, name_hi, position) values ($1,'Starters','स्टार्टर्स',0) returning id", [RA]);
  const CA = r.rows[0].id;
  r = await as(A, `insert into dishes (restaurant_id, category_id, name_en, price, is_veg, spice, photo_path) values ($1,$2,'Paneer Tikka',280,true,2,$3) returning id`, [RA, CA, `${RA}/d1.webp`]);
  ok("A adds a dish", !r.error, r.error?.message);
  const DA = r.rows[0].id;
  r = await as(A, `insert into dishes (restaurant_id, category_id, name_en, price) values ($1,$2,'Off Menu',99) returning id`, [RA, CA]);
  const DA2 = r.rows[0].id;
  await as(A, "update dishes set available=false where id=$1", [DA2]);
  r = await as(A, `insert into dishes (restaurant_id, category_id, name_en, price, photo_path) values ($1,$2,'Bad path',10,$3)`, [RA, CA, `${RB}/x.webp`]);
  ok("dish photo path must be inside own folder", denied(r) && code(r) === "23514");
  r = await as(B, "insert into categories (restaurant_id, name_en) values ($1,'Mains') returning id", [RB]);
  const CB = r.rows[0].id;
  r = await as(B, `insert into dishes (restaurant_id, category_id, name_en, price) values ($1,$2,'Flat White',180) returning id`, [RB, CB]);
  const DB = r.rows[0].id;

  // ---- isolation between restaurants
  r = await as(B, "select id from restaurants");
  ok("B sees only its own restaurant", r.rows.length === 1 && r.rows[0].id === RB);
  r = await as(B, "select id from dishes where restaurant_id=$1", [RA]);
  ok("B cannot read A's dishes", r.rows.length === 0);
  r = await as(B, "select id from categories where restaurant_id=$1", [RA]);
  ok("B cannot read A's categories", r.rows.length === 0);
  r = await as(B, "update dishes set price=1 where id=$1", [DA]);
  ok("B cannot edit A's dish", !r.error && r.count === 0);
  r = await as(B, "delete from dishes where id=$1", [DA]);
  ok("B cannot delete A's dish", !r.error && r.count === 0);
  r = await as(B, "update restaurants set whatsapp='919999999999' where id=$1", [RA]);
  ok("B cannot change A's WhatsApp number", !r.error && r.count === 0);
  r = await as(B, "insert into dishes (restaurant_id, category_id, name_en, price) values ($1,$2,'Injected',1)", [RA, CA]);
  ok("B cannot insert a dish into A's menu", denied(r) && code(r) === "42501");
  r = await as(B, "insert into dishes (restaurant_id, category_id, name_en, price) values ($1,$2,'Cross',1)", [RB, CA]);
  ok("B cannot put a dish in A's category", denied(r));
  r = await as(B, "update dishes set restaurant_id=$1 where id=$2", [RA, DB]);
  ok("B cannot move its dish into A's restaurant", denied(r));
  r = await as(D, "select count(*)::int n from dishes");
  ok("user without restaurant sees no dishes", r.rows[0].n === 0);

  // ---- status guard
  r = await as(A, "update restaurants set status='disabled' where id=$1", [RA]);
  ok("owner cannot change own status", denied(r) && code(r) === "42501");
  r = await as(A, "update restaurants set owner_id=$2 where id=$1", [RA, B]);
  ok("owner cannot hand restaurant to someone else", denied(r));
  r = await as(A, "update restaurants set name='Annapurna Dhaba & Grill' where id=$1 returning updated_at > created_at as bumped", [RA]);
  ok("owner can edit profile; updated_at trigger fires", !r.error && r.rows[0].bumped === true, r.error?.message);

  // ---- guests (anon)
  r = await as(null, "select * from restaurants");
  ok("guest cannot read restaurants table", denied(r) && code(r) === "42501");
  r = await as(null, "select * from dishes");
  ok("guest cannot read dishes table", denied(r));
  r = await as(null, "select * from orders");
  ok("guest cannot read orders", denied(r));
  r = await as(null, "insert into orders (restaurant_id, code, items, item_count, total) values ($1,'X','[]',0,0)", [RA]);
  ok("guest cannot insert orders directly", denied(r));
  r = await as(null, "select get_public_menu('ANNAPURNA-DHABA') m");
  const m = r.rows?.[0]?.m;
  ok("guest gets public menu by slug", m?.status === "active" && m.restaurant.whatsapp === "919812345678" && m.dishes.length === 2 && m.categories.length === 1, r.error?.message);
  ok("public menu exposes no owner id or email", m && !JSON.stringify(m).includes(A) && !JSON.stringify(m).includes("a@test.in"));
  r = await as(null, "select get_public_menu('nope') m");
  ok("unknown slug → not_found", r.rows[0].m.status === "not_found");
  r = await as(null, `select log_order('annapurna-dhaba','5',$1,'less oil','en') o`, [JSON.stringify([{ id: DA, qty: 2, price: 1 }])]);
  ok("guest logs an order; total uses database price", !r.error && Number(r.rows[0].o.total) === 560, r.error?.message);
  r = await as(null, `select log_order('annapurna-dhaba','5',$1,'','en') o`, [JSON.stringify([{ id: DB, qty: 1 }])]);
  ok("order with another restaurant's dish rejected", denied(r));
  r = await as(null, `select log_order('annapurna-dhaba','5',$1,'','en') o`, [JSON.stringify([{ id: DA2, qty: 1 }])]);
  ok("order with unavailable dish rejected", denied(r));
  r = await as(null, `select log_order('annapurna-dhaba','5',$1,'','en') o`, [JSON.stringify([{ id: DA, qty: 500 }])]);
  ok("order with silly quantity rejected", denied(r));
  r = await as(null, `select log_order('annapurna-dhaba','5','[]','','en') o`);
  ok("empty order rejected", denied(r));
  r = await as(A, "select table_no, total, items->0->>'name' n from orders");
  ok("A sees its own order log", r.rows.length === 1 && r.rows[0].table_no === "5" && r.rows[0].n === "Paneer Tikka");
  r = await as(B, "select count(*)::int n from orders");
  ok("B cannot see A's orders", r.rows[0].n === 0);
  r = await as(B, "delete from orders");
  ok("B cannot delete A's orders", !r.error && r.count === 0);

  // ---- operator functions
  for (const fn of ["ops_restaurants()", "ops_stats()", `ops_set_status('${RA}','disabled')`, `ops_menu('${RA}')`, "is_platform_admin()", "slug_available('x')"]) {
    r = await as(null, `select ${fn}`);
    ok(`guest cannot call ${fn.split("(")[0]}`, denied(r) && code(r) === "42501");
  }
  for (const fn of ["ops_restaurants()", "ops_stats()", `ops_set_status('${RA}','disabled')`, `ops_menu('${RA}')`]) {
    r = await as(A, `select * from ${fn}`);
    ok(`restaurant owner cannot call ${fn.split("(")[0]}`, denied(r) && code(r) === "42501");
  }
  r = await as(A, "select is_platform_admin() a");
  ok("restaurant owner is not an operator", r.rows[0].a === false);
  r = await as(A, "select * from platform_admins");
  ok("restaurant owner cannot read the operators table", denied(r));
  r = await as(A, "insert into platform_admins (user_id) values ($1)", [A]);
  ok("restaurant owner cannot make itself operator", denied(r));
  r = await as(ADMIN, "select * from ops_restaurants()");
  ok("operator lists all restaurants with owner emails", r.rows?.length === 2 && r.rows.some((x) => x.owner_email === "a@test.in" && Number(x.dish_count) === 2 && Number(x.order_count) === 1), r.error?.message);
  r = await as(ADMIN, "select ops_stats() s");
  ok("operator gets stats", r.rows[0].s.restaurants === 2 && r.rows[0].s.dishes === 3 && r.rows[0].s.orders === 1);
  r = await as(ADMIN, "select count(*)::int n from dishes");
  ok("operator can read every menu", r.rows[0].n === 3);
  r = await as(ADMIN, "update dishes set price=1 where id=$1", [DA]);
  ok("operator cannot silently edit a restaurant's dishes", !r.error && r.count === 0);
  r = await as(ADMIN, `select ops_set_status('${RA}','disabled')`);
  ok("operator disables a restaurant", !r.error, r.error?.message);
  r = await as(null, "select get_public_menu('annapurna-dhaba') m");
  ok("disabled restaurant → public menu says disabled, no dishes", r.rows[0].m.status === "disabled" && !r.rows[0].m.dishes);
  r = await as(null, `select log_order('annapurna-dhaba','5',$1,'','en') o`, [JSON.stringify([{ id: DA, qty: 1 }])]);
  ok("no orders on a disabled restaurant", denied(r));
  r = await as(ADMIN, `select ops_menu('${RA}') m`);
  ok("operator can still preview a disabled menu", r.rows[0].m.status === "disabled" && r.rows[0].m.dishes.length === 2);
  r = await as(A, "update restaurants set status='active' where id=$1", [RA]);
  ok("owner cannot re-enable itself", denied(r));
  r = await as(ADMIN, `select ops_set_status('${RA}','active')`);
  ok("operator re-enables", !r.error);

  // ---- storage policies
  const up = (u, name) => as(u, "insert into storage.objects (bucket_id, name, owner) values ('menu-images', $1, $2) returning id", [name, u]);
  r = await up(A, `${RA}/dish-1.webp`);
  ok("A uploads into its own folder", !r.error, r.error?.message);
  r = await up(A, `${RB}/evil.webp`);
  ok("A cannot upload into B's folder", denied(r) && code(r) === "42501");
  r = await up(A, `evil.webp`);
  ok("A cannot upload to the bucket root", denied(r));
  r = await up(D, `${RA}/x.webp`);
  ok("user without restaurant cannot upload", denied(r));
  r = await as(null, "insert into storage.objects (bucket_id, name) values ('menu-images', $1)", [`${RA}/anon.webp`]);
  ok("guest cannot upload", denied(r));
  r = await as(B, "delete from storage.objects where name like $1", [`${RA}/%`]);
  ok("B cannot delete A's photos", !r.error && r.count === 0);
  r = await as(B, "update storage.objects set name=$2 where name=$1", [`${RA}/dish-1.webp`, `${RB}/stolen.webp`]);
  ok("B cannot move A's photos", !r.error && r.count === 0);
  r = await as(B, "select count(*)::int n from storage.objects");
  ok("B cannot list A's files", r.rows[0].n === 0);
  r = await as(A, "delete from storage.objects where name=$1", [`${RA}/dish-1.webp`]);
  ok("A deletes its own photo", !r.error && r.count === 1);
  const bk = (await P.query("select public, file_size_limit, allowed_mime_types from storage.buckets where id='menu-images'")).rows[0];
  ok("bucket is public-read with 5 MB / image-only limits", bk.public && Number(bk.file_size_limit) === 5242880 && bk.allowed_mime_types.includes("image/webp"));

  // ---- slug availability + cascade delete
  r = await as(B, "select slug_available('annapurna-dhaba') a, slug_available('b-cafe') own, slug_available('free-name') f");
  ok("slug_available: taken / own / free", r.rows[0].a === false && r.rows[0].own === true && r.rows[0].f === true);
  r = await as(B, "delete from restaurants where id=$1", [RB]);
  ok("owner deletes own restaurant", !r.error && r.count === 1);
  const left = (await P.query("select (select count(*) from dishes where restaurant_id=$1)::int d, (select count(*) from categories where restaurant_id=$1)::int c", [RB])).rows[0];
  ok("delete cascades to categories and dishes", left.d === 0 && left.c === 0);
  r = await as(A, "delete from restaurants where id=$1", [RB]);
  ok("(already gone) A cannot delete others", !r.error && r.count === 0);
} finally {
  await stopStack();
}
console.log(results.join("\n"));
console.log(`\nSQL/RLS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
