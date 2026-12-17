// The home page's history-pack section (site/#chronicle) in a browser: the timeline of the Index chronicle, the
// switch to the Fate/Grand Order one (a clock of its own, each singularity's era as a time frame), the slider taking
// the view to the day picked, both languages. Run after node scripts/build-site.mjs. SHOTS=<dir> keeps pictures.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { ROOT } from './lib.mjs';

const require = createRequire(process.env.PLAYWRIGHT_PATH || 'C:/Users/agent/e2e-tools/package.json');
const { chromium } = (() => { try { return require('./canon-playwright.cjs'); } catch { return require('playwright'); } })();
const SITE = join(ROOT, 'site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  const p = normalize(join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!p.startsWith(SITE)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8765, '127.0.0.1');

const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${detail ? `  — ${detail}` : ''}`); };
const shot = async (page, name) => { if (process.env.SHOTS) await page.locator('#chronicle .window').screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); };

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('canon-site-lang', 'zh'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR/.test(m.text())) errors.push(m.text()); });
  const text = (sel) => page.locator(sel).innerText().then((s) => s.trim());
  const idle = () => page.waitForFunction(() => !document.querySelector('#chronicle .chron-packs.busy'), null, { timeout: 120000 });
  // where "now" is drawn, against the part of the timeline in view (0 = left edge, 1 = right edge)
  const nowInView = () => page.evaluate(() => {
    const svg = document.querySelector('#engine-demo .cg-svg'), line = svg?.querySelector('.cg-now');
    if (!svg || !line) return null;
    const [x, , w] = svg.getAttribute('viewBox').split(' ').map(Number);
    return (Number(line.getAttribute('x1')) - x) / w;
  });
  const slideTo = (frac) => page.evaluate((f) => { const s = document.querySelector('#demo-controls input'); s.value = String(Math.round(Number(s.min) + f * (Number(s.max) - Number(s.min)))); s.dispatchEvent(new Event('input')); }, frac);

  await page.goto('http://127.0.0.1:8765/#chronicle', { waitUntil: 'load' });
  await page.waitForFunction(() => !document.querySelector('.demo-loading'), null, { timeout: 120000 });
  await page.locator('#chronicle .window').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const bar0 = await text('#chronicle .window-bar > span');
  check('CH01 the Index chronicle is shown first, with its numbers', /1,804/.test(bar0) && /214/.test(bar0) && await page.locator('#chronicle .chron-packs [data-pack="toaru"].on').count() === 1, bar0.slice(0, 60));
  await shot(page, 'ch-1-toaru');

  // the slider takes the view to the day picked
  await slideTo(0.2); await page.waitForTimeout(900);
  const n1 = await nowInView();
  check('CH02 moving the slider brings "now" into view', n1 !== null && n1 > 0.05 && n1 < 0.95, `now at ${n1?.toFixed(2)} of the view`);

  // the other pack
  await page.click('#chronicle .chron-packs [data-pack="fgo"]');
  await idle(); await page.waitForTimeout(800);
  const bar1 = await text('#chronicle .window-bar > span');
  check('CH03 switching to Fate/Grand Order shows its timeline and its numbers', /3,721/.test(bar1) && /75/.test(bar1) && /Atlas Academy/.test(await text('#chron-data')), bar1.slice(0, 60));
  check('CH04 one timeline at a time', await page.locator('#engine-demo > *').count() === 1);
  const date = await text('#demo-controls output');
  check('CH05 the arc under the date is the one of that day, not one holding a flashback then', /2015/.test(date) && /奥尔良|冬木/.test(date), date.replace(/\s+/g, ' '));
  await shot(page, 'ch-2-fgo');
  await slideTo(0.5); await page.waitForTimeout(1200);
  const n2 = await nowInView(), date2 = await text('#demo-controls output');
  check('CH06 in the FGO chronicle too the view goes to the day picked', n2 !== null && n2 > 0.05 && n2 < 0.95 && !/Lostbelt No\.1/.test(date2), `${date2.replace(/\s+/g, ' ')}; now at ${n2?.toFixed(2)}`);
  check('CH07 the singularities are drawn as time frames of their own', await page.locator('#engine-demo .cg-flegend *').count() >= 1);
  await shot(page, 'ch-3-fgo-later');

  // the language changes; the pack and its numbers stay
  await page.click('#lang');
  await page.waitForTimeout(600);
  const bar2 = await text('#chronicle .window-bar > span');
  check('CH08 in English the FGO numbers and its data note stay', /3,721/.test(bar2) && /Fate\/Grand Order chronicle/.test(await text('#chron-data')), bar2.slice(0, 60));

  // back again
  await page.click('#chronicle .chron-packs [data-pack="toaru"]');
  await idle(); await page.waitForTimeout(600);
  check('CH09 back to the Index chronicle', /1,804/.test(await text('#chronicle .window-bar > span')) && /Index/.test(await text('#chron-data')) && await page.locator('#engine-demo > *').count() === 1);
  await ctx.close();
  check('CH10 no errors in the page', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('CH00 the test ran to its end', false, String(e).slice(0, 300));
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
