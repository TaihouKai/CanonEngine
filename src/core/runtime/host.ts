// Host abstraction: everything the engine needs from the program it runs in — the conversation, storage, the Persona,
// models, and optional extras (a scene tracker, lore entries, a pack store). The SillyTavern host implements it in
// src/hosts/sillytavern; tests implement it with an in-memory fake (including delayed promises).
import type { CampaignData, HostEntry, Interpretation, OpType, Scene, SourceEntry } from './types';
import type { ModelPort } from './model';

/** A scene tracker the host may have beside the engine (SillyTavern: the Horae extension): its story time, place and
 *  people at the latest reply. Supporting evidence only. */
export interface SceneTrackerStatus {
  available: boolean;
  version: string | null;
  mode: string | null;
  /** Indexes of assistant messages whose tracker data does not match their current text. */
  staleIndexes: number[];
  busy: boolean;
  scene: { date?: string; time?: string; location?: string; characters?: string[] } | null;
}

export interface SceneTrackerPort {
  /** Its name, as the GM and the player see it (SillyTavern: "Horae"). */
  readonly name: string;
  status(): SceneTrackerStatus;
  waitForIdle(timeoutMs: number): Promise<boolean>;
  reanalyze(index: number): Promise<void>;
  /** For the current operation, keep the tracker's own memory out of the reply prompt (stale after edits). */
  excludeFromPrompt?(on: boolean): void;
}

export interface PublishRequest {
  op: OpType;
  text: string;
  commitId: string;
  messageId: string;
  variantId: string;
  contentHash: string;
}

/** The player's own description of their character. alt: another reading of the same Persona the host may give (so a
 *  game read one way is not taken for a changed Persona after a host setting changes it). source: the host's label for
 *  where the text came from (SillyTavern: the standard Persona, or Persona Library's core text). */
export interface Persona { name: string; description: string; alt?: string; source?: 'standard_persona' | 'persona_core';
  /** Several player characters (HostPort.personas): a stable id of this one, and who controls it (default: the one
   *  player). The first Persona is the lead's and needs no key. */
  key?: string; controller?: string }

/** Lore entries the host keeps (SillyTavern: World Info lorebooks), read as background for the Persona and checked
 *  against this game's world. */
export interface LorePort {
  /** Every active entry. */
  entries(): Promise<import('./lore').LoreEntry[]>;
  /** Whether the host applies this game's rewritten entries (CanonEngine.loreScan) in its own lore scan; otherwise the
   *  GM is told them. */
  readonly appliesOverrides: boolean;
}

/** An entry the engine asks the host to add to the end of the game's record (HostPort.append): something the player
 *  wrote, something the host establishes, or the host moving time. id: the entry's id, as the caller gave it. */
export type NewEntry =
  | { role: 'user'; id: string; text: string; speaksFor?: string[]; scene?: Scene }
  | { role: 'host'; id: string; entries: HostEntry[] }
  | { role: 'clock'; id: string; to: number };

export interface HostPort {
  /** The conversation's id; null when none is open. */
  chatId(): string | null;
  /** A conversation with several characters at once (not supported: the engine stays off there). */
  isGroup(): boolean;
  /** A token that changes when the conversation is replaced or branched under the same id (SillyTavern: the chat's
   *  integrity slug); a changed token starts a new branch identity. */
  integrity(): string | null;
  /** Current selected transcript with stable identities (assigns missing ids in memory). */
  readTranscript(): SourceEntry[];
  /** Add an entry to the end of the record (kept with the next save). The engine's say, establish and advance go
   *  through it; a host whose player writes into the record by other means (a chat's own input box) needs none, and
   *  those three are not for it. */
  append?(entry: NewEntry): void | Promise<void>;
  /** The host's ruling on changes a reply shows of facts it decides (EngineSettings.hostOwns), before the reply is
   *  kept: for each, in order, whether it can come about as shown; when not, why (what happens instead: "the key
   *  breaks in the lock"), which the rewrite is told. Nothing is carried out here: a reply that is kept comes with the
   *  asks it was let (publish's interpretation, say's result), and the host then establishes what it did. Without it
   *  every ask stands. */
  rule?(asks: import('./gate').Ask[]): Promise<{ ok: boolean; why?: string; free?: string[] }[]> | { ok: boolean; why?: string; free?: string[] }[];
  /** Compute the content hash the host would assign to an assistant message with this text. */
  hashAssistant(text: string): string;
  getCampaign(): CampaignData | null;
  setCampaign(data: CampaignData | null): void;
  /** Persist chat + metadata; must throw on failure. */
  save(): Promise<void>;
  /** Publish an accepted reply through the host's own reply lifecycle (a new reply, an alternative to the last one
   *  — SillyTavern: a swipe — or a continuation); returns after the host's own events ran. */
  publish(req: PublishRequest, interp: Interpretation): Promise<void>;
  /** The wording of an accepted reply, changed by the host before it is published (SillyTavern: 润色, a rewrite by a
   *  model and instructions of the player's choosing). text: what was written for this reply (of a continuation, the
   *  part added). Returns the text to publish in its place; null or nothing: as it is. The engine keeps what it read
   *  from the reply as written and reviewed — nothing is read again from the new wording, and it is not checked.
   *  A host without it publishes replies as they were accepted. */
  polish?(text: string, signal: AbortSignal): Promise<string | null>;
  /** Restore the host's prior reply captured before a failed/cancelled regenerate/alternative. */
  restorePrior(op: OpType, prior: unknown): Promise<void>;
  /** Take the last reply out of the conversation so that it can be written anew (Retry after a failed regeneration);
   *  returns what restorePrior('regenerate', …) puts back, or null when the last message is not a reply. Without it
   *  the engine writes the new reply as an alternative to the last one. */
  removeLastReply?(): Promise<unknown | null>;
  /** False when another instance (SillyTavern: another tab of this browser profile) owns the campaign (read-only here). */
  isWriter?(): boolean;
  /** Wait until the host's own UI transitions (e.g. an alternative-reply animation or revert) have settled. */
  settle?(): Promise<void>;
  /** The active Persona, as the host reads it. */
  persona(): Persona;
  /** Several player characters: one Persona each, the lead's first (each of the others with a key). Without it the
   *  game has the one of persona(). */
  personas?(): Persona[];
  /** Lore entries active in this conversation, when the host has any. */
  lore?: LorePort;
  sceneTracker: SceneTrackerPort | null;
  /** Where packs are kept outside the chat (ST: the pack library in the user's files). Without it the pack is kept
   *  in the chat. load: the pack text by file, else any stored copy with that hash; null when there is none. */
  packStore?: {
    save(text: string, meta: { title: string; packId: string; version: string; hash: string }): Promise<{ file: string }>;
    load(ref: { hash: string; file?: string }): Promise<string | null>;
  };
  /** Where each pack's memo is kept (runtime/memo.ts: model answers a later game may take again). Without it every
   *  game asks again. */
  memo?: import('./memo').MemoStore;
  model: ModelPort;
  /** Wall clock for diagnostics only. Never story time. */
  now(): number;
  log(level: 'info' | 'warn' | 'error' | 'debug', msg: string, data?: unknown): void;
}
