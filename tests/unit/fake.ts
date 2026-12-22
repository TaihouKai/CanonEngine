// In-memory host + scripted model for deterministic engine tests (no ST, no network).
import type { HostPort, NewEntry, SceneTrackerPort, PublishRequest } from '../../src/core/runtime/host';
import type { CampaignData, Interpretation, OpType, SourceEntry } from '../../src/core/runtime/types';
import type { ChatMsg, DraftRequest, ModelPort, TaskName } from '../../src/core/runtime/model';
import { CanonEngine, type EngineSettings } from '../../src/core/runtime/engine';
import { newId, sha256, deepClone } from '../../src/core/kernel/util';
import { appendFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect } from 'vitest';

/** PROMPT_LOG=<dir>: every request the engine sends a model is appended there (one file per test file), so a
 *  refactor can be checked to leave every prompt unchanged (scripts/prompt-log-compare.mjs). */
function logPrompt(task: string, payload: unknown) {
  const dir = process.env.PROMPT_LOG;
  if (!dir) return;
  const st = expect.getState();
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, basename(st.testPath || 'unknown') + '.jsonl'), JSON.stringify({ test: st.currentTestName, task, payload }) + '\n');
}

/** STATE_LOG=<dir>: at every save, a digest of the whole world state and of what the inspector reads from it is
 *  appended there (random ids masked), so a refactor of the reducer and the queries can be checked to change nothing
 *  (scripts/prompt-log-compare.mjs compares two such directories as well). */
const plain = (v: unknown): unknown => v instanceof Map ? [...v].map(([k, x]) => [k, plain(x)])
  : v instanceof Set ? [...v].map(plain) : Array.isArray(v) ? v.map(plain)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, plain((v as Record<string, unknown>)[k])])) : v;
