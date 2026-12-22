// A program written against the runtime's published types alone (dist/canon-runtime.d.mts, next to
// canon-runtime.mjs). scripts/build-types.mjs type-checks it after building them.
import { createGame, chatCompletions, query, EngineError, type Ask, type Days, type Game, type GameOptions, type HostEntry, type Ruling, type Scene, type State, type Whereabouts } from '../../../dist/canon-runtime.mjs';
const days: Days = { people: ['sora'], of: (who, day) => [{ id: 'afternoon', from: day.from + 960, to: day.from + 1140, options: [{ id: who === 'sora' ? 'room' : 'out', takes: 30, needs: { fact: ['gate', 'open'], is: true } }] }] };
const options: GameOptions = {
  complete: chatCompletions({ story: { url: 'http://localhost:1/v1', model: 'm' } }),
  owns: ['open'], keepsTime: true,
  rule: (asks: Ask[]): Ruling[] => asks.map((a) => ('time' in a ? { ok: a.time < 100 } : 'change' in a ? { ok: a.change.predicate !== 'open', why: 'the key breaks' } : 'who' in a ? { ok: !a.here || a.who === 'sora' } : 'to' in a ? { ok: a.to[0] === 'dorm' } : { ok: a.arrange.place !== 'hall' || a.arrange.comes < 100, why: 'the hall is locked' })),
  days,
  onSave: (saved: string) => { void saved.length; },
};
const game: Game = createGame(options);
async function play(pack: string) {
  await game.start(pack, { at: 480, players: [{ name: 'Yui', description: 'A boarder.' }] });
  const entries: HostEntry[] = [{ type: 'facts', changes: [{ entity: 'gate', predicate: 'open', set: false }] }, { type: 'state', who: 'gate', text: 'rusted' }];
  const e = await game.establish({ id: 'h1', entries });
  const a = await game.advance({ id: 'c1', to: e.now + 60 });
  if (a.stopped) void (a.stopped.why === 'event' ? a.stopped.event : a.stopped.what);
  const scene: Scene = { place: 'dorm', with: ['sora'] };
  const r = await game.say({ id: 'u1', text: 'hello', scene });
  for (const ask of r.asks) if ('change' in ask) await game.establish({ id: 'h2', entries: [{ type: 'facts', changes: [ask.change] }] }); else if ('time' in ask) await game.advance({ id: 'c2', to: ask.time });
  const where: Whereabouts = game.whereabouts({ who: 'sora' });
  void [where.place, where.by, where.layers[0]?.options[0]?.why, game.present({ places: ['dorm'] }).map((x) => x.who)];
  const w: State | null = game.world();
  if (w) void [query.now(w), query.fact(w, 'gate', 'open').value, game.players()[0], game.record()[0].role, game.saved(), game.doing()];
  try { await game.resume(pack, 'x'); } catch (err) { if (err instanceof EngineError) void err.kind; }
  // @ts-expect-error the engine's own record of the game is not in the published types
  game.engine;
}
void play;
