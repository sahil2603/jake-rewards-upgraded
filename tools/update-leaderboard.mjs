/* Run by .github/workflows/leaderboard.yml. Fetches Jake's leaderboard from Stake's affiliate API and
   saves it to data/ for the site. The key comes only from the GitHub secret STAKE_API_TOKEN.
   This repo is public: usernames are masked before anything is saved, and logs show counts only.
   Docs: https://docs.stake.com/#tag/Affiliate/operation/LeaderboardCsv (data refreshes once a day) */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const API = 'https://api.stake.com/affiliate/leaderboard';
const PERIODS = { current: 'currentMonth', previous: 'previousMonth' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const token = (process.env.STAKE_API_TOKEN || '').trim();
if (!token) { console.error('Secret STAKE_API_TOKEN is missing'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = 1000, MAX_PAGES = 20;
async function askStake(period) {
  let all = '', waits = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const q = new URLSearchParams({ timePeriod: PERIODS[period], isStakeExclusive: 'false', limit: String(PAGE), offset: String(page * PAGE) });
    const res = await fetch(`${API}?${q}`, {
      headers: { 'x-access-token': token, Accept: 'text/csv', 'User-Agent': 'JakeRewards-Leaderboard/1.0 (+https://jakerewards.com)' },
      signal: AbortSignal.timeout(30000),
    });
    if (res.status === 429 && waits++ < 6) { await sleep(30000); page--; continue; } // rate limit: wait, ask again
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(res.headers.get('content-type') || '').includes('html') ? '(block page)' : '(API answer)'}`);
    const text = (await res.text()).trim(), cut = text.indexOf('\n');
    if (!page) all = text; else if (cut > 0) all += text.slice(cut);
    await sleep(1500);
    if (cut < 0 || text.split('\n').length - 1 < PAGE) break;
  }
  const table = parseCsv(all), head = table.shift() || [], i = head.indexOf('campaign_code'), w = head.findIndex((h) => h.startsWith('total_weighted_amount'));
  /* log how players split across campaigns; codes without "jake" in them are not named in the public log */
  const val = (r) => Number((r[w] || '').replace(/[$,]/g, '')) || 0, by = {}, others = [];
  table.sort((x, y) => val(y) - val(x)).forEach((r, n) => {
    let c = (r[i] || '').trim();
    if (!/jake/i.test(c)) { if (!others.includes(c)) others.push(c); c = 'other' + (others.indexOf(c) + 1); }
    const g = (by[c] ||= { players: 0, top100: 0, weighted: 0 });
    if (val(r) > 0) { g.players++; g.weighted += val(r); if (n < 100) g.top100++; }
  });
  console.log(`${period}: campaigns ${Object.entries(by).map(([c, g]) => `[${c}: ${g.players} players, ${g.top100} of top 100, weighted ${Math.round(g.weighted)}]`).join(' ')}`);
  return all;
}

function convert(raw, period, now) {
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
/* Jake's choice: show only the last 3 characters. The site also shows the first letter in the avatar,
   so short names show less, otherwise the whole name could be read. */
const mask = (n) => { const c = [...n]; return '*****' + c.slice(c.length - (c.length > 5 ? 3 : c.length > 3 ? 1 : 0)).join(''); };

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

let failed = false;
mkdirSync('data', { recursive: true });
for (const period of Object.keys(PERIODS)) {
  const file = `data/leaderboard-${period}.csv`;
  try {
    const next = convert(await askStake(period), period, Date.now()) + '\n';
    const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const players = next.trim().split('\n').length - 1;
    const month = (t) => (t.split('\n')[1] || '').split(',')[4];
    const thisMonth = `01-${MONTHS[new Date().getUTCMonth()]}-${String(new Date().getUTCFullYear()).slice(2)}`;
    /* never wipe a good board because of one empty answer; an empty board is only normal in a new month */
    if (!players && month(old) && (period === 'previous' || month(old) === thisMonth)) throw new Error('empty answer, kept the saved board');
    if (next !== old) writeFileSync(file, next);
    console.log(`${period}: ${players} players, ${next !== old ? 'updated' : 'no change'}`);
  } catch (e) { failed = true; console.error(`${period}: failed, ${e.message}`); }
}
if (failed) process.exitCode = 1;
