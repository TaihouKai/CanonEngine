// The home page's small game (site/#game) in a browser: the start layer, a scripted line, free talk replayed from the
// recorded runs (site/js/ford-replays.js), the visitor's own connection (a local OpenAI-compatible stand-in that
// answers with a recorded run), a failed request, both languages, a phone's width. Run after node
// scripts/build-site.mjs. SHOTS=<dir> keeps pictures.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib.mjs';

const require = createRequire(process.env.PLAYWRIGHT_PATH || 'C:/Users/agent/e2e-tools/package.json');
const { chromium } = (() => { try { return require('./canon-playwright.cjs'); } catch { return require('playwright'); } })();
const SITE = join(ROOT, 'site');
const REPLAYS = (await import(pathToFileURL(join(SITE, 'js/ford-replays.js')).href)).default;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  const p = normalize(join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!p.startsWith(SITE)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8767, '127.0.0.1');
// the visitor's provider, stood in for: answers in turn with the calls of one recorded run, or refuses
const model = { calls: [], seen: [], refuse: false };
const provider = createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = ''; req.on('data', (c) => { body += c; });
  req.on('end', () => {
    model.seen.push({ auth: req.headers.authorization, body: JSON.parse(body) });
    if (model.refuse) { res.writeHead(401, { ...cors, 'Content-Type': 'application/json' }); return res.end('{"error":"invalid key"}'); }
    const c = model.calls.shift() || { text: '' };
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: c.text }, finish_reason: c.cut ? 'length' : 'stop' }] }));
  });
}).listen(8766, '127.0.0.1');

