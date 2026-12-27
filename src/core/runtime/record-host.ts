// The game's record, kept by the engine itself: for a program with no conversation of its own (a game, a simulation, a
// test). createGame (runtime/api.ts) drives the engine over one. It keeps the record and the game in memory, hands the
// whole as one text to the caller at every save, holds the pack as the caller gave it (not in the save), and writes
// the drafts with one function that completes a chat. A program whose record is its own conversation (SillyTavern)
// implements HostPort itself.
import { EngineError, deepClone, sha256 } from '../kernel';
import type { HostPort, NewEntry, Persona, PublishRequest } from './host';
import type { ChatMsg, DraftInfo, DraftRequest, ModelPort } from './model';
import { draftMessages, storyText, type Complete, type Completion } from './chat-model';
import type { Ask } from './gate';
import type { CampaignData, HostEntry, Interpretation, OpType, Scene, SourceEntry } from './types';
import { GM_PROMPT_EN } from './gm-prompt';
import { historyWindow } from './told';

/** One entry of the record. id: the entry's id (a reply's is the engine's); vid: which writing of a reply this is. */
export interface RecordItem { role: 'user' | 'gm' | 'host' | 'clock'; id: string; vid: string; text?: string; entries?: HostEntry[]; to?: number; speaksFor?: string[]; scene?: Scene }

/** The host's ruling on one ask: whether it can come about as the reply shows it; when not, why (what happens
 *  instead: "the key breaks in the lock"). free, on something arranged that is let stand (ok): those who undertake
 *  it and say yes with their time left as it is — it stands as what was said and takes none of their time (the
 *  arrangement's `free`). Left out: it has them at its time, and what of their own gives way (Ask.arrange.inTheWay)
 *  gives way for that time. */
export interface Ruling { ok: boolean; why?: string; free?: string[] }

export interface RecordHostOptions {
  complete: Complete;
  rule?: (asks: Ask[]) => Ruling[] | Promise<Ruling[]>;
  onSave?: (saved: string) => void | Promise<void>;
  gm?: string;
  notes?: string;
  recent?: number;
  draftTokens?: number;
  now?: () => number;
  log?: (level: 'info' | 'warn' | 'error' | 'debug', msg: string, data?: unknown) => void;
}

const SAVE_FORMAT = 1;
const hashOf = (m: RecordItem) => sha256(`${m.role}\u0000${m.text ?? ''}${m.entries ? JSON.stringify(m.entries) : ''}${m.to ?? ''}`);

export class RecordHost implements HostPort {
  private id = '';
  private record: RecordItem[] = [];
  private game: CampaignData | null = null;
  private players: Persona[] = [];
  /** What tells this game's draws from another's (days), and the draws that were looked at once they had begun. */
  seed = '';
  private kept: Record<string, string[]> = {};
  private pack: { hash: string; text: string } | null = null;
  private o: RecordHostOptions;
  sceneTracker = null;
  model: ModelPort;
  rule?: HostPort['rule'];

  constructor(o: RecordHostOptions) {
    if (typeof o?.complete !== 'function') throw new EngineError('invalid_input', 'a game needs a model: "complete", a function that completes a chat');
    if (o.recent !== undefined && !(Number.isInteger(o.recent) && o.recent >= 1)) throw new EngineError('invalid_input', '"recent" is a whole number, 1 or more (how many of the latest messages a reply is given word for word)');
    this.o = o;
    this.model = this.chatModel(o.complete);
    if (o.rule) this.rule = (asks) => o.rule!(asks);
  }

  /** A new, empty game for these player characters. */
  begin(players: Persona[], seed?: string): void {
    for (const p of players) if (!p || typeof p.name !== 'string' || !p.name.trim() || typeof p.description !== 'string') throw new EngineError('invalid_input', 'a player character has a name and a description (texts)');
    if (!players.length) throw new EngineError('invalid_input', 'a game has at least one player character');
    if (players.slice(1).some((p) => !p.key)) throw new EngineError('invalid_input', 'with several player characters, each after the first has a key');
    this.id = `game-${sha256(`${this.now()}:${Math.random()}`).slice(0, 12)}`;
    this.seed = seed || this.id;
    this.kept = {};
    this.record = [];
    this.game = null;
    this.players = deepClone(players);
  }
  /** Continue from a save (what saved() and onSave give). */
  load(saved: string): void {
    let s: { format?: number; id?: string; seed?: string; kept?: Record<string, string[]>; record?: RecordItem[]; game?: CampaignData | null; players?: Persona[] };
    try { s = JSON.parse(saved); } catch { throw new EngineError('invalid_input', 'the saved game is not readable (not JSON)'); }
    if (!s || s.format !== SAVE_FORMAT || typeof s.id !== 'string' || !Array.isArray(s.record) || !Array.isArray(s.players) || !s.game) throw new EngineError('invalid_input', `the saved game is not one of this engine's (format ${SAVE_FORMAT})`);
    this.id = s.id; this.record = s.record; this.game = s.game; this.players = s.players;
    this.seed = s.seed || s.id; this.kept = s.kept || {};
  }
  /** The whole game as one text. */
  saved(): string { return JSON.stringify({ format: SAVE_FORMAT, id: this.id, seed: this.seed, record: this.record, game: this.game, players: this.players, kept: this.kept }); }
  /** The draws kept, and one more: it is in the game from the next save on (a look saves nothing by itself). */
  keptDraws(): Record<string, string[]> { return this.kept; }
  keepDraw(key: string, path: string[]): void { this.kept[key] = [...path]; }
  /** The record, as a copy. */
  entries(): RecordItem[] { return deepClone(this.record); }

