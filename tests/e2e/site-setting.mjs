// The home page's setting graph section (site/#setting) in a browser: the engine's reading of the example packs'
// setting graphs is drawn and can be driven — from a person or a thing, from a sentence, with a budget, in both
// packs and both languages, on a phone's width. Run after node scripts/build-site.mjs. SHOTS=<dir> keeps pictures.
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
}).listen(8768, '127.0.0.1');

const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${detail ? `  — ${detail}` : ''}`); };
const shot = async (page, name) => { if (process.env.SHOTS) await page.waitForTimeout(1800); if (process.env.SHOTS) await page.locator('#sg').screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); };
const num = (s) => Number(String(s).replace(/,/g, ''));

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR/.test(m.text())) errors.push(m.text()); });
  const text = (sel) => page.textContent(sel).then((s) => (s || '').trim());
  const counts = async () => { const s = await text('#sg .sg-count'); const m = s.match(/([\d,]+) \/ ([\d,]+)/); return { s, nodes: num((s.match(/[\d,]+/) || ['0'])[0]), chars: m ? num(m[1]) : 0, budget: m ? num(m[2]) : 0, left: /没带上|left out/.test(s) }; };
  const settle = () => page.waitForTimeout(250);

  // a link straight to the section loads the engine and draws
  await page.goto('http://127.0.0.1:8768/#setting', { waitUntil: 'load' });
  await page.waitForFunction(() => !document.querySelector('.demo-loading'), null, { timeout: 120000 });
  await page.waitForTimeout(400);
  const landed = await page.evaluate(() => Math.round(document.querySelector('#setting').getBoundingClientRect().top));
  await page.locator('#sg').scrollIntoViewIfNeeded();
  await page.waitForSelector('#sg .sg-d-name', { timeout: 60000 });
  const nav = await page.$$eval('header.nav a[href="#setting"]', (a) => a.map((x) => x.textContent.trim()));
  check('SG01 the menu has the section, and a link straight to it draws a graph', nav.length === 1 && !!nav[0] && Math.abs(landed) < 120 && await page.isHidden('#sg .sg-msg'), `${nav.join()} · section top ${landed}`);
  const first = await counts();
  const chip = await text('#sg .sg-picks button.on');
  check('SG02 it starts from the first person offered, within the budget', !!chip && first.nodes > 3 && first.chars > 0 && first.chars <= first.budget && first.budget === 2500, `${chip}: ${first.s}`);
  await shot(page, 'sg-1-person');

  // a thing: the reading starts from the node itself
  const thing = page.locator('#sg .sg-picks button', { hasText: '能力者' });
  await thing.click(); await settle();
  check('SG03 a thing picked is where the reading starts', await text('#sg .sg-d-name') .then((s) => s.startsWith('能力者')) && /起点/.test(await text('#sg .sg-d-how')), await text('#sg .sg-d-how'));
  const full = await counts();
  await page.fill('#sg .sg-budget input', '600'); await settle();
  const tight = await counts();
  check('SG04 a smaller budget takes less and says what was left out', tight.budget === 600 && tight.chars <= 600 && tight.nodes < full.nodes && tight.left && !full.left, `${full.s} → ${tight.s}`);
  await shot(page, 'sg-2-budget');
  await page.fill('#sg .sg-budget input', '2500');

  // the search
  await page.fill('#sg .sg-q', '美琴');
  await page.waitForSelector('#sg .sg-hits button');
  await page.click('#sg .sg-hits button'); await settle();
  check('SG05 the search finds a person and starts from her', await text('#sg .sg-picks button.on') === '御坂美琴' && (await counts()).nodes > 3);

  // a sentence
  await page.click('#sg [data-mode="say"]'); await settle();
  const marks = await page.$$eval('#sg .sg-echo mark', (m) => m.map((x) => x.textContent));
  const said = await counts();
  check('SG06 a sentence: the words that name something are marked and the graph around them is taken', marks.includes('能力者') && marks.includes('魔术') && said.nodes > 5, `${marks.join()} · ${said.s}`);
  await page.click('#sg .sg-raw summary');
  const raw = await text('#sg .sg-raw pre');
  check('SG07 the section the narrator is given is shown as it is', raw.startsWith('SETTING IN PLAY') && raw.includes('超能力者使用魔术会受重伤'), raw.slice(0, 40));
  await shot(page, 'sg-3-say');
  await page.fill('#sg .sg-text', '御坂美琴抬手就是一发超电磁炮。'); await page.waitForTimeout(500);
  const own = await page.$$eval('#sg .sg-echo mark', (m) => m.map((x) => x.textContent));
  check('SG08 typing a sentence reads it: a person\'s own ability is named when she is spoken of', own.join() === '超电磁炮' && /超电磁炮/.test(await text('#sg .sg-d-name')), own.join());
  await page.fill('#sg .sg-text', '我去便利店买了面包和牛奶。'); await page.waitForTimeout(500);
  check('SG09 a sentence that names nothing: said so, nothing taken', await page.isVisible('#sg .sg-msg') && /什么都不会加/.test(await text('#sg .sg-msg')) && !(await text('#sg .sg-count')));
  await page.click('#sg .sg-says button:nth-child(3)'); await settle();
  await page.click('#sg .sg-go'); await settle();
  check('SG10 "start from here" walks from the node selected', await page.isVisible('#sg .sg-in[data-for="around"]') && (await counts()).nodes > 2);

  // the second pack
  await page.click('#sg [data-pack="fgo"]');
  await page.waitForFunction(() => !document.querySelector('#sg .sg-msg.busy') && document.querySelector('#sg .sg-picks button'), null, { timeout: 180000 });
  await settle();
  const fgo = await page.$$eval('#sg .sg-picks button', (b) => b.map((x) => x.textContent));
  await page.locator('#sg .sg-picks button', { hasText: '从者' }).click(); await settle();
  const servant = await counts();
  check('SG11 the other example pack loads and is read the same way', fgo.includes('从者') && servant.nodes > 10 && await text('#sg .sg-d-name').then((s) => s.startsWith('从者')), `${fgo.join()} · ${servant.s}`);
  await shot(page, 'sg-4-fgo');
  await page.click('#sg [data-mode="say"]'); await settle();
  check('SG12 and its sentences too', (await page.$$eval('#sg .sg-echo mark', (m) => m.map((x) => x.textContent))).includes('令咒') && (await counts()).nodes > 3);

  // the other language
  await page.click('#lang'); await settle();
  check('SG13 in English', /nodes taken/.test(await text('#sg .sg-count')) && await text('#sg [data-mode="say"]') === 'From a sentence' && /Named in the sentence|given whole/.test(await text('#sg .sg-d-how')), await text('#sg .sg-count'));
  await ctx.close();

  // a phone
  const phone = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p2 = await phone.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto('http://127.0.0.1:8768/#setting', { waitUntil: 'load' });
  await p2.waitForFunction(() => !document.querySelector('.demo-loading'), null, { timeout: 120000 });
  await p2.locator('#sg .sg-side').scrollIntoViewIfNeeded();
  await p2.locator('#sg canvas').scrollIntoViewIfNeeded();
  await p2.waitForSelector('#sg .sg-d-name', { timeout: 60000 });
  const wide = await p2.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: innerWidth, stage: document.querySelector('#sg canvas').clientHeight, side: document.querySelector('#sg .sg-side').getBoundingClientRect().top > document.querySelector('#sg .sg-stage').getBoundingClientRect().bottom - 2 }));
  check('SG14 on a phone: the graph above, the side below, nothing wider than the screen', wide.doc <= wide.view + 1 && wide.stage > 300 && wide.side, JSON.stringify(wide));
  if (process.env.SHOTS) { await p2.waitForTimeout(1800); await p2.locator('#sg').screenshot({ path: join(process.env.SHOTS, 'sg-5-phone.png') }); }
  await phone.close();

  check('SG15 no errors in the page', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('SG00 the test ran to its end', false, String(e).slice(0, 300));
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
