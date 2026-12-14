import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import fs from 'node:fs';

const schemaPath = process.argv[2];
let schema = fs.readFileSync(schemaPath, 'utf8')
  // PGlite has no pgcrypto: stub gen_random_bytes (Supabase provides the real one)
  .replace(/create extension if not exists pgcrypto[^\n]*\n/, () => `create or replace function extensions.gen_random_bytes(n int) returns bytea language sql volatile as $$ select substring(decode(md5(random()::text)||md5(random()::text),'hex') from 1 for n) $$;\n`);

const prelude = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;`;
const grants = `
grant usage on schema public, extensions to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;`;

const db = new PGlite({ extensions: { citext } });
try { await db.exec(prelude); await db.exec(schema); await db.exec(grants); }
catch (e) { console.log('SCHEMA LOAD FAILED:', e.message, 'at position', e.position, '\n', schema.slice(Math.max(0, e.position - 200), +e.position + 80)); process.exit(1); }

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
async function as(role, uid, sql, params = []) {
  await db.exec(`reset role`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(`set role ${role}`);
  try { return await db.query(sql, params); } finally { await db.exec(`reset role`); }
}
let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '→', e.message); } }
const eq = (a, b, m='') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const rejects = async (p, re) => { try { await p; } catch (e) { if (re && !re.test(e.message)) throw new Error('wrong error: ' + e.message); return; } throw new Error('expected an error'); };
const exp = (role, uid, vis = 'private', extra = '') => as(role, uid,
  `insert into public.experiments (owner_id, sim_id, sim_version, title, script, visibility${extra ? ', share_slug' : ''}) values ($1, 'lorenz', '1.0.0', 't', '{}', $2${extra ? ", 'myslug'" : ''}) returning share_slug`, [uid, vis]);
const ev = (id, occurred, status, end, plan = 'pro') => as('service_role', null,
  `select public.apply_subscription_event('paddle', $1, 'subscription.updated', $2::timestamptz, '{}'::jsonb, $3::uuid, $4, 'cus_1', 'sub_1', 'pri_1', $5::public.subscription_status, now() - interval '1 day', $6::timestamptz, false, null) as r`,
  [id, occurred, A, plan, status, end]);

console.log('Phase 1: waitlist');
await check('anon cannot insert into waitlist', () => rejects(as('anon', null, `insert into public.waitlist (email, locale, consent_version) values ('x@y.co','en','v1')`), /row-level security/));
await check('service role inserts; bad email rejected; case-insensitive duplicate rejected', async () => {
  await as('service_role', null, `insert into public.waitlist (email, locale, consent_version) values ('Ana@Example.com','es','v1')`);
  await rejects(as('service_role', null, `insert into public.waitlist (email, locale, consent_version) values ('not-an-email','es','v1')`), /check constraint/);
  await rejects(as('service_role', null, `insert into public.waitlist (email, locale, consent_version) values ('ana@example.COM','es','v1')`), /duplicate key/);
});
await check('anon and users cannot read the waitlist', async () => {
  eq((await as('anon', null, `select * from public.waitlist`)).rows.length, 0);
  eq((await as('authenticated', A, `select * from public.waitlist`)).rows.length, 0);
});

console.log('Phase 2: profiles');
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"locale":"es"}'), ($2, '{"locale":"xx"}')`, [A, B]);
await check('profile auto-created; unknown locale falls back to en', async () => {
  const r = (await db.query(`select id, locale, decimal_separator from public.profiles order by id`)).rows;
  eq(r.map(x => [x.locale, x.decimal_separator]), [['es', ','], ['en', '.']]);
});
await check('a user sees only their own profile and cannot edit another', async () => {
  eq((await as('authenticated', A, `select id from public.profiles`)).rows.map(r => r.id), [A]);
  eq((await as('authenticated', A, `update public.profiles set display_name='hack' where id=$1`, [B])).affectedRows, 0);
});

console.log('Phase 2: experiments and quotas');
await check('free user saves 3 experiments, the 4th is refused', async () => {
  for (let i = 0; i < 3; i++) await exp('authenticated', A);
  await rejects(exp('authenticated', A), /row-level security/);
});
let slugB;
await check('free user can share unlisted; slug is server-generated (client value ignored)', async () => {
  slugB = (await exp('authenticated', B, 'unlisted', 'slug')).rows[0].share_slug;
  if (!slugB || slugB === 'myslug' || slugB.length !== 12) throw new Error('bad slug ' + slugB);
});
await check('free user cannot publish to the public gallery', () => rejects(exp('authenticated', B, 'public'), /row-level security/));
await check('unlisted is invisible to listing, readable by exact slug only', async () => {
  eq((await as('authenticated', A, `select id from public.experiments where owner_id=$1`, [B])).rows.length, 0);
  eq((await as('anon', null, `select id from public.experiments`)).rows.length, 0);
  eq((await as('anon', null, `select title from public.get_shared_experiment($1)`, [slugB])).rows.length, 1);
  eq((await as('anon', null, `select title from public.get_shared_experiment('nope')`)).rows.length, 0);
});
await check('owner cannot change slug or transfer ownership', async () => {
  await as('authenticated', B, `update public.experiments set share_slug='mine', owner_id=$1 where owner_id=$2`, [A, B]);
  const r = (await db.query(`select owner_id, share_slug from public.experiments where share_slug=$1`, [slugB])).rows;
  eq(r.length, 1); eq(r[0].owner_id, B);
});

