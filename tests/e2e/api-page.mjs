// The kernel's API reference page (site/api/) in a browser: it draws, every example runs on the kernel the page
// loads, the search and the two languages work, and the home page leads to it. Run after node scripts/build-site.mjs.
// SHOTS=<dir> keeps pictures of the page.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { ROOT } from './lib.mjs';

const require = createRequire(process.env.PLAYWRIGHT_PATH || 'C:/Users/agent/e2e-tools/package.json');
const { chromium } = (() => { try { return require('./canon-playwright.cjs'); } catch { return require('playwright'); } })();
const SITE = join(ROOT, 'site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ts': 'text/plain' };
const server = createServer(async (req, res) => {
  const p = normalize(join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!p.startsWith(SITE)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8767, '127.0.0.1');

const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${detail ? `  — ${detail}` : ''}`); };
const shot = async (page, name, o = {}) => { if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), ...o }); };

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR/.test(m.text())) errors.push(m.text()); });

  // from the home page
  await page.goto('http://127.0.0.1:8767/', { waitUntil: 'load' });
  const links = await page.$$eval('a[href="api/"]', (a) => a.map((x) => x.textContent.trim()));
  check('AP01 the home page leads to the reference (menu, first screen, foot)', links.length === 3 && links.every(Boolean), links.join(' | '));
  await page.click('header.nav a[href="api/"]');
  await page.waitForSelector('section.item');
  check('AP02 the link opens the reference', page.url().endsWith('/api/'));

  const version = await page.textContent('#version');
  const { API_VERSION } = await import(new URL('../../dist/canon-kernel.mjs', import.meta.url).href);
  check('AP03 the page shows the version of the kernel it runs', version === API_VERSION, version);
  const count = await page.$$eval('section.item', (s) => s.length);
  const side = await page.$$eval('#side a', (a) => a.length);
  check('AP04 every item is drawn and listed at the side', count > 60 && count === side, `${count} items`);
  await shot(page, 'api-en-top');

  // every example, run by its button
  const n = await page.$$eval('.ex', (e) => e.length);
  await page.$$eval('.run', (b) => b.forEach((x) => x.click()));
  await page.waitForFunction((k) => document.querySelectorAll('.ex-out:not([hidden])').length === k, n, { timeout: 20000 });
  const bad = await page.$$eval('.ex-out.bad', (e) => e.map((x) => x.closest('.ex').dataset.ex));
  const empty = await page.$$eval('.ex-out code', (e) => e.filter((x) => !x.textContent.trim() || x.textContent.trim() === 'undefined').map((x) => x.closest('.ex').dataset.ex));
  check('AP05 every example runs in the page and shows its result', n > 50 && !bad.length && !empty.length, `${n} examples${bad.length ? `, failed: ${bad}` : ''}${empty.length ? `, empty: ${empty}` : ''}`);
  const fact = await page.textContent('#query-fact .ex-out code');
  check('AP06 a result is the kernel\'s answer', /"value": "mara"/.test(fact) && /"event": "theft"/.test(fact));
  await page.locator('#read').scrollIntoViewIfNeeded();
  await shot(page, 'api-en-read');

  // the search
  await page.fill('#search', 'calendar');
  const found = await page.$$eval('section.item:not([hidden])', (s) => s.map((x) => x.id));
  check('AP07 the search keeps the items that speak of the word', found.includes('calendar') && found.includes('query-time') && !found.includes('entry-grudge') && found.length < count, `${found.length} of ${count}`);
  await page.fill('#search', 'zzzz-nothing');
  check('AP08 a search with no match says so', await page.isVisible('#none'));
  await page.fill('#search', '');

  // the other language, kept
  await page.click('#lang');
  const zh = await page.textContent('#overview h2');
  check('AP09 the page is in Chinese at a click', /这是什么/.test(zh) && (await page.getAttribute('html', 'lang')) === 'zh-CN', zh.trim());
  await page.goto('http://127.0.0.1:8767/api/#query-recall', { waitUntil: 'load' });
  await page.waitForSelector('section.item');
  await new Promise((r) => setTimeout(r, 400));
  check('AP10 the language is kept, and a link to an item opens at it', /这是什么/.test(await page.textContent('#overview h2')) && await page.evaluate(() => { const r = document.getElementById('query-recall').getBoundingClientRect(); return r.top >= 0 && r.top < 300; }));
  await shot(page, 'api-zh-recall');

  // downloads are there
  const files = await page.$$eval('#getting td a[download]', (a) => a.map((x) => x.href));
  const got = await Promise.all(files.map(async (f) => (await fetch(f)).status));
  check('AP11 the kernel files offered for download are served', files.length === 6 && got.every((s) => s === 200), got.join(' '));

  // a narrow screen
  const phone = await (await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 800 } })).newPage();
  await phone.goto('http://127.0.0.1:8767/api/', { waitUntil: 'load' });
  await phone.waitForSelector('section.item');
  const wide = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await phone.click('#menu');
  await new Promise((r) => setTimeout(r, 400));
  const open = await phone.evaluate(() => document.querySelector('.side').getBoundingClientRect().left >= 0);
  await shot(phone, 'api-phone-menu');
  await phone.click('#side a[data-to="reduce"]');
  check('AP12 on a narrow screen nothing runs off the side, and the contents open from the menu', wide <= 1 && open, `overflow ${wide}px`);
  check('AP13 no errors in the page', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('AP99 the run finished', false, String(e).slice(0, 300));
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