const maskIds = (t: string) => t.replace(/\b([a-z]+)_[0-9a-f]{8,24}\b/g, '$1_ID').replace(/\b(rt\.[^\s\]"\\]*\.)[0-9a-f]{6}\b/g, '$1HEX').replace(/\b[0-9a-f]{32,64}\b/g, 'HASH');
function logState(engine: CanonEngine) {
  const st = engine.current?.replay.state;
  if (!st) return;
  const { recordById: _r, ...rest } = st as any;
  let view: unknown = null;
  // (a failed turn's report carries its timings)
  try { const v: any = engine.inspector(true); view = v && v.recovery ? { ...v, recovery: { ...v.recovery, details: undefined } } : v; } catch (e) { view = String(e); }
  const digest = (v: unknown) => sha256(maskIds(JSON.stringify(plain(v)).replace(/"(createdAt|at)":\d{10,}/g, '"$1":0')));
  logPrompt('state', { state: digest(rest), view: digest(view), records: st.records.length, facts: st.facts.size });
}

export interface FakeMsg { role: 'user' | 'gm' | 'system' | 'host' | 'clock'; text: string; mid: string; vid: string; swipes?: { text: string; vid: string }[]; swipeId?: number; speaksFor?: string[]; entries?: SourceEntry['entries']; to?: number }

export class FakeHost implements HostPort {
  chat: FakeMsg[] = [];
  campaignData: CampaignData | null = null;
  chatIdValue = 'chat-1';
  integrityValue = 'int-1';
  group = false;
  saves = 0;
  failNextSaves = 0;
  saveDelay: (() => Promise<void>) | null = null;
  publishHook: (() => Promise<void>) | null = null;
  sceneTracker: SceneTrackerPort | null = null;
  lore?: HostPort['lore'];
  packStore?: HostPort['packStore'];
  memo?: HostPort['memo'];
  model: ScriptedModel;
  logs: string[] = [];
  /** Durable copy (what a reload would see). */
  persisted: { chat: FakeMsg[]; campaign: CampaignData | null } = { chat: [], campaign: null };

  constructor(model?: ScriptedModel) {
    this.model = model || new ScriptedModel();
    this.chat.push({ role: 'gm', text: 'Welcome to the harbor. (greeting)', mid: newId('msg'), vid: newId('var') });
  }
  writer = true;
  isWriter() { return this.writer; }
  chatId() { return this.chatIdValue; }
  isGroup() { return this.group; }
  integrity() { return this.integrityValue; }
  readTranscript(): SourceEntry[] {
    return this.chat.map((m, index) => ({ index, messageId: m.mid, variantId: m.vid, contentHash: sha256(`${m.role}\u0000${m.text}${m.entries ? JSON.stringify(m.entries) : ''}${m.to ?? ''}`), role: m.role, name: m.role, text: m.text, ...(m.speaksFor ? { speaksFor: m.speaksFor } : {}), ...(m.entries ? { entries: m.entries } : {}), ...(m.to !== undefined ? { to: m.to } : {}) }));
  }
  append(e: NewEntry) { this.chat.push(e.role === 'user' ? { role: 'user', text: e.text, mid: e.id, vid: 'v0', ...(e.speaksFor ? { speaksFor: e.speaksFor } : {}) } : e.role === 'host' ? { role: 'host', text: '', mid: e.id, vid: 'v0', entries: e.entries } : { role: 'clock', text: '', mid: e.id, vid: 'v0', to: e.to }); }
  hashAssistant(text: string) { return sha256(`gm\u0000${text}`); }
  getCampaign() { return this.campaignData; }
  setCampaign(d: CampaignData | null) { this.campaignData = d; }
  async save() {
    if (this.saveDelay) await this.saveDelay();
    if (this.failNextSaves > 0) { this.failNextSaves--; throw new Error('simulated save failure'); }
    this.saves++;
    this.persisted = { chat: deepClone(this.chat), campaign: deepClone(this.campaignData) };
  }
  async publish(req: PublishRequest, _i: Interpretation) {
    if (this.publishHook) await this.publishHook();
    if (req.op === 'swipe' || req.op === 'continue') {
      const last = this.chat[this.chat.length - 1];
      if (req.op === 'swipe') {
        last.swipes = last.swipes || [{ text: last.text, vid: last.vid }];
        last.swipes.push({ text: req.text, vid: req.variantId });
        last.swipeId = last.swipes.length - 1;
      }
      last.text = req.text;
      last.vid = req.variantId;
    } else {
      this.chat.push({ role: 'gm', text: req.text, mid: req.messageId, vid: req.variantId });
    }
    await this.save();
  }
  async restorePrior(op: OpType, prior: any) {
    if (op === 'regenerate' && prior?.message) this.chat.push(prior.message);
  }
  async removeLastReply() {
    const last = this.chat[this.chat.length - 1];
    if (!last || last.role !== 'gm') return null;
    this.chat.pop();
    return { message: last };
  }
  persona() { return { name: 'Traveler', description: 'a wandering cartographer' }; }
  now() { return 1_000_000; }
  log(level: string, msg: string) { this.logs.push(`${level}: ${msg}`); }

  // test helpers
  addUser(text: string) { const m: FakeMsg = { role: 'user', text, mid: newId('msg'), vid: 'v0' }; this.chat.push(m); return m; }
  addGm(text: string) { const m: FakeMsg = { role: 'gm', text, mid: newId('msg'), vid: newId('var') }; this.chat.push(m); return m; }
  edit(index: number, text: string) { this.chat[index].text = text; }
  remove(index: number) { this.chat.splice(index, 1); }
  selectSwipe(index: number, swipe: number) { const m = this.chat[index]; const s = m.swipes![swipe]; m.text = s.text; m.vid = s.vid; m.swipeId = swipe; }
  reload() { this.chat = deepClone(this.persisted.chat); this.campaignData = deepClone(this.persisted.campaign); }
}

export type TaskHandler = (input: any) => any;
export interface Rule { task: TaskName; when?: (input: any) => boolean; respond: TaskHandler; once?: boolean; raw?: string }

export class ScriptedModel implements ModelPort {
  rules: Rule[] = [];
  drafts: (string | (() => Promise<string>))[] = [];
  calls: { task: TaskName | 'draft'; input: any; messages?: ChatMsg[] }[] = [];
  failTask: Partial<Record<TaskName | 'draft', number>> = {};
  taskGate: Partial<Record<TaskName | 'draft', () => Promise<void>>> = {};
  /** The scripted reviewer vouches for the end a test gives it: an evaluate output with a scene_end later than the
   *  current time and no time_evidence gets one item saying the reply reaches that time (the tests that are about
   *  time evidence turn this off). */
  vouchTime = true;

  on(task: TaskName, when: ((input: any) => boolean) | null, respond: TaskHandler | object, once = false) {
    this.rules.unshift({ task, when: when || undefined, respond: typeof respond === 'function' ? (respond as TaskHandler) : () => respond, once });
    return this;
  }
  draft(...t: (string | (() => Promise<string>))[]) { this.drafts.push(...t); return this; }

  async runTask(task: TaskName, messages: ChatMsg[]): Promise<string> {
    // a follow-up (ends.ts) asks in the task's own conversation: its input is the question's numbered items
    const last = messages[messages.length - 1].content;
    const input = task === 'ends' ? { question: last, items: [...last.matchAll(/^(\d+)\. (.*)$/gm)].map((m) => ({ n: Number(m[1]), text: m[2] })), conversation: messages }
      : JSON.parse(messages[1].content.replace(/^INPUT[^\n]*\n/, ''));
    this.calls.push({ task, input, messages });
    logPrompt(task, messages);
    if (this.taskGate[task]) await this.taskGate[task]!();
    if ((this.failTask[task] || 0) > 0) { this.failTask[task]!--; throw new Error('simulated provider failure'); }
    const idx = this.rules.findIndex((r) => r.task === task && (!r.when || r.when(input)));
    if (idx >= 0) {
      const r = this.rules[idx];
      if (r.once) this.rules.splice(idx, 1);
      if (r.raw !== undefined) return r.raw;
      const out = deepMerge(defaultTask(task, input), r.respond(input));
      if (task === 'evaluate' && this.vouchTime) vouch(out, input);
      return JSON.stringify(out);
    }
    return JSON.stringify(defaultTask(task, input));
  }

  async generateDraft(req: DraftRequest): Promise<string> {
    this.calls.push({ task: 'draft', input: req });
    logPrompt('draft', { ...req, signal: undefined });
    if (this.taskGate.draft) await this.taskGate.draft();
    if ((this.failTask.draft || 0) > 0) { this.failTask.draft!--; throw new Error('simulated provider failure'); }
    const d = this.drafts.shift();
    if (d === undefined) return 'The harbor is quiet. What do you do?';
    return typeof d === 'function' ? d() : d;
  }

  tasks(name: TaskName | 'draft') { return this.calls.filter((c) => c.task === name); }
}

/** The reply reaches the end the test scripted: one "now" item quoting the reply's first characters (see vouchTime). */
function vouch(out: any, input: any) {
  const e = out?.scene_end, c = input?.current_time, text = String(input?.candidate || '');
  if (!e?.lo || !e?.hi || out.time_evidence !== undefined || out.flashback || !c || tickOf(e.lo) <= tickOf(c) || text.trim().length < 2) return;
  out.time_evidence = [{ quote: text.trim().slice(0, 2), kind: 'now', at: { lo: e.lo, hi: e.hi } }];
}

const T = (tick: number) => ({ day: Math.floor(tick / 1440), minute: ((tick % 1440) + 1440) % 1440 });
const tickOf = (t: any) => (t ? t.day * 1440 + t.minute : 0);

export function defaultTask(task: TaskName, input: any): any {
  switch (task) {
    case 'extract_user': return { statements: [], references: [], scene_entities: [] };
    case 'discover': return { references: [], claims: [] };
    case 'evaluate': {
      const now = input.current_time ? { day: input.current_time.day, minute: input.current_time.minute } : { day: 0, minute: 480 };
      return {
        decision: 'retain', scene_end: { lo: now, hi: now, precision: 'minute' }, flashback: false,
        claim_checks: (input.claims || []).map((c: any) => ({ claim_id: c.id, verdict: 'consistent', record_ids: [], note: '' })),
        transitions: [], occurrences: [], state_claims: [], player_actions: [], step_enactments: [], new_entities: [], violations: [],
        hard_checks: (input.due_hard || []).map((h: any) => ({ event_id: h.event_id, status: 'not_due', occurrence_ref: null, quote: null })), scene_entities: [], summary: '',
      };
    }
    case 'adjudicate': {
      const c = input.candidate || {};
      return { adjudications: c.id ? [{ event_id: c.id, decision: 'occurred', time: null, account: `Offscreen: ${c.title}. ${c.required_description || c.original_summary}`, actors: c.entities || [], causes: [], effects: (c.original_outcomes || []).map((o: any) => ({ op: 'set', entity_id: o.entity_id, predicate: o.predicate, value: o.value })), plan_step_ids: [], reason: 'scripted', extraordinary: !!input.authorized_forced }] : [] };
    }
    case 'digest': return { groups: [] };
    case 'setting_touch': return { touched: [] };
    case 'setting_holder': return { theirs: true };
    case 'setting_meant': return { meant: false };
    case 'address_uses': return { uses: [] };
    case 'address_said': return { said: [] };
    case 'proposal_answer': return { answers: [] };
    case 'profile': return { player: { name: input.persona?.name || 'player', aliases: [], summary: `profile of ${input.persona?.name || 'player'}`, public_identity: '' }, affiliations: [], places: [], resources: [], goals: [], relationships: [], knowers: [], uncertain: [] };
    case 'integrate': return { assessments: [], opportunities: [] };
    case 'foreknow': return { judgements: [] };
    case 'leap': return { events: [], mention: [], impossible: [], life: [], landing: '' };
    case 'world_check': return { items: [], additions: [] };
    case 'mind': return { minds: [] };
    case 'affiliations': return { organizations: [] };
    case 'relate': return { pairs: [] };
    case 'combat': return { reasoning: 'scripted', player_outcomes: [], exchanges: [], statuses: [], witnessed: [], over: false, over_why: '', stop_at: '' };
    case 'combat_fill': return { people: [] };
    case 'persona_abilities': return { abilities: [], setting: [] };
    case 'world_changes': return { world_changes: [] };
    case 'copilot': return { diagnosis: 'scripted', statement: '', corrections: [], accept_as_is: false };
    case 'world_confirm': return { ok: true, change_says: String(input.changes?.[0] ?? '').slice(0, 20), why: '' };
    case 'ends': return { ends: (input.items || []).map((x: any) => ({ n: x.n, until: 'lasting', why: 'scripted' })) };
    case 'impact': return { changed: [], affected_anchors: [], affected_steps: [], scope: 'local', severity: 'none', replan: false, explanation: 'scripted' };
    case 'plan': {
      const now = input.now?.tick ?? 0;
      const steps = (input.protected_hard_detailed || []).map((h: any, i: number) => ({ step_id: `s${i + 1}`, actors: [], targets: [], earliest: T(Math.max(now, tickOf(h.earliest) - 60)), latest: h.latest, prerequisites: [], action: `move toward ${h.id}`, intended_effects: [], visibility: 'secret', knowers: [], depends_on: [], means: input.allowed_mode === 'FORCED_CONVERGENCE' ? 'extraordinary' : 'ordinary', serves_anchor: h.id, requires_player_consent: false }));
      return { rationale: 'scripted plan', protected_anchor_ids: (input.protected_hard_detailed || []).map((h: any) => h.id), assumptions: [], risks: [], mode: input.allowed_mode || 'NORMAL', steps, inadequacy_note: input.forced_reason || '' };
    }
  }
  return {};
}

function deepMerge(base: any, patch: any): any {
  if (patch === undefined) return base;
  if (Array.isArray(patch) || typeof patch !== 'object' || patch === null) return patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && base?.[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? deepMerge(base[k], v) : v;
  return out;
}

export const D = (day: number, h: number, m = 0) => ({ day, minute: h * 60 + m });
export const tick = (day: number, h: number, m = 0) => day * 1440 + h * 60 + m;
export const at = (day: number, h: number, m = 0) => ({ lo: D(day, h, m), hi: D(day, h, m), precision: 'minute' });

export function makeEngine(settings: Partial<EngineSettings> = {}) {
  const model = new ScriptedModel();
  const host = new FakeHost(model);
  const engine = new CanonEngine(host, { taskTimeoutMs: 5000, draftTimeoutMs: 5000, ...settings });
  if (process.env.STATE_LOG) {
    const save = host.save.bind(host);
    host.save = async () => { await save(); logState(engine); };
  }
  return { model, host, engine };
}

/** A campaign bound before narrative integration (1.3.x): no Persona profile, legacy hooks and 关注 lines. */
export function legacyCampaign(x: { engine: { campaign(): any } }) {
  delete x.engine.campaign()!.integration;
}

/** Deferred promise for race tests. */
export function deferred<T = void>() {
  let resolve!: (v: T) => void;
  const p = new Promise<T>((r) => (resolve = r));
  return { promise: p, resolve };
}

/** Helper to build an evaluator occurrence patch. */
export function occ(ref: string, title: string, quote: string, extra: any = {}) {
  return { ref, title, account: extra.account || title, actors: extra.actors || [], affected: extra.affected || [], locations: extra.locations || [], time: extra.time ?? null, causes: extra.causes || [], quote, pack_event_id: extra.pack_event_id ?? null, disposition: extra.disposition ?? null, ref_phrases: extra.ref_phrases || [], ...(extra.continues !== undefined ? { continues: extra.continues } : {}), visibility: extra.visibility || 'public', knowers: extra.knowers || [], origin: extra.origin || 'gm' };
}