  chatId(): string | null { return this.id || null; }
  isGroup(): boolean { return false; }
  integrity(): string | null { return this.id || null; }
  readTranscript(): SourceEntry[] {
    const name = this.players[0]?.name || '';
    return this.record.map((m, index) => ({ index, messageId: m.id, variantId: m.vid, contentHash: hashOf(m), role: m.role, name: m.role === 'user' ? name : m.role === 'gm' ? 'GM' : m.role, text: m.text ?? '',
      ...(m.speaksFor ? { speaksFor: m.speaksFor } : {}), ...(m.scene ? { scene: m.scene } : {}), ...(m.entries ? { entries: m.entries } : {}), ...(m.to !== undefined ? { to: m.to } : {}) }));
  }
  append(e: NewEntry): void {
    this.record.push(e.role === 'user' ? { role: 'user', id: e.id, vid: '', text: e.text, ...(e.speaksFor ? { speaksFor: [...e.speaksFor] } : {}), ...(e.scene ? { scene: deepClone(e.scene) } : {}) }
      : e.role === 'host' ? { role: 'host', id: e.id, vid: '', entries: deepClone(e.entries) } : { role: 'clock', id: e.id, vid: '', to: e.to });
  }
  hashAssistant(text: string): string { return hashOf({ role: 'gm', id: '', vid: '', text }); }
  getCampaign(): CampaignData | null { return this.game; }
  setCampaign(data: CampaignData | null): void { this.game = data; }
  /** While a call that is kept whole or not at all is under way (api.ts `atomic`), nothing is saved: what it has
   *  done so far is not yet the game. */
  holding = false;
  async save(): Promise<void> { if (this.holding) return; if (this.o.onSave) await this.o.onSave(this.saved()); }
  async publish(req: PublishRequest, _interp: Interpretation): Promise<void> {
    const last = this.record[this.record.length - 1];
    // another writing of the last reply, or more of it: in its place (the record keeps no alternatives)
    if ((req.op === 'swipe' || req.op === 'continue') && last?.role === 'gm') { last.text = req.text; last.vid = req.variantId; }
    else this.record.push({ role: 'gm', id: req.messageId, vid: req.variantId, text: req.text });
    await this.save();
  }
  async restorePrior(op: OpType, prior: unknown): Promise<void> {
    if (op === 'regenerate' && prior && (prior as { item?: RecordItem }).item) this.record.push((prior as { item: RecordItem }).item);
  }
  async removeLastReply(): Promise<unknown | null> {
    const last = this.record[this.record.length - 1];
    if (!last || last.role !== 'gm') return null;
    this.record.pop();
    return { item: last };
  }
  persona(): Persona { return this.players[0] || { name: '', description: '' }; }
  personas(): Persona[] { return this.players; }
  /** The pack is the caller's file: held here as given, never in the save. */
  packStore = {
    save: async (text: string, meta: { hash: string }) => { this.pack = { hash: meta.hash, text }; return { file: '' }; },
    load: async (ref: { hash: string }) => (this.pack && this.pack.hash === ref.hash ? this.pack.text : null),
  };
  /** The pack a saved game is continued on, as the caller gives it again. */
  holdPack(hash: string, text: string): void { this.pack = { hash, text }; }
  now(): number { return (this.o.now ?? Date.now)(); }
  log(level: 'info' | 'warn' | 'error' | 'debug', msg: string, data?: unknown): void { this.o.log?.(level, msg, data); }

  /** The model port over the one completing function: the engine's questions go as they are; a reply's prompt is
   *  put together from the game master's instructions, the player characters, the latest messages and the engine's
   *  context (draftMessages). */
  private chatModel(complete: Complete): ModelPort {
    let info: DraftInfo | null = null;
    const text = (r: string | Completion) => (typeof r === 'string' ? r : r.text);
    return {
      runTask: async (task, messages, opts) => { opts.onStart?.(); return text(await complete(messages, { maxTokens: opts.maxTokens || 4096, story: false, task, signal: opts.signal })); },
      generateDraft: async (req: DraftRequest) => {
        // The latest of the record, word for word: from a player's message on (never a reply without the message it
        // answers), and — told who is with the player character — the messages someone now there was there for,
        // with a line where the company is another. The window is cut first and the lines written for what is in
        // it (told.ts historyWindow).
        const history = historyWindow(this.record, req.history, this.o.recent ?? 40)
          .flatMap(({ message: m, note }): ChatMsg[] => [...(note ? [{ role: 'system' as const, content: note }] : []), { role: m.role === 'user' ? 'user' : 'assistant', content: m.text ?? '' }]);
        const maxTokens = this.o.draftTokens ?? 4096;
        const r = await complete(draftMessages({ gm: this.o.gm ?? GM_PROMPT_EN, players: this.players, notes: this.o.notes, history, req }), { maxTokens, story: true, signal: req.signal });
        info = typeof r === 'string' ? { maxTokens } : { maxTokens, finish: r.finish, outputTokens: r.outputTokens, reasoningTokens: r.reasoningTokens };
        return storyText(text(r));
      },
      lastDraftInfo: () => info,
    };
  }
}
