// Canon Engine runtime: a game on a world that has an original story (a history pack), for any program — a chat, a 2D
// game, a simulation with no screen. The program drives the world through a Game: what the player writes, what the
// program establishes by itself, time it moves; it reads the world with the kernel's queries. The engine keeps the
// game's record, keeps the original story's fixed events true, has the world answer, and settles what the story
// crosses.
//
// This file is a public entry point, as kernel/api.ts is: what it exports is the runtime's interface, versioned with
// the kernel's by API_VERSION, built as dist/canon-runtime.mjs. It brings the kernel's whole interface with it (a
// game's world is a kernel State: query.* reads it; what a program establishes is written in the kernel's entries).
import { CanonEngine, type EngineSettings } from './engine';
import { EngineError, type Commitment, type Id, type State, type Whereabouts } from '../kernel';
import { GameDays, type Days } from './days';
import { validatePackText } from '../game/pack';
import type { Ask } from './gate';
import type { Arranged } from '../arrangements';
import type { Advance } from './advance';
import type { HostEntry, Scene } from './types';
import { RecordHost, type RecordItem, type Ruling } from './record-host';
import type { Complete } from './chat-model';

export * from '../kernel/api';
export type { RecordItem, Ruling } from './record-host';
export { chatCompletions, type Complete, type Completion, type Connection } from './chat-model';
export type { ChatMsg, TaskName } from './model';
export type { HostEntry, Scene } from './types';
export type { Ask } from './gate';
export type { Arranged } from '../arrangements';
export type { Advance, Stop } from './advance';
export type { Days, DayOf } from './days';
export { GM_PROMPT_EN, GM_PROMPT_ZH } from './gm-prompt';

/** A player character, in the player's own words: who they are in this world (read once, at the start). Several: each
 *  after the first has a key (a stable id of the caller's), and may name who controls it. */
export interface Player { name: string; description: string; key?: string; controller?: string }

export interface GameOptions {
  /** The model: one request to a chat model, returning the answer (chatCompletions makes one for any
   *  OpenAI-compatible API). */
  complete: Complete;
  /** The facts this program decides, by predicate id: a reply cannot establish a change of one. It comes out as an
   *  ask (see rule, and Game.say). */
  owns?: Id[];
  /** This program keeps time: a reply moves none. The time a reply's text reaches is an ask (see rule, and Game.say). */
  keepsTime?: boolean;
  /** The program's ruling on what a reply shows coming about of the things it decides, before the reply is kept: for
   *  each ask, in order, whether it can come about as shown. Nothing is carried out here. A refused ask sends the
   *  reply back to be written again with the reason. Without it every ask stands. */
  rule?: (asks: Ask[]) => Ruling[] | Promise<Ruling[]>;
  /** The days of the world's people: whose days are arranged, and the stretches of one person's day with what they
   *  could do in each (arrange). With it the game answers where someone is and who is at a place (whereabouts,
   *  present), with no model. */
  days?: Days;
  /** Called with the whole game as one text whenever it changed; it returns when the text is durable, and throws
   *  when it could not be written (the call that caused the save then fails). */
  onSave?: (saved: string) => void | Promise<void>;
  /** The game master's standing instructions for the replies (default: GM_PROMPT_EN). */
  gm?: string;
  /** Notes about the world, given to every reply beside the engine's context. */
  notes?: string;
  /** How long a reply should be, in words for the model ("about 300 words"); default: the model's own. */
  replyLength?: string;
  /** How many of the latest messages a reply is given word for word (default 40; what happened before is in the
   *  engine's context). */
  recent?: number;
  /** The most tokens of one reply (default 4096). */
  replyTokens?: number;
  /** How many times a reply that was sent back is written again before the turn fails (default 2). */
  maxRepairs?: number;
  /** Time limits of one question to the model and of one reply, in milliseconds (default 300000 each). */
  questionTimeoutMs?: number;
  replyTimeoutMs?: number;
  log?: (level: 'info' | 'warn' | 'error' | 'debug', msg: string, data?: unknown) => void;
}

/** The result of Game.advance: the time asked for, the time reached (also now), what stopped time before the time
 *  asked for, and the original events settled on the way. */
export type Advanced = Advance & { now: number; settled: { event: Id; title: string; disposition: string }[] };

