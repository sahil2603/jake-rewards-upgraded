/* GET /api/leaderboard?period=current|previous
   Cloudflare Pages Function. Reads Jake's leaderboard from Stake's affiliate API and returns it as
   CSV with the columns the site already uses. The token lives only in the Cloudflare secret
   STAKE_API_TOKEN. Usernames are masked here, so full names never reach a visitor's browser.
   Docs: https://docs.stake.com/#tag/Affiliate/operation/LeaderboardCsv (data refreshes once a day) */

const API = 'https://api.stake.com/affiliate/leaderboard';
const PERIODS = { current: 'currentMonth', previous: 'previousMonth' };
const FRESH = 15 * 60;        // seconds a good answer is reused
const STALE = 3 * 24 * 3600;  // seconds the last good answer is kept as a backup
const RETRY = 60;             // seconds to wait after a failure before asking Stake again
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const period = url.searchParams.get('period') || 'current';
  if (!Object.hasOwn(PERIODS, period)) return fail(400, 'bad_period');
  if (!env.STAKE_API_TOKEN) return fail(503, 'not_configured');

  const cache = caches.default;
  let reason = 'recent_failure';
  const key = (kind) => new Request(`${url.origin}/api/leaderboard/__${kind}/${period}`);

  const hit = await cache.match(key('fresh'));
  if (hit) return toVisitor(await hit.text());

  if (!(await cache.match(key('failed')))) {
    try {
      const csv = convert(await askStake(period, env), period, Date.now());
      waitUntil(Promise.all([
        cache.put(key('fresh'), stored(csv, FRESH)),
        cache.put(key('stale'), stored(csv, STALE)),
      ]));
      return toVisitor(csv);
    } catch (e) {
      reason = e.message; // a short status only, never the token
      console.error('leaderboard:', reason);
      waitUntil(cache.put(key('failed'), stored('1', RETRY)));
    }
  }
  const old = await cache.match(key('stale'));
  return old ? toVisitor(await old.text()) : fail(503, 'unavailable', reason);
}

async function askStake(period, env) {
  let status = 0, kind = '';
  for (const limit of [1000, 110]) { // the docs give no maximum, so fall back if 1000 is refused
    const q = new URLSearchParams({ timePeriod: PERIODS[period], isStakeExclusive: 'false', limit: String(limit) });
    if (env.STAKE_CAMPAIGN_IDS) q.set('campaignIds', env.STAKE_CAMPAIGN_IDS); // optional filter
    const res = await fetch(`${API}?${q}`, {
      headers: { 'x-access-token': env.STAKE_API_TOKEN, Accept: 'text/csv',
        'User-Agent': 'JakeRewards-Leaderboard/1.0 (+https://jakerewards.com)' }, // Workers send none by default
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) return res.text();
    status = res.status;
    const type = res.headers.get('content-type') || '';
    kind = res.headers.get('cf-mitigated') ? '_challenge' : type.includes('html') ? '_blocked_page' : '_api';
    if (kind === '_blocked_page') kind += '_' + ((await res.text()).match(/<title>([^<]{0,80})|error code: \d+/i) || ['', 'untitled']).slice(-1)[0];
    if (status !== 400) break;
  }
  throw new Error(`stake_${status}${kind}`);
}

export function convert(raw, period, now) {
  const table = parseCsv(raw);
  const head = (table.shift() || []).map((h) => h.trim().toLowerCase());
  const col = (name) => head.findIndex((h) => h === name || h.startsWith(name + ' '));
  const iUser = col('user_name'), iWager = col('total_weighted_amount'), iUpd = col('last_updated_at');
  if (iUser < 0 || iWager < 0) throw new Error('Unexpected columns from Stake');

  const rows = table
    .map((r) => ({ user: (r[iUser] || '').trim(), wagered: Number((r[iWager] || '').replace(/[$,]/g, '')) || 0 }))
    .filter((r) => r.user && r.wagered > 0)
    .sort((a, b) => b.wagered - a.wagered); // the race is on weighted wager

  /* Which month is this? Normally the current UTC month. Just after a rollover Stake may still be
     serving data last refreshed before the 1st: that is the board that just ended. */
  const n = new Date(now);
  let month = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1);
  const updated = Date.parse((iUpd >= 0 && table[0] && table[0][iUpd]) || '');
  if (updated < month) month = shift(month, -1);
  const start = period === 'previous' ? shift(month, -1) : month;

  const out = ['user_name,initial,wagered,rank,start_date_utc,end_date_utc'];
  rows.forEach((r, i) => {
    const name = r.user.replace(/[^\p{L}\p{N}_.\-]/gu, '');
    out.push([mask(name), name.charAt(0), r.wagered.toFixed(2), i + 1, day(start), day(shift(start, 1))].join(','));
  });
  return out.join('\n');
}

const shift = (ms, k) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1); };
const day = (ms) => { const d = new Date(ms); return `01-${MONTHS[d.getUTCMonth()]}-${String(d.getUTCFullYear()).slice(2)}`; };
/* same style the site has always shown: first 5 characters hidden */
const mask = (n) => (n.length <= 5 ? '*'.repeat(n.length || 5) : '*****' + n.slice(5));

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (const ch of text.replace(/^\uFEFF/, '').replace(/\r/g, '') + '\n') {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { row.push(cur); cur = ''; }
    else if (ch === '\n' && !q) { row.push(cur); if (row.some(Boolean)) rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  return rows;
}

const stored = (body, ttl) => new Response(body, { headers: { 'Cache-Control': `public, max-age=${ttl}` } });
const toVisitor = (csv) => new Response(csv, { headers: {
  'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex' } });
const fail = (status, error, reason) => new Response(JSON.stringify({ error, reason }), { status, headers: {
  'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
