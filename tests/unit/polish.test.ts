// 润色: the host may reword an accepted reply before it is published (HostPort.polish). The world stands on the reply
// as written and reviewed; the new wording is published, not read and not checked.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick, at, deferred } from './fake';
import { ROOT } from './helpers';

const demo = readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8');
type X = ReturnType<typeof makeEngine>;
const st = (x: X) => x.engine.current!.replay.state;
const last = (x: X) => x.host.chat[x.host.chat.length - 1];

async function setup(polish?: (text: string, signal: AbortSignal) => Promise<string | null>) {
  const x = makeEngine();
  if (polish) (x.host as any).polish = polish;
  await x.engine.bind(demo, { startTick: tick(1, 9, 30), mode: 'new' });
  await x.engine.reconcile('t');
  return x;
}
async function turn(x: X, user: string, draft: string, evalPatch: any = {}, op: 'normal' | 'continue' | 'swipe' = 'normal') {
  if (op === 'normal') x.host.addUser(user);
  x.model.draft(draft);
  const marker = draft.slice(-6);
  x.model.on('evaluate', (i) => String(i.candidate).includes(marker), evalPatch);
  return x.engine.runOperation(op);
}

describe('润色: the wording of an accepted reply, changed before it is published', () => {
  it('PL1 the reworded text is what is published; the review saw the reply as written, once; the world is as without it, and stays so when the chat is read again', async () => {
    const seen: string[] = [];
    const run = async (polish?: Parameters<typeof setup>[0]) => {
      const x = await setup(polish);
      expect(await turn(x, 'I wait in the square until after noon.', 'It is 12:30 when you stop waiting in the square. [P1]', { scene_end: at(1, 12, 30) })).toBe(true);
      return x;
    };
    const plain = await run();
    const x = await run(async (text) => { seen.push(text); return 'Half past twelve. The square has emptied around you, and you have stopped waiting.'; });
    expect(seen).toEqual(['It is 12:30 when you stop waiting in the square. [P1]']);
    expect(last(x).text).toBe('Half past twelve. The square has emptied around you, and you have stopped waiting.');
    // reviewed once, and as written
    const reviews = x.model.calls.filter((c) => c.task === 'evaluate');
    expect(reviews).toHaveLength(plain.model.calls.filter((c) => c.task === 'evaluate').length);
    expect(reviews.every((c) => !JSON.stringify(c).includes('Half past twelve'))).toBe(true);
    // the same world
    expect(st(x).clock.lo).toBe(tick(1, 12, 30));
    expect(st(x).clock).toEqual(st(plain).clock);
    expect(st(x).settled.get('council-broadcast')?.disposition).toEqual(st(plain).settled.get('council-broadcast')?.disposition);
    expect(x.engine.status.phase).toBe('idle');
    // what was read is bound to the reply as it is in the chat: reading the chat again finds nothing to redo
    const calls = x.model.calls.length;
    await x.engine.reconcile('again');
    expect(x.model.calls.length).toBe(calls);
    expect(x.engine.current!.replay.issue).toBeFalsy();
    expect(st(x).clock.lo).toBe(tick(1, 12, 30));
    // and the next turn goes on from it
    expect(await turn(x, 'I walk to the harbor.', 'You reach the harbor at one. [P2]', { scene_end: at(1, 13, 0) })).toBe(true);
    expect(st(x).clock.lo).toBe(tick(1, 13, 0));
  });

  it('PL2 it fails, or gives nothing, or the same text: the reply is published as it was accepted, and a failure is told', async () => {
    for (const [what, polish] of [['fails', async () => { throw new Error('polish profile "P": 502'); }], ['nothing', async () => null], ['blank', async () => '  '], ['same', async (t: string) => t]] as const) {
      const x = await setup(polish as any);
      const notices: string[] = [];
      const notice = x.engine.notice.bind(x.engine);
      x.engine.notice = (level, text) => { notices.push(`${level}: ${text}`); notice(level, text); };
      expect(await turn(x, 'I wait in the square.', 'You wait in the square. [P3]', { scene_end: at(1, 9, 40) }), what).toBe(true);
      expect(last(x).text, what).toBe('You wait in the square. [P3]');
      expect(notices.filter((n) => /Polishing failed|润色没有成功/.test(n)), what).toHaveLength(what === 'fails' ? 1 : 0);
      if (what === 'fails') expect(notices.join()).toContain('502');
      expect(x.engine.status.phase).toBe('idle');
    }
  });

  it('PL3 a continuation: only the part added is reworded, and it is joined to what was there', async () => {
    const seen: string[] = [];
    const x = await setup(async (text) => { seen.push(text); return text.replace('[C', '[polished C'); });
    expect(await turn(x, 'I wait in the square until after noon.', 'It is 12:30 when you stop waiting. [C1]', { scene_end: at(1, 12, 30) })).toBe(true);
    expect(await turn(x, '', 'The gulls keep circling overhead. [C2]', { scene_end: at(1, 12, 30) }, 'continue')).toBe(true);
    expect(seen).toEqual(['It is 12:30 when you stop waiting. [C1]', 'The gulls keep circling overhead. [C2]']);
    expect(last(x).text).toContain('[polished C1]');
    expect(last(x).text).toContain('[polished C2]');
    expect(last(x).text.match(/polished/g)).toHaveLength(2);
    expect(st(x).clock.lo).toBe(tick(1, 12, 30));
    await x.engine.reconcile('again');
    expect(x.engine.current!.replay.issue).toBeFalsy();
  });

  it('PL4 stopped while it is being reworded: the turn is stopped, nothing is published, and the status says what it was at', async () => {
    const gate = deferred<string>();
    let phase = '';
    const x = await setup((_t, signal) => new Promise<string>((res, rej) => { phase = x.engine.status.phase; signal.addEventListener('abort', () => rej(new Error('aborted'))); void gate.promise.then(res); }));
    x.host.addUser('I wait in the square.');
    x.model.draft('You wait in the square. [P4]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[P4]'), { scene_end: at(1, 9, 40) });
    const p = x.engine.runOperation('normal');
    while (!phase) await new Promise((r) => setTimeout(r, 5));
    expect(phase).toBe('polishing');
    expect(x.engine.status.canCancel).toBe(true);
    x.engine.cancel();
    expect(await p).toBe(false);
    expect(x.host.chat.some((m) => m.text.includes('[P4]'))).toBe(false);
    expect(x.engine.campaign()!.recoveryState.status).not.toBe('error');
    expect(st(x).clock.lo).toBe(tick(1, 9, 30));
  });
});