/** A game: a world with an original story, driven by a program. Every call that adds to the record takes an id of
 *  the caller's own: the same id again is the same thing said twice, and counts once — a call that failed is taken
 *  up by calling it again. Calls are taken one after another; a call while a reply is being written throws busy. */
/** Someone or something the story still needs: until the fixed event `event` (its title, and its time from–until). */
/** Something that has a person within a time (game.held): a Commitment of the kernel's arrange, and whether the
 *  person knows of it at the time of asking. */
export type Hold = Commitment & { known: boolean };
export interface Need { id: Id; as: 'alive' | 'being'; event: Id; title: string; from: number; until: number }

/** Something a reply showed, as it was recorded: an event of the world (query.event gives the rest), and who has
 *  grounds to know of it — everyone, or these. */
export interface Shown { id: string; title: string; knownTo: 'public' | string[] }

export interface Game {
  /** A new game on a history pack (its text), at a time of the pack's calendar (ticks: minutes), for these player
   *  characters: each is read into the world (with the model) and has an id in it from then on (players). */
  start(pack: string, o: { at: number; players: Player[]; origin?: { y: number; m: number; d: number } | null; seed?: string }): Promise<void>;
  /** Continue a saved game (what onSave was given, or saved()) on its pack: the same text the game was started on. */
  resume(pack: string, saved: string): Promise<void>;
  /** The whole game as one text; null: no game. */
  saved(): string | null;
  /** The world as it stands, for the kernel's queries; null: no game. */
  world(): State | null;
  /** The player characters' ids in the world, in the order they were given. */
  players(): Id[];
  /** The record: what was written, established and moved, in order. */
  record(): RecordItem[];
  /** Where someone is and what they are about at a time (default: now), by the days the program gave: a draw among
   *  what they could do in that stretch of their day, a commitment (something coming by them in the game's ledger,
   *  an event of the original story they are in), or none. Asked in any order, for any time, the answer is the
   *  same; what has begun and was asked about stands from then on. No model. Throws invalid_input without `days`. */
  whereabouts(input: { who: Id; at?: number }): Whereabouts;
  /** Who is at one of these places at a time (places omitted: everyone who is somewhere), each with what they are
   *  about. Everyone whose days are arranged is asked: someone who came from far is found like someone always there. */
  present(input?: { places?: string[]; at?: number }): Whereabouts[];
  /** What has someone within a time to come (from, up to `to`; left out: a scene long), and whether they know of it
   *  now: what they undertook before (an arrangement: known), and a fixed event of the original story they are in
   *  the cast of (firm; known when they know of it that far ahead: a duty, a ceremony, and not a fight that comes on
   *  them). Empty: nothing has them. It is the rule a reply is held to when someone in it agrees to something; a
   *  program that decides by itself what its people do asks it before offering them to agree: held and known, they
   *  would not; held and not known, they agree in good faith and do not come. Whether someone knows of a fixed event
   *  beforehand is asked of the model once for a person and an event and kept with the game; the rest is code. */
  held(input: { who: Id; from: number; to?: number }): Promise<Hold[]>;
  /** What the story still needs, each until the first fixed event still to come that needs it (from, until: that
   *  event's time): people alive, things in being. Read from the pack and the game, no model. With god mode off the
   *  world keeps them: a reply that ends one is written again, and establish refuses a death of one. */
  needs(): Need[];
  /** What the program establishes by itself, in the kernel's entries (each at the time it gives, or now; none later
   *  than now): read by code, no model. taken false: this id was established already. An entry that does not fit
   *  throws invalid_input, and with god mode off the death of someone the story still needs (needs) throws
   *  story_needs; nothing is added. */
  establish(input: { id: string; entries: HostEntry[] }): Promise<{ taken: boolean; now: number }>;
  /** Time moves to `to`, or less far: to the first thing the world has for a player character (stopped). The
   *  original events whose time passes are settled away from the player (settled). A judgement that fails makes the
   *  call fail, and time has not moved (the request to move it stays in the record, and the next call reads it again).
   *  atomic: the call is kept whole or not at all — when it fails, the game is as it was before it (see say). */
  advance(input: { id: string; to: number; atomic?: boolean }): Promise<Advanced>;
  /** Something the player writes, and the world's reply. asks: what the reply shows coming about of the things the
   *  program decides (owns, keepsTime), which it let stand (rule): for it to carry out and establish, or to answer by
   *  advance. settled: the original events the reply itself had happen or not (a scene played one out), as advance
   *  gives them. A turn that comes to no reply throws (the message stays in the record; the same call again writes
   *  the reply).
   *  scene: where the player character is and who is with them, as the program has it (a program with a map of its
   *  own knows; left out, the scene is as the last reply left it). The reply is written into that scene, with what
   *  the people in it are about by their days. Told who is there (scene.with), the program is asked about whoever
   *  the reply's text brings to the player character or has leave them: an ask each ({ who, here }), ruled on like
   *  the others.
   *  atomic: the turn is kept whole or not at all. When it comes to no reply — a question to the model failed or
   *  timed out, it was cancelled, saving failed — the game is as it was before the call: the message is not in the
   *  record, nothing read from it stands, the draws are as they were, and nothing was saved in between (onSave is
   *  given the game once, when the turn is kept). The error is thrown as it was. The same id again is then a new
   *  turn; giving it up needs nothing more. While such a call is under way — until it is kept, its one save
   *  included, or put back — every other call that would change this game throws busy and touches nothing:
   *  establish, advance, say, godMode, and start and resume too (cancel does not: it ends the call). A call that is
   *  itself still changing the game — a start or a resume not yet done among them — refuses an atomic one the same way. Another game (another createGame) is not
   *  concerned. What onSave wrote somewhere and then threw on is outside the engine: the game here is put back,
   *  what was written there is the program's to take back. What the program did itself in `rule`, `complete` or `onChange` during the turn is its own to
   *  take back. Left out: as before (the message stays, and the same call again goes on from it).
   *
   *  Who knows what. Told who is there (scene.with), the turn is written from what those people and the player
   *  characters have grounds to know, and from nothing else: what someone who is not there did unseen, knows, means
   *  or has ahead of them goes to no model that turn — not to the one that reads the player's message, plans for
   *  the people, writes the reply, reviews it or writes it again — and of the conversation so far the story model is
   *  shown the exchanges someone now there was there for (the player character alone: all of them). What is so is
   *  told as it is: a door someone locked unseen is locked, and nothing says by whom. What the reply shows is then
   *  known to those there and to the player characters, and to nobody else: the review of a reply can find that
   *  fewer of them know it, never more. Who else knows is the program's to say — with the scene (scene.knownTo: more
   *  people, or 'public'), or afterwards, for any event of `events`, by establishing a `learn` (who: people, or
   *  'public'). A turn whose scene.with is left out is told as a conversation is: the narrator has the world, each
   *  thing with who knows it, and what a reply shows is known as its review read it.
   *  events: what this reply was recorded as showing, each with who has grounds to know of it. */
  say(input: { id: string; text: string; speaksFor?: string[]; scene?: Scene; atomic?: boolean }): Promise<{ reply: string; asks: Ask[]; settled: Advanced['settled']; arranged: Arranged[]; events: Shown[] }>;
  /** Whether the player's words are facts (on) or attempts whose outcome the world decides (off, the default). On,
   *  nothing is kept for the story either: what a fixed event needs can be ended, and the event is then judged as
   *  the game stands when its time comes. */
  godMode(on?: boolean): Promise<boolean>;
  /** Stop the call under way (it throws cancelled). */
  cancel(): void;
  /** What the engine is doing now, in words (empty: nothing), for a progress line. */
  doing(): string;
  /** Be told whenever doing() changed; returns the function that ends it. */
  onChange(fn: () => void): () => void;
}