console.log('Phase 3: billing and entitlements');
await check('users cannot call the webhook function', () => rejects(as('authenticated', A, `select public.apply_subscription_event('paddle','e0','x',now(),'{}',$1::uuid,'pro','c','s','p','active',now(),now()+interval '30 days',false,null)`, [A]), /permission denied/));
await check('event applied once; duplicate is a no-op', async () => {
  eq((await ev('evt_2', "now()", 'active', new Date(Date.now() + 30 * 864e5).toISOString())).rows[0].r, 'applied');
  eq((await ev('evt_2', "now()", 'active', new Date(Date.now() + 30 * 864e5).toISOString())).rows[0].r, 'duplicate');
});
await check('an older out-of-order event does not roll state back', async () => {
  await ev('evt_1', new Date(Date.now() - 3600e3).toISOString(), 'canceled', new Date(Date.now() - 864e5).toISOString());
  eq((await as('authenticated', A, `select status from public.subscriptions`)).rows.map(r => r.status), ['active']);
  eq((await as('authenticated', A, `select public.current_plan() as p`)).rows[0].p, 'pro');
});
await check('paid user: unlimited saves and public gallery', async () => {
  await exp('authenticated', A); await exp('authenticated', A, 'public');
  eq((await as('anon', null, `select id from public.experiments`)).rows.length, 1);
});
await check('another user cannot see the subscription', async () => {
  eq((await as('authenticated', B, `select id from public.subscriptions`)).rows.length, 0);
  eq((await as('authenticated', B, `select public.current_plan() as p`)).rows[0].p, 'free');
});
await check('past_due keeps access within the 7-day grace period', async () => {
  await ev('evt_3', new Date(Date.now() + 1000).toISOString(), 'past_due', new Date(Date.now() - 3 * 864e5).toISOString());
  eq((await as('authenticated', A, `select public.current_plan() as p`)).rows[0].p, 'pro');
});
await check('after cancellation the user is back on free and quotas apply again', async () => {
  await ev('evt_4', new Date(Date.now() + 2000).toISOString(), 'canceled', new Date(Date.now() - 864e5).toISOString());
  eq((await as('authenticated', A, `select public.current_plan() as p`)).rows[0].p, 'free');
  await rejects(exp('authenticated', A), /row-level security/);
});

console.log('Phase 2: quizzes and streaks');
await check('free plan sees 30 days of quiz history', async () => {
  const ins = `insert into public.quiz_attempts (user_id, quiz_id, quiz_version, locale, score, max_score, answers, started_at, completed_at) values ($1,'lorenz-1','1','es',3,5,'[]', now() - make_interval(days => $2::int), now() - make_interval(days => $2::int))`;
  await as('authenticated', A, ins, [A, 40]); await as('authenticated', A, ins, [A, 1]);
  eq((await as('authenticated', A, `select id from public.quiz_attempts`)).rows.length, 1);
});
await check('a user cannot insert attempts for someone else, or a score above max', async () => {
  await rejects(as('authenticated', A, `insert into public.quiz_attempts (user_id, quiz_id, quiz_version, locale, score, max_score, answers, started_at) values ($1,'q-1','1','en',1,1,'[]',now())`, [B]), /row-level security/);
  await rejects(as('authenticated', A, `insert into public.quiz_attempts (user_id, quiz_id, quiz_version, locale, score, max_score, answers, started_at) values ($1,'q-1','1','en',6,5,'[]',now())`, [A]), /check constraint/);
});
await check('streak counts consecutive days; back-filling is refused', async () => {
  await as('authenticated', A, `insert into public.activity_days (user_id, day) values ($1, current_date), ($1, current_date - 1)`, [A]);
  await rejects(as('authenticated', A, `insert into public.activity_days (user_id, day) values ($1, current_date - 10)`, [A]), /row-level security/);
  eq((await as('authenticated', A, `select public.current_streak() as s`)).rows[0].s, 2);
  eq((await as('authenticated', B, `select public.current_streak() as s`)).rows[0].s, 0);
});
await check('plans are public, prices table readable, billing events hidden', async () => {
  eq((await as('anon', null, `select id from public.plans order by sort`)).rows.map(r => r.id), ['free', 'pro']);
  eq((await as('authenticated', A, `select * from public.billing_events`)).rows.length, 0);
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