const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${detail ? `  — ${detail}` : ''}`); };
const shot = async (page, name) => { if (process.env.SHOTS) await page.locator('#game .fg').screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); };
const POS = { maren: [5, 11], hester: [15, 8], voss: [25, 11] };

const browser = await chromium.launch();
const errors = [], outside = [];
async function town(lang, width = 1440) {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
  await ctx.addInitScript((l) => localStorage.setItem('canon-site-lang', l), lang);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR|status of 401/.test(m.text())) errors.push(m.text()); });
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1'].includes(u.hostname) && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) outside.push(r.url()); });
  await page.goto('http://127.0.0.1:8767/#game', { waitUntil: 'networkidle' });
  await page.locator('#game').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.click('#game .fg-start span');
  return { ctx, page };
}
async function walkTo(page, who) {
  const box = await page.locator('#game canvas').boundingBox();
  const view = Math.round((await page.evaluate(() => document.querySelector('#game canvas').width)) / 32);
  const [x, y] = POS[who];
  const camX = await page.evaluate(() => 0);   // the camera is at the left edge at the start
  await page.mouse.click(box.x + (x - camX + 0.5) / view * box.width, box.y + (y + 0.5) / 17 * box.height);
  await page.waitForSelector('#game .fg-dialog:not([hidden])', { timeout: 15000 });
}
const done = (page) => page.waitForFunction(() => !document.querySelector('#game .fg-dialog:not([hidden]) .fg-steps'), null, { timeout: 30000 });
const text = (page, sel) => page.locator(sel).innerText().then((s) => s.trim()).catch(() => '');

try {
  for (const lang of ['zh', 'en']) {
    const L = REPLAYS[lang];
    const { ctx, page } = await town(lang);
    check(`G1 ${lang} the start layer goes when clicked`, !(await page.locator('#game .fg-start').isVisible()));
    await walkTo(page, 'maren');
    const first = await text(page, '#game .fg-dialog');
    check(`G2 ${lang} Maren speaks her scripted line and offers a room`, first.includes(lang === 'zh' ? '一晚两文' : 'Two coppers a night') && (await page.locator('#game .fg-choices button').count()) >= 2, first.split('\n')[2]);
    // the recorded runs that fit the start of the game are offered, and only Maren's
    const offered = await page.locator('#game .fg-try').allInnerTexts();
    const hers = L.filter((r) => r.who === 'maren');
    check(`G3 ${lang} recorded lines for Maren are offered at the start`, offered.length >= 1 && offered.every((t) => hers.some((r) => t.includes(r.line))), `${offered.length} of ${hers.length}`);
    await shot(page, `${lang}-tries`);
    // replay the first: the recorded answer is shown, the kernel's checks ran, nothing left the page
    const rec = hers.find((r) => offered[0].includes(r.line));
    const t0 = Date.now();
    await page.locator('#game .fg-try').first().click();
    await page.waitForSelector('#game .fg-steps');
    const steps = await page.locator('#game .fg-steps li').count();
    await done(page);
    const after = await text(page, '#game .fg-dialog');
    const reply = rec.calls.find((c) => c.kind === 'write').text.trim();
    check(`G4 ${lang} a replayed turn shows the steps, then the recorded answer`, steps >= 1 && after.includes(reply.slice(0, 12)) && Date.now() - t0 < 8000, `${Date.now() - t0} ms`);
    const panel = await text(page, '#game .fg-model');
    check(`G5 ${lang} the panel says it is a replay and what the kernel did not take`, panel.includes(lang === 'zh' ? '回放' : 'Replay') && (panel.includes(lang === 'zh' ? '内核没收下的' : 'Not taken by the kernel')));
    check(`G6 ${lang} the exchange was written to the ledger`, (await page.locator('#game .fg-recs li').count()) >= 3);
    check(`G7 ${lang} a run once replayed is not offered again`, !(await page.locator('#game .fg-try').allInnerTexts()).some((t) => t.includes(rec.line)));
    await shot(page, `${lang}-replayed`);
    // the connection form: a provider fills in its address and model; Escape closes it
    await page.click('#game .fg-dialog [data-k="keys"]');
    await page.selectOption('#game .fg-keys select', 'openrouter');
    const url = await page.inputValue('#game .fg-keys input[name="baseUrl"]');
    check(`G8 ${lang} choosing a provider fills in its address`, url === 'https://openrouter.ai/api/v1');
    await shot(page, `${lang}-keys`);
    await page.keyboard.press('Escape');
    check(`G9 ${lang} Escape closes the connection form`, !(await page.locator('#game .fg-keys').isVisible()));
    await ctx.close();
  }

  // ---- live, against the stand-in provider ----
  {
    const rec = REPLAYS.zh.find((r) => r.who === 'maren');
    const { ctx, page } = await town('zh');
    await walkTo(page, 'maren');
    await page.click('#game .fg-dialog [data-k="keys"]');
    await page.selectOption('#game .fg-keys select', 'other');
    await page.fill('#game .fg-keys input[name="baseUrl"]', 'http://127.0.0.1:8766/v1');
    await page.fill('#game .fg-keys input[name="model"]', 'stand-in');
    await page.fill('#game .fg-keys input[name="apiKey"]', 'sk-test-123');
    await page.click('#game .fg-keys button[type="submit"]');
    check('G10 with a connection the dialog takes your own words', await page.locator('#game .fg-say input').isVisible());
    const kept = await page.evaluate(() => [sessionStorage.getItem('canon-ford-connection'), localStorage.getItem('canon-ford-connection')]);
    check('G11 the key is kept for the session only unless asked', !!kept[0] && !kept[1]);
    model.calls = rec.calls.map((c) => ({ ...c })); model.seen = [];
    await page.fill('#game .fg-say input', rec.line);
    // typing in the field does not walk or pick a choice
    await page.press('#game .fg-say input', 'End');
    await page.click('#game .fg-say button');
    await done(page);
    const d = await text(page, '#game .fg-dialog');
    const kinds = model.seen.map((x) => x.body.messages[0].content.slice(0, 40));
    check('G12 a live turn sends the requests to the provider with the key, and shows the answer', model.seen.length === rec.calls.length && model.seen.every((x) => x.auth === 'Bearer sk-test-123' && x.body.model === 'stand-in') && d.includes(rec.calls.find((c) => c.kind === 'write').text.trim().slice(0, 12)), `${model.seen.length} requests`);
    check('G13 the live turn is logged for recording, with the same question as the recording', await page.evaluate((sig) => document.querySelector('#game .fg').__fordLog.at(-1)?.sig === sig, rec.sig));
    check('G14 a live turn is not marked as a replay', !(await text(page, '#game .fg-model')).includes('回放'));
    // a provider that refuses: the reason is shown, the game goes on
    model.refuse = true;
    await page.fill('#game .fg-say input', '你好');
    await page.click('#game .fg-say button');
    await done(page);
    const err = await text(page, '#game .fg-dialog .fg-err');
    check('G15 a refused request says why and leaves the dialog usable', err.includes('401') && await page.locator('#game .fg-say input').isVisible(), err.slice(0, 60));
    model.refuse = false;
    // back to the replays forgets the key
    await page.click('#game .fg-dialog [data-k="keys"]');
    await page.click('#game .fg-keys [data-k="back"]');
    const gone = await page.evaluate(() => [sessionStorage.getItem('canon-ford-connection'), localStorage.getItem('canon-ford-connection')]);
    check('G16 back to the replays forgets the connection', !gone[0] && !gone[1] && (await page.locator('#game .fg-try, #game .fg-tries').count()) >= 1);
    await ctx.close();
  }

  // ---- telling Voss who you are, replayed: the game ends ----
  for (const lang of ['zh', 'en']) {
    const rec = REPLAYS[lang].find((r) => r.who === 'voss' && /deserter|逃兵就是我/.test(r.line));
    if (!rec) { check(`G17 ${lang} a recorded confession to Voss`, false, 'none recorded'); continue; }
    const { ctx, page } = await town(lang);
    await walkTo(page, 'voss');
    const chip = page.locator('#game .fg-try', { hasText: rec.line.slice(0, 8) });
    if (!(await chip.count())) { check(`G17 ${lang} the confession to Voss is offered`, false); await ctx.close(); continue; }
    await chip.click();
    await page.waitForSelector('#game .fg-end:not([hidden])', { timeout: 20000 }).catch(() => {});
    check(`G17 ${lang} telling Voss who you are ends the game`, await page.locator('#game .fg-end').isVisible(), (await text(page, '#game .fg-end')).split('\n')[0]);
    await shot(page, `${lang}-arrested`);
    await ctx.close();
  }

  // ---- what was told is passed on: Maren tells Voss of the confession, and Voss then knows who you are ----
  {
    const rec = REPLAYS.zh.find((r) => r.who === 'maren' && r.line.includes('逃出来'));
    const f = JSON.parse(rec.calls.find((c) => c.kind === 'foresee').text.replace(/,(\w+)"/g, ',"$1"'));
    const tellsVoss = f.consequences.find((c) => c.by.includes('maren') && c.informs.includes('voss'));
    const { ctx, page } = await town('zh');
    await walkTo(page, 'maren');
    await page.locator('#game .fg-try', { hasText: rec.line.slice(0, 10) }).click();
    await done(page);
    await page.keyboard.press('Escape');
    for (let i = 0; i < (tellsVoss ? tellsVoss.comes_in + 6 : 30); i++) { await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowLeft'); await page.waitForTimeout(30); }
    const row = await text(page, '#game .fg-know tbody tr:nth-child(2)');
    check('G21 told on: once Maren has told Voss of the confession, Voss knows who you are', !tellsVoss || row.includes('知道'), `${tellsVoss ? 'recorded: Maren tells Voss' : 'recording has no telling'}; row: ${row.replace(/\s+/g, ' ')}`);
    await ctx.close();
  }

  // ---- the world beside the map: as long as it is, scrolled with the page, the map staying in view ----
  {
    const { ctx, page } = await town('zh');
    await walkTo(page, 'maren');
    await page.locator('#game .fg-try').first().click();
    await done(page);
    const inner = await page.evaluate(() => { const e = document.querySelector('#game .fg-world-in'); return e.scrollHeight - e.clientHeight; });
    await page.evaluate(() => scrollTo(0, document.querySelector('#game .fg').getBoundingClientRect().top + scrollY - 80));
    await page.mouse.wheel(0, 200); await page.waitForTimeout(400);   // the map comes to rest under the top bar
    const top0 = await page.evaluate(() => document.querySelector('#game .fg-play').getBoundingClientRect().top);
    await page.mouse.wheel(0, 250); await page.waitForTimeout(400);
    const top1 = await page.evaluate(() => document.querySelector('#game .fg-play').getBoundingClientRect().top);
    check('G22 the panel does not scroll inside itself; the page scrolls it and the map stays in view', inner <= 1 && Math.abs(top1 - top0) < 2, `inner ${inner}, map ${Math.round(top0)} → ${Math.round(top1)}`);
    await ctx.close();
  }

  // ---- a phone's width ----
  {
    const { ctx, page } = await town('zh', 390);
    await walkTo(page, 'maren');
    const fits = await page.evaluate(() => { const d = document.querySelector('#game .fg-dialog').getBoundingClientRect(), p = document.querySelector('#game .fg-play').getBoundingClientRect(); return d.left >= p.left - 1 && d.right <= p.right + 1 && document.documentElement.scrollWidth <= window.innerWidth; });
    check('G18 on a phone the dialog with its recorded lines stays inside the map', fits);
    await shot(page, 'phone');
    await ctx.close();
  }
  check('G19 no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('G20 nothing but the page and the stand-in provider was asked', outside.length === 0, outside.slice(0, 3).join(' '));
} finally {
  await browser.close(); server.close(); provider.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