/** A game for this program. */
export function createGame(o: GameOptions): Game {
  const host = new RecordHost({ complete: o.complete, rule: o.rule, onSave: o.onSave, gm: o.gm, notes: o.notes, recent: o.recent, draftTokens: o.replyTokens, log: o.log });
  const settings: Partial<EngineSettings> = { hostOwns: o.owns || [], hostClock: !!o.keepsTime };
  if (o.replyLength !== undefined) settings.replyLength = o.replyLength;
  if (o.maxRepairs !== undefined) settings.maxRepairs = o.maxRepairs;
  if (o.questionTimeoutMs !== undefined) settings.taskTimeoutMs = o.questionTimeoutMs;
  if (o.replyTimeoutMs !== undefined) settings.draftTimeoutMs = o.replyTimeoutMs;
  const engine = new CanonEngine(host, settings);
  const working = ['idle', 'error', 'conflict', 'disabled'];
  const days = o.days ? new GameDays(o.days, { seed: () => host.seed, kept: () => host.keptDraws(), keep: (key, path) => host.keepDraw(key, path) }) : null;
  engine.days = days;
  // A call kept whole or not at all (atomic): the game is one text (the record, what the engine keeps, the draws), so
  // it is taken before the call and put back when the call fails. Nothing is saved while it runs, and nothing else
  // changes the game meanwhile (another call would be lost with it, or would stand on what is taken back).
  // Until it is kept or put back — the last save included — it alone has the game: everything else that would put
  // another state in its place is refused before it touches anything (establish, advance, say, god mode, and start
  // and resume, which replace the whole game: a game loaded meanwhile would be overwritten by what is put back).
  // Putting back is done here and is not refused; cancel stays open (it is how the call is ended). And a call that
  // changes the game and is still under way refuses one that is to be kept whole: what would be put back is a game
  // half changed.
  let wholeUnderWay = false, underWay = 0;
  const refuse = (): never => { throw new EngineError('busy', 'A call that is kept whole or not at all is under way; call again when it is done.'); };
  const changing = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (wholeUnderWay) refuse();
    underWay++;
    try { return await fn(); } finally { underWay--; }
  };
  const whole = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (wholeUnderWay || underWay > 0 || working.every((p) => p !== engine.status.phase)) throw new EngineError('busy', 'Something is under way; call again when it is done.');
    if (!host.getCampaign()) throw new EngineError('invalid_input', 'No game is open.');
    const before = host.saved();
    wholeUnderWay = true;
    host.holding = true;
    try {
      const r = await fn();
      host.holding = false;
      await host.save();
      return r;
    } catch (e) {
      host.holding = true;
      host.load(before);
      await engine.onChatLoaded();
      throw e;
    } finally {
      host.holding = false;
      wholeUnderWay = false;
    }
  };
  return {
    // (start and resume put a whole game in place: while they are at it a call to be kept whole is refused like
    // while any other change is under way — what it would put back is a game half loaded)
    start: (pack, s) => changing(async () => {
      if (!Number.isInteger(s?.at)) throw new EngineError('invalid_input', 'start: "at" is a whole number of ticks');
      host.begin(s.players || [], s.seed);
      await engine.onChatLoaded();
      await engine.bind(pack, { startTick: s.at, originDate: s.origin ?? null, mode: 'new' });
      await engine.readPlayers();
    }),
    resume: (pack, saved) => changing(async () => {
      const r = validatePackText(pack);
      if (!r.ok || !r.loaded) throw new EngineError('invalid_pack', r.errors.map((e) => `${e.path}: ${e.message}`).join('\n'));
      host.load(saved);
      if (host.getCampaign()!.packHash !== r.loaded.hash) throw new EngineError('pack_missing', 'resume: this is not the pack the saved game was started on');
      host.holdPack(r.loaded.hash, pack);
      await engine.onChatLoaded();
    }),
    saved: () => (host.getCampaign() ? host.saved() : null),
    world: () => engine.world(),
    players: () => [...(engine.current?.index.playerIds || [])],
    record: () => host.entries(),
    needs: () => engine.needs(),
    whereabouts(input) {
      const cur = engine.current, w = engine.world();
      if (!days || !cur || !w) throw new EngineError('invalid_input', days ? 'whereabouts: no game is open' : 'whereabouts: this game was given no "days"');
      if (!input || typeof input.who !== 'string') throw new EngineError('invalid_input', 'whereabouts: "who" is an id');
      return days.at(w, cur.index, input.who, input.at);
    },
    present(input = {}) {
      const cur = engine.current, w = engine.world();
      if (!days || !cur || !w) throw new EngineError('invalid_input', days ? 'present: no game is open' : 'present: this game was given no "days"');
      return days.present(w, cur.index, input);
    },
    held: (input) => engine.held(input),
    establish: (input) => changing(() => engine.establish(input)),
    advance: ({ atomic, ...input }) => (atomic ? whole(() => engine.advance(input)) : changing(() => engine.advance(input))),
    say: ({ atomic, ...input }) => (atomic ? whole(() => engine.say(input)) : changing(() => engine.say(input))),
    async godMode(on) { if (on !== undefined) await changing(() => engine.setGodMode(on)); return engine.godMode(); },
    cancel: () => engine.cancel(),
    doing: () => (working.includes(engine.status.phase) ? '' : engine.status.message || engine.status.phase),
    onChange: (fn) => engine.onChange(fn),
  };
}
