// A caller written against the published types alone (dist/canon-kernel.d.mts, next to canon-kernel.mjs).
// scripts/build-types.mjs type-checks it after building them: the declaration file must stand by itself.
import { createWorld, reduce, project, query, read, judge, fill, identify, touch, EngineError, type Entry, type State, type World, type WorldDef, type Step } from '../../../dist/canon-kernel.mjs';
const def: WorldDef = { calendar: { tick: 'one watch', day: 10 }, entities: [{ id: 'a', name: 'A', kind: 'person' }] };
const w: World = createWorld(def);
const ledger: Entry[] = [{ type: 'name', at: 1, words: 'the tall one', entity: 'a', passing: true }, { type: 'style', at: 1, who: 'a', style: { start: '', force: '', response: '', limit: '', stop: '' } }];
const s: State = reduce(w, ledger);
const label: string = query.time(s).label;
// the ledger as someone has grounds to know it is a State like any other
const asA: State = project(s, { as: 'a', at: 1, facts: 'known' }); const told: State = project(s, { as: ['a'], facts: 'world' });
ledger.push({ type: 'learn', at: 1, who: 'public', event: 'e' });
// @ts-expect-error facts is one of the two
project(s, { facts: 'all' });
const step: Step = read.prepare(s, { text: 'x', before: 'y' });
const r = read.accept(s, step, '{}');
if (r.ok) ledger.push(...r.entries);
const f = fill.prepare(s); const i = identify.prepare(s, { text: 't' }); const tc = touch.prepare(s, { text: 't', owners: [] }); const j = judge;
try { query.fact(s, 'nobody', 'p'); } catch (e) { if (e instanceof EngineError) { const k: 'invalid_input' = e.kind; void k; } }
// @ts-expect-error the engine's own form is not in the published types
s._state;
// @ts-expect-error nor a world's
w.entities;
void [label, f, i, j, w.calendar.scene, query.now(asA), query.now(told)];
