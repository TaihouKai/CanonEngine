// PB: requests through a connection profile go out beside each other (at most BESIDE at once); requests through the
// tavern's own generation go out one at a time, and never while one of the other kind is out.
import { beforeEach, describe, expect, it } from 'vitest';
import { BESIDE, StModel } from '../../src/hosts/sillytavern/st';

let now = 0, most = 0;
let log: string[] = [];
let gates: Record<string, () => void> = {};
const call = (name: string) => new Promise<string>((res) => { now++; most = Math.max(most, now); log.push(`+${name}`); gates[name] = () => { now--; log.push(`-${name}`); res('{"ok":true}'); }; });
const nameOf = (msgs: { content: string }[]) => msgs[msgs.length - 1].content;
(globalThis as any).SillyTavern = {
  getContext: () => ({
    chatCompletionSettings: { temp_openai: 1 },
    generateRaw: ({ prompt }: { prompt: { content: string }[] }) => call('raw:' + nameOf(prompt)),
    ConnectionManagerRequestService: {
      getProfile: (id: string) => ({ name: id, model: 'm' }),
      sendRequest: async (id: string, msgs: { content: string }[]) => ({ content: await call(`${id}:${nameOf(msgs)}`) }),
    },
  }),
};
const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const ask = (m: StModel, task: 'evaluate' | 'mind', name: string, started?: string[]) => m.runTask(task, [{ role: 'system', content: 's' }, { role: 'user', content: name }], { maxTokens: 100, onStart: () => started?.push(name) });

describe('requests beside each other', () => {
  beforeEach(() => { now = 0; most = 0; log = []; gates = {}; });

  it('PB1 through a connection profile: at most BESIDE at once, the rest as places come free; a time limit counts from when a request is sent', async () => {
    const m = new StModel();
    m.taskProfileId = () => 'p';
    const started: string[] = [];
    const all = Array.from({ length: BESIDE + 3 }, (_, i) => ask(m, 'evaluate', `t${i}`, started));
    await tick();
    expect(now).toBe(BESIDE);
    expect(started).toEqual(Array.from({ length: BESIDE }, (_, i) => `t${i}`));
    gates['p:t1']();
    await tick();
    expect(now).toBe(BESIDE);
    expect(started.at(-1)).toBe(`t${BESIDE}`);
    for (let i = 0; i < BESIDE + 3; i++) { await tick(); gates[`p:t${i}`]?.(); }
    await tick();
    for (const k of Object.keys(gates)) if (!log.includes(`-${k}`)) gates[k]();
    expect(await Promise.all(all)).toHaveLength(BESIDE + 3);
    expect(most).toBe(BESIDE);
  });

  it('PB2 on the chat\'s own connection: one at a time, in the order asked', async () => {
    const m = new StModel();
    const all = [ask(m, 'evaluate', 'a'), ask(m, 'evaluate', 'b'), ask(m, 'evaluate', 'c')];
    for (const n of ['a', 'b', 'c']) { await tick(); expect(now).toBe(1); gates[`raw:${n}`](); }
    await Promise.all(all);
    expect(most).toBe(1);
    expect(log).toEqual(['+raw:a', '-raw:a', '+raw:b', '-raw:b', '+raw:c', '-raw:c']);
  });

  it('PB3 the two kinds never overlap: one that goes alone waits for those out before it, and those asked after it wait for it', async () => {
    const m = new StModel();
    m.mindProfileId = () => 'q';   // the mind task has a profile of its own; the rest use the chat's connection
    const all = [ask(m, 'mind', 'm1'), ask(m, 'mind', 'm2'), ask(m, 'evaluate', 'e'), ask(m, 'mind', 'm3')];
    await tick();
    expect(log).toEqual(['+q:m1', '+q:m2']);
    gates['q:m1']();
    await tick();
    expect(log).toEqual(['+q:m1', '+q:m2', '-q:m1']);
    gates['q:m2']();
    await tick();
    expect(log.slice(3)).toEqual(['-q:m2', '+raw:e']);
    gates['raw:e']();
    await tick();
    expect(log.slice(5)).toEqual(['-raw:e', '+q:m3']);
    gates['q:m3']();
    await Promise.all(all);
  });

  it('PB4 a request that fails gives its place back; one cancelled before it is sent is not sent', async () => {
    const m = new StModel();
    m.taskProfileId = () => 'p';
    const ctl = new AbortController();
    const first = Array.from({ length: BESIDE }, (_, i) => ask(m, 'evaluate', `t${i}`));
    const late = m.runTask('evaluate', [{ role: 'system', content: 's' }, { role: 'user', content: 'late' }], { signal: ctl.signal });
    const after = ask(m, 'evaluate', 'after');
    await tick();
    ctl.abort();
    gates['p:t0']();
    await expect(late).rejects.toThrow(/aborted/);
    await tick();
    expect(log.some((l) => l.includes('late'))).toBe(false);
    expect(log).toContain('+p:after');
    for (const k of Object.keys(gates)) if (!log.includes(`-${k}`)) gates[k]();
    await Promise.all([...first, after]);
    expect(now).toBe(0);
  });
});
