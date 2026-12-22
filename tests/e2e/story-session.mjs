/**
 * Representative story session driven ONLY through the user-facing UI (M4/M5):
 * wizard binding with a real file upload, native composer, banner, swipe arrow, editing an old
 * user message and deleting an old GM message with ST's own buttons, reload, continued play.
 * Model outputs come from the mock server (no live provider is configured on this machine).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openST, connect, newChat, send, chat, engineState, mock, mainLogs, promptText, check, sleep, waitIdle, ROOT } from './lib.mjs';

const OUT = join(ROOT, 'tests', 'e2e', 'out');
mkdirSync(OUT, { recursive: true });
const results = [];
const D = (day, h, m = 0) => ({ day, minute: h * 60 + m });
const at = (day, h, m = 0) => ({ lo: D(day, h, m), hi: D(day, h, m), precision: 'minute' });
const { browser, page, consoleLines } = await launch();
const shot = (name) => page.screenshot({ path: join(OUT, `story-${name}.png`) });

try {
  await mock('/reset', {});
  await openST(page);
  await newChat(page);
  // ---- bind through the wizard (file upload) ----
  await page.evaluate(() => document.querySelector('#canon-engine-settings .inline-drawer-toggle')?.click());
  await page.evaluate(() => document.querySelector('#extensionsMenuButton, #extensions-settings-button .drawer-toggle')?.click());
  // real user path: click the button, the drawer re-renders, then the file is chosen in the dialog
  await page.evaluate(async () => {
    const es = SillyTavern.getContext().extensionSettings.canonEngine;
    for (const e of es.library || []) await fetch('/api/files/delete', { method: 'POST', headers: SillyTavern.getContext().getRequestHeaders(), body: JSON.stringify({ path: e.file }) });
    es.library = [];
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.evaluate(() => document.querySelector('#canon-engine-settings [data-act="enable"]').click()),
  ]);
  await page.waitForTimeout(400); // let the drawer re-render while the dialog is "open"
  await chooser.setFiles(join(ROOT, 'examples', 'demo', 'demo.canon.json'));
  await page.waitForSelector('.canon-modal .canon-confirm', { timeout: 15000 });
  const preview = await page.$eval('.canon-modal', (e) => e.innerText);
  check(results, 'Wizard preview shows title/version, validation, coverage and Hard count', /Harbor Convergence/.test(preview) && /1\.0\.0/.test(preview) && /HARD/.test(preview) && /2/.test(preview), preview.slice(0, 200));
  await page.fill('.canon-modal .canon-start', 'D1 09:00');
  await page.fill('.canon-modal .canon-origin', '2020-07-01');
  await shot('01-wizard');
  await page.click('.canon-modal .canon-confirm');
  await page.waitForSelector('.canon-modal .canon-undo', { timeout: 60000 });
  await shot('02-binding-summary');
  const summary = await page.$eval('.canon-modal', (e) => e.innerText);
  check(results, 'Binding summary shows start time, pack, examined messages and issues', /D1 09:00/.test(summary) && /demo-harbor@1\.0\.0/.test(summary), summary.slice(0, 300));
  await page.click('.canon-modal [data-close]');
  // ---- play with the native composer ----
  await mock('/control', {
    mainQueue: ['港口的风带来消息：有人计划在十点伏击诊所的医生 Mira。你要怎么做？', '弩箭从巷口射来，你及时把 Mira 拉到身后，她毫发无伤。', '你们穿过小巷来到避难所，Mira 松了一口气。', '（另一种可能）你们躲进了码头仓库，Mira 紧张地喘气。', '仓库外传来巡逻的脚步声。'],
    taskRules: [
      { task: 'evaluate', match: '毫发无伤', patch: { scene_end: at(1, 10, 5), player_actions: [{ quote: '你及时把 Mira 拉到身后', authorized_by_quote: '挡在 Mira 身前' }], occurrences: [{ ref: 'o1', title: 'Ambush of Mira', account: 'The player pulled Mira behind them; she survived the ambush.', actors: ['mira'], affected: ['mira'], locations: ['harbor'], time: null, causes: [], quote: '你及时把 Mira 拉到身后', pack_event_id: 'medic-ambush', disposition: 'diverged', ref_phrases: ['the ambush'], visibility: 'public', knowers: [], origin: 'player' }], transitions: [{ op: 'set', entity_id: 'mira', predicate: 'alive', value: true, quote: '她毫发无伤', occurrence_ref: 'o1' }] } },
      { task: 'impact', match: '/mira[^]*alive/', patch: { changed: [{ entity_id: 'mira', predicate: 'alive' }], affected_anchors: ['conflict-begins'], affected_steps: [], scope: 'local', severity: 'major', replan: true, explanation: 'original broadcast route invalidated' }, once: true },
    ],
    clearLogs: true,
  });
  await send(page, '我在港口闲逛，打听最近的消息。');
  await send(page, '我立刻赶到诊所门口，挡在 Mira 身前。');
  await sleep(500);
  const banner = await page.$('#chat .canon-banner');
  await shot('03-banner');
  check(results, 'Major deviation shows one spoiler-free red banner beside the reply (plugin UI, not prose)', !!banner && (await page.$$('#chat .canon-banner')).length === 1 && !(await chat(page)).some((m) => /严重历史偏离/.test(m.mes || '')));
  await send(page, '我带 Mira 去避难所。');
  // ---- swipe via the UI arrow ----
  await page.evaluate(() => { const last = document.querySelector('#chat .mes.last_mes'); last?.querySelector('.swipe_right')?.click(); });
  await sleep(1000);
  await waitIdle(page);
  let msgs = await chat(page);
  check(results, 'Swipe arrow produces a validated second variant', msgs[msgs.length - 1].swipes === 2 && msgs[msgs.length - 1].mes.includes('仓库'));
  // ---- inspector via the status pill ----
  await page.click('#canon-engine-status [data-act="inspect"]');
  await page.waitForSelector('#canon-inspector');
  await page.click('#canon-inspector [data-tab="facts"]');
  await shot('04-inspector-facts');
  const facts = await page.$eval('#canon-inspector', (e) => e.innerText);
  check(results, 'Inspector shows current facts with provenance', /mira|Mira/.test(facts) && /alive/.test(facts));
  await page.click('#canon-inspector [data-tab="anchors"]');
  const anchorsHidden = await page.$eval('#canon-inspector', (e) => e.innerText);
  check(results, 'Future anchors hidden behind the spoiler toggle by default', /hidden|enable spoilers|•••/.test(anchorsHidden) && !/Union victorious/.test(anchorsHidden));
  // 上帝模式 beside the spoilers: off by default (the player's acts are attempts); the switch is kept with the game
  const godOff = await page.evaluate(() => !document.querySelector('#canon-inspector [data-act="god"]').checked && !window.CanonEngine.engine.godMode());
  await page.click('#canon-inspector [data-act="god"]');
  await page.waitForFunction(() => window.CanonEngine.engine.godMode() && document.querySelector('#canon-inspector [data-act="god"]')?.checked, null, { timeout: 5000 }).catch(() => {});
  const godOn = await page.evaluate(() => window.CanonEngine.engine.godMode() && document.querySelector('#canon-inspector [data-act="god"]').checked);
  await page.click('#canon-inspector [data-act="god"]');
  await page.waitForFunction(() => !window.CanonEngine.engine.godMode(), null, { timeout: 5000 }).catch(() => {});
  check(results, 'God mode is off by default and its switch beside the spoilers turns it on and off', godOff && godOn && await page.evaluate(() => !window.CanonEngine.engine.godMode()));
  await page.click('#canon-inspector [data-act="close"]');
  // ---- edit an old user message through ST's editor ----
  await page.evaluate(async () => {
    const el = document.querySelector('#chat .mes[mesid="1"]');
    el.querySelector('.mes_edit').click();
    await new Promise((r) => setTimeout(r, 400));
    const ta = document.querySelector('#curEditTextarea');
    ta.value = '我在港口慢慢闲逛，向渔夫打听最近的消息。';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    el.querySelector('.mes_edit_done').click();
  });
  await sleep(1500);
  await waitIdle(page);
  let st = await engineState(page);
  check(results, 'Editing an old user message rebuilds silently (compatible edit, no conflict)', st.recovery.status === 'ok' && st.facts['mira|alive'] === true, JSON.stringify(st.recovery));
  // ---- delete an old GM message through ST's editor ----
  await page.evaluate(async () => {
    const el = document.querySelector('#chat .mes[mesid="2"]');
    el.querySelector('.mes_edit').click();
    await new Promise((r) => setTimeout(r, 400));
    el.querySelector('.mes_edit_delete').click();
  });
  await sleep(800);
  const ok = await page.$('dialog[open] .popup-button-ok');
  if (ok) await ok.click();
  await sleep(1500);
  await waitIdle(page);
  st = await engineState(page);
  msgs = await chat(page);
  check(results, 'Deleting an old GM message rebuilds from the remaining transcript; Mira still saved (independent source)', msgs.length === 6 && st.facts['mira|alive'] === true && st.dispositions['medic-ambush'] === 'diverged', `len=${msgs.length} ${JSON.stringify(st.recovery)}`);
  // ---- reload and continue ----
  const ref = await page.evaluate(() => ({ chatId: SillyTavern.getContext().getCurrentChatId(), characterId: SillyTavern.getContext().characterId }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.CanonEngine?.engine, null, { timeout: 90000 });
  await sleep(2000);
  await page.evaluate(async (ref) => {
    const ctx = SillyTavern.getContext();
    if (String(ctx.characterId) !== String(ref.characterId)) await ctx.selectCharacterById(Number(ref.characterId));
    await new Promise((r) => setTimeout(r, 1000));
    if (ctx.getCurrentChatId() !== ref.chatId) await SillyTavern.getContext().openCharacterChat(ref.chatId);
  }, ref);
  await page.waitForFunction(() => !!SillyTavern.getContext().chatMetadata?.canonEngine, null, { timeout: 60000 });
  await connect(page);
  await waitIdle(page);
  await sleep(1000);
  await shot('05-after-reload');
  const pillText = await page.$eval('#canon-engine-status', (e) => e.innerText).catch(() => '');
  check(results, 'After reload the compact status is visible and ready; banner restored with the variant', /Canon/.test(pillText) && (await page.$$('#chat .canon-banner')).length === 1, pillText);
  await send(page, '我们在仓库里等到天亮。');
  msgs = await chat(page);
  check(results, 'Play continues normally after reload', msgs[msgs.length - 1].mes.includes('巡逻'));
  await shot('06-continued');
  // ---- 约定: what someone agrees to for a later time is kept, shown in the panel, and can be taken away there ----
  const meId = await page.evaluate(() => window.CanonEngine.engine.playerProfile()?.profile.playerId || null);
  await mock('/control', {
    mainQueue: ['Mira 把绷带收进药箱，点了点头：“好，后天正午，港口见。”'],
    addTaskRules: [{ task: 'evaluate', match: '后天正午，港口见', patch: { present: ['mira'], arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['mira'], with: [meId], what: 'Mira 在港口和你见面', place: 'harbor', at: D(3, 12), until: D(3, 13), quote: '好，后天正午，港口见。' }] } }],
  });
  await send(page, '我请 Mira 后天正午到港口和我见一面。');
  const stood = await page.evaluate(() => window.CanonEngine.engine.arrangementsView()?.items || []);
  await page.click('#canon-engine-status [data-act="inspect"]');
  await page.waitForSelector('#canon-inspector');
  await page.click('#canon-inspector [data-tab="contacts"]');
  await page.waitForSelector('#canon-inspector [data-sec="arranged"] [data-act="ar-end"]', { timeout: 10000 }).catch(() => {});
  const arrText = await page.$eval('#canon-inspector [data-sec="arranged"]', (e) => e.innerText).catch(() => '');
  await shot('06b-arranged');
  check(results, 'What someone agreed to for a later time is listed in the panel (what, who, with whom, where, from when to when)', stood.length === 1 && stood[0].by[0] === 'Mira' && /Mira 在港口和你见面/.test(arrText) && /Mira/.test(arrText) && /Harbor/.test(arrText) && /12:00/.test(arrText) && /13:00/.test(arrText), `${JSON.stringify(stood).slice(0, 300)} | ${arrText.slice(0, 200)}`);
  await page.click('#canon-inspector [data-sec="arranged"] [data-act="ar-end"]');
  await page.waitForFunction(() => !(window.CanonEngine.engine.arrangementsView()?.items || []).length && !document.querySelector('#canon-inspector [data-sec="arranged"] [data-act="ar-end"]'), null, { timeout: 15000 }).catch(() => {});
  const arrGone = await page.evaluate(() => ({ items: (window.CanonEngine.engine.arrangementsView()?.items || []).length, text: document.querySelector('#canon-inspector [data-sec="arranged"]')?.innerText || '', rec: window.CanonEngine.engine.campaign()?.recoveryState?.status }));
  check(results, 'Taken away in the panel, the arrangement no longer stands', arrGone.items === 0 && /现在没有约定|Nothing is arranged/.test(arrGone.text) && arrGone.rec === 'ok', JSON.stringify(arrGone).slice(0, 300));
  await page.click('#canon-inspector [data-act="close"]');
  // ---- pack library: a new chat can bind the saved pack without re-uploading ----
  await newChat(page);
  await page.waitForTimeout(800);
  const libText = await page.$eval('#canon-engine-settings .canon-lib', (e) => e.innerText).catch(() => '');
  const libFile = await page.evaluate(() => (SillyTavern.getContext().extensionSettings.canonEngine.library || [])[0]?.file || '');
  check(results, 'Imported pack was saved to the library (ST user files) and is listed in a new chat', /Harbor Convergence/.test(libText) && /^\/?user\/files\/canon-pack-/.test(libFile), `${libFile} | ${libText.slice(0, 120)}`);
  await page.evaluate(() => document.querySelector('#canon-engine-settings [data-act="lib-enable"]').click());
  await page.waitForSelector('.canon-modal .canon-confirm', { timeout: 15000 });
  const libPreview = await page.$eval('.canon-modal', (e) => e.innerText);
  check(results, 'Choosing the saved pack opens the binding wizard', /Harbor Convergence/.test(libPreview));
  await shot('07-library');
  await page.click('.canon-modal [data-close]');
  // ---- a pack built on a setting pack, and the setting pack alone ----
  const choose = async (file) => {
    const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => document.querySelector('#canon-engine-settings [data-act="enable"]').click())]);
    await page.waitForTimeout(400);
    await ch.setFiles(file);
  };
  // the story's part of a pack is not a pack: the wizard says which setting pack it lacks
  await choose(join(ROOT, 'examples', 'story', 'fgo-chronicle.story.json'));
  await page.waitForSelector('.canon-modal .canon-note.err', { timeout: 30000 });
  const refused = await page.$eval('.canon-modal', (e) => e.innerText);
  check(results, 'The story part of a pack is refused, naming the setting pack it lacks', /typemoon-setting@[0-9]+[.][0-9]+[.][0-9]+/.test(refused) && /Import the complete pack/.test(refused) && !(await page.$('.canon-modal .canon-confirm')), refused.slice(0, 260));
  await page.click('.canon-modal [data-close]');
  // a setting pack has no timeline: any start time, no events to start before
  await choose(join(ROOT, 'examples', 'settings', 'typemoon.canon.json'));
  await page.waitForSelector('.canon-modal .canon-confirm', { timeout: 30000 });
  const world = await page.$eval('.canon-modal', (e) => e.innerText);
  const beforeHidden = await page.$eval('.canon-modal .canon-start-ev', (e) => e.closest('label').hidden);
  check(results, 'A setting pack is offered as a world with no timeline', /型月世界设定/.test(world) && /只有设定|Setting only/.test(world) && beforeHidden && !/HARD|Hard anchors/.test(world), world.slice(0, 260));
  await page.fill('.canon-modal .canon-start', 'D3 21:30');
  await page.fill('.canon-modal .canon-origin', '2004-01-30');
  await page.click('.canon-modal .canon-confirm');
  await page.waitForSelector('.canon-modal .canon-undo', { timeout: 60000 });
  const bound = await page.evaluate(() => { const E = window.CanonEngine.engine; return { events: E.pack().pack.events.length, nodes: E.pack().pack.setting.nodes.length, clock: E.current.replay.state.clock.lo, origin: E.campaign().binding.originDate, rec: E.campaign().recoveryState.status }; });
  check(results, 'A game on it starts at the time the player gave', bound.events === 0 && bound.nodes > 200 && bound.clock === 3 * 1440 + 21 * 60 + 30 && bound.origin?.y === 2004 && bound.rec === 'ok', JSON.stringify(bound));
  await page.click('.canon-modal [data-close]');
  await mock('/control', { clearLogs: true, mainQueue: ['伦敦的雾气贴着石墙，时钟塔的钟声刚刚敲过九下。'] });
  await send(page, '我走进时钟塔的矿石科教室，准备今天的宝石魔术课。');
  await waitIdle(page);
  const worldChat = await chat(page);
  const worldPrompt = promptText((await mainLogs()).slice(-1)[0]);
  check(results, 'A turn runs on the setting pack, with the setting the message names and no word of a story that ran out', /钟声/.test(worldChat[worldChat.length - 1]?.mes || '') && /SETTING IN PLAY/.test(worldPrompt) && /jewel-magecraft/.test(worldPrompt) && !/PACK COVERAGE ENDED/.test(worldPrompt), `${worldPrompt.length} chars`);
  // a composed pack says which setting pack is inside it
  await newChat(page);
  await page.waitForTimeout(800);
  await choose(join(ROOT, 'examples', 'toaru-index.canon.json'));
  await page.waitForSelector('.canon-modal .canon-confirm', { timeout: 60000 });
  const composed = await page.$eval('.canon-modal', (e) => e.innerText);
  check(results, 'A pack built on a setting pack shows which one is inside it', /魔法禁书目录 世界设定/.test(composed) && /toaru-setting/.test(composed) && /HARD|Hard anchors/.test(composed), composed.slice(0, 260));
  await page.click('.canon-modal [data-close]');
} catch (e) {
  console.error('FATAL', e);
  results.push({ name: 'FATAL', pass: false, detail: String(e?.stack || e).slice(0, 800) });
  try { await shot('fatal'); } catch { /* ignore */ }
} finally {
  writeFileSync(join(OUT, 'story-session-results.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
  writeFileSync(join(OUT, 'story-console.log'), consoleLines.join('\n'));
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`);
  await browser.close();
}
