// canon-kernel: the general engine for callers that are not JavaScript. One JSON request in (a file, or standard
// input), one JSON answer out. No state is kept: every request carries the world and the whole ledger.
// Usage: node dist/canon-kernel-cli.mjs [request.json] < request.json
//
// Request:  { "world": <WorldDef>, "entries": [<Entry>...], "ask": [ { "op": "<name>", "args": [...] }, ... ] }
// Answer:   { "api": "<API_VERSION>", "ok": true, "now": <clock>, "answers": [ ... one per ask ... ] }
//           { "api": "<API_VERSION>", "ok": false, "error": { "code": "...", "message": "..." } }
// ops: every function of `query` by its name (fact, history, entity, who, event, recall, time, grudges, consequences,
// due, knowsOf, knowledge, check, now, ...) with the arguments after the state; and every reasoning step — read, foresee,
// deliberate, choose, judge, fill, identify, touch — as "<step>.prepare" (args: [the step's input]; gives the step to send to a
// model, or null when there is nothing to ask) and "<step>.accept" (args: [step, the model's answer, {cut: true} when
// the provider said it stopped at the token limit]; gives entries to append). "choose.offer" (args: [{ options, at? }]) gives
// the options open now, with no model; "choose.draw" (args: [{ options, key, time?, at? }]) draws one of them by weight.
// "arrange.at" and "arrange.present" (args: [the input]) give where someone is by their day, and who is at a place.
// "prompts.<step>" (args: [options]) gives a step's prompt in parts.
// An ask may carry "project": { "as"?, "at"?, "facts"? } — its op is then answered on the ledger as those people have
// grounds to know it (the kernel's project), queries and steps alike.
import { readFileSync } from 'node:fs';
import { API_VERSION, createWorld, reduce, project, query, prompts, read, foresee, deliberate, choose, speak, judge, fill, identify, touch, arrange, type Entry, type WorldDef } from '../core/kernel/api';

type AnyStep = { prepare(s: unknown, input: unknown): unknown; accept(s: unknown, step: unknown, answer: string, how: unknown): unknown };
const STEPS: Record<string, AnyStep> = { read, foresee, deliberate, choose, speak, judge, fill, identify, touch } as unknown as Record<string, AnyStep>;

interface Ask { op: string; args?: unknown[]; project?: Parameters<typeof project>[1] }
function run(text: string): unknown {
  const req = JSON.parse(text) as { world?: WorldDef; entries?: Entry[]; ask?: Ask[] };
  const whole = reduce(createWorld(req.world || {}), req.entries || []);
  const answers = (req.ask || []).map((a) => {
    const state = a.project === undefined ? whole : project(whole, a.project);
    const args = Array.isArray(a.args) ? a.args : [];
    const [name, half] = a.op.split('.');
    const step = half && Object.prototype.hasOwnProperty.call(STEPS, name) ? STEPS[name] : null;
    if (step && half === 'prepare') return step.prepare(state, args[0] ?? {}) ?? null;
    if (step && half === 'accept') return step.accept(state, args[0], String(args[1] ?? ''), args[2] || {});
    if (name === 'prompts' && half && Object.prototype.hasOwnProperty.call(prompts, half)) return (prompts as unknown as Record<string, (o: unknown) => unknown>)[half](args[0]);
    if (name === 'choose' && half === 'offer') return choose.offer(state, (args[0] ?? {}) as Parameters<typeof choose.offer>[1]);
    if (name === 'choose' && half === 'draw') return choose.draw(state, (args[0] ?? {}) as Parameters<typeof choose.draw>[1]);
    if (name === 'arrange' && half === 'at') return arrange.at(state, (args[0] ?? {}) as Parameters<typeof arrange.at>[1]);
    if (name === 'arrange' && half === 'present') return arrange.present(state, (args[0] ?? {}) as Parameters<typeof arrange.present>[1]);
    if (name === 'arrange' && half === 'held') return arrange.held(state, (args[0] ?? {}) as Parameters<typeof arrange.held>[1]);
    const f = (query as unknown as Record<string, (...x: unknown[]) => unknown>)[a.op];
    if (typeof f !== 'function' || !Object.prototype.hasOwnProperty.call(query, a.op)) throw Object.assign(new Error(`unknown op "${a.op}"`), { code: 'invalid_input' });
    return f(state, ...args) ?? null;
  });
  return { api: API_VERSION, ok: true, now: query.now(whole), answers };
}

const file = process.argv[2];
let out: unknown;
try { out = run(readFileSync(file && file !== '-' ? file : 0, 'utf8')); }
catch (e) { out = { api: API_VERSION, ok: false, error: { code: (e as { kind?: string; code?: string }).kind || (e as { code?: string }).code || 'invalid_input', message: (e as Error).message } }; process.exitCode = 1; }
process.stdout.write(JSON.stringify(out) + String.fromCharCode(10));
