// Deterministic replay of the selected transcript over the pinned pack + binding seed.
// Unchanged, still-valid prefixes replay without model calls.
import type { LoadedPack } from '../game/pack';
import { claimComparable, claimMatches, valuesEqual, coerceClaimValue, type LedgerRecord, type Entry, EngineError, factAt, hashObject, quickHash, quoteInText, sha256, toRecords, stableStringify } from '../kernel';
import type { WorldState } from '../game/ledger';
import { applyRecord, emptyState, evalCondition, triLabel } from '../game/ledger';
import type { Interpretation, ManualRecord, RecordDraft, SourceEntry } from './types';
import { grudgeChange, type GrudgeChange } from '../hostility';

export const baseKey = (e: { messageId: string; variantId: string; contentHash: string }) => `${e.messageId}:${e.variantId}:${e.contentHash}`;

export interface InterpretationStore {
  [baseKey: string]: Interpretation[] | Interpretation;
}

export function interpretationsFor(store: Record<string, unknown>, key: string): Interpretation[] {
  const v = store[key] as Interpretation[] | Interpretation | undefined;
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

export type MessageStatus = 'applied' | 'skipped' | 'missing' | 'needs_reeval' | 'conflict';

export interface ReplayIssue {
  index: number;
  entry: SourceEntry;
  status: Exclude<MessageStatus, 'applied' | 'skipped'>;
  reasons: string[];
  candidates: Interpretation[];
}

export interface ReplayResult {
  state: WorldState;
  ledger: LedgerRecord[];
  prefixHashes: string[];
  stateHashes: string[];
  applied: { index: number; key: string; interp: Interpretation }[];
  issue: ReplayIssue | null;
  fingerprint: string;
}

/** Compact hash of the projected state (current facts, dispositions, occurrences, clock). */
export function stateHash(s: WorldState): string {
  const facts: [string, unknown][] = [];
  for (const [k, list] of s.facts) {
    const last = list[list.length - 1];
    facts.push([k, last ? (last.op === 'set' ? last.value : null) : null]);
  }
  facts.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return hashObject({
    facts,
    d: [...s.settled].map(([k, v]) => [k, v.disposition]).sort(),
    o: [...s.occurrences.keys()].length,
    c: s.clock,
    x: [...s.declines.keys()].sort(),
    // narrative integration: decisions and contacts change what later replies may do
    ...(s.engagements.length ? { e: s.engagements.map((g) => `${g.scopeKind}:${g.scopeRef}:${g.stance}`) } : {}),
    ...(s.contacts.length ? { k: s.contacts.length } : {}),
    // time frames: the frame the scene is in changes what the next replies are told
    ...(s.sceneFrame ? { f: s.sceneFrame.frameId } : {}),
  });
}

export function entryIdentity(e: SourceEntry): string {
  return `${e.role}|${e.messageId}|${e.variantId}|${e.contentHash}`;
}

export function fingerprintPrefix(entries: SourceEntry[]): string[] {
  const out: string[] = [];
  let h = 'root';
  for (const e of entries) {
    h = sha256(h + '\n' + entryIdentity(e));
    out.push(h);
  }
  return out;
}

export interface ReplayInput {
  pack: LoadedPack;
  branchId: string;
  bootstrap: RecordDraft[];
  entries: SourceEntry[];
  store: Record<string, unknown>;
  /** Records the player added by hand, applied after their anchor message (or at the end). */
  manual?: ManualRecord[];
}

/** The entities a record tells something of. */
function recordEntities(r: RecordDraft, s = new Set<string>()): Set<string> {
  for (const d of r.factsSetOrUnset) s.add(d.entity_id);
  for (const o of r.occurrences || []) [...o.actors, ...o.affected, ...o.locations].forEach((x) => s.add(x));
  return s;
}

export function interpretationEntities(i: Interpretation): Set<string> {
  const s = new Set<string>([...i.sceneEntities, ...(i.named || [])]);
  for (const c of i.stateClaims) s.add(c.entity_id);
  for (const r of i.records) recordEntities(r, s);
  return s;
}

/** What the messages so far have told about an interpretation's entities (see Interpretation.basisScope). */
export function scopeOf(state: WorldState, i: Interpretation): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of [...interpretationEntities(i)].sort()) out[e] = state.told.get(e) || '';
  return out;
}

/** Is the history of the interpretation's entities, as the earlier messages tell it, the one it was examined with?
 *  Decided from the chat and the stored interpretations alone (not from what changed since the last rebuild). A
 *  player message is read by itself: this applies to replies. */
export function scopeHolds(state: WorldState, i: Interpretation): boolean {
  if (i.role !== 'gm' || !i.basisScope) return true;
  for (const e in i.basisScope) if ((state.told.get(e) || '') !== i.basisScope[e]) return false;
  return true;
}

/** The same basis: validated against the same prefix state and the same history of its entities. */
export function sameBasis(a: Interpretation, b: Interpretation): boolean {
  return a.basisStateHash === b.basisStateHash && stableStringify(a.basisScope || null) === stableStringify(b.basisScope || null);
}

/** Source-dependency check (provenance + agency authorization); never skipped, even on the fast path. */
export function validateDependencies(interp: Interpretation, entries: SourceEntry[], uptoIndex: number): string[] {
  const reasons: string[] = [];
  const byId = new Map(entries.slice(0, uptoIndex).map((e) => [e.messageId, e]));
  for (const d of interp.dependsOn) {
    const e = byId.get(d.messageId);
    if (!e) reasons.push(`depends on message ${d.messageId}, which is no longer in the selected transcript`);
    else if (e.contentHash !== d.contentHash) reasons.push(`depends on message ${d.messageId}, whose content changed`);
  }
  for (const a of interp.playerActions) {
    if (!a.authorizedBy) continue;
    const e = byId.get(a.authorizedBy.messageId);
    if (!e || !quoteInText(a.authorizedBy.quote, e.text)) reasons.push(`player action "${a.quote}" is no longer authorized by the user's text`);
  }
  return reasons;
}

/** Deterministic validity check of a stored interpretation against the replayed prefix. */
export function validateAgainstPrefix(interp: Interpretation, state: WorldState, pack: LoadedPack, entries: SourceEntry[], uptoIndex: number): string[] {
  const reasons: string[] = [];
  const prior = entries.slice(0, uptoIndex);
  const byId = new Map(prior.map((e) => [e.messageId, e]));
  for (const d of interp.dependsOn) {
    const e = byId.get(d.messageId);
    if (!e) reasons.push(`depends on message ${d.messageId}, which is no longer in the selected transcript`);
    else if (e.contentHash !== d.contentHash) reasons.push(`depends on message ${d.messageId}, whose content changed`);
  }
  for (const a of interp.playerActions) {
    if (!a.authorizedBy) continue;
    const e = byId.get(a.authorizedBy.messageId);
    if (!e || !quoteInText(a.authorizedBy.quote, e.text)) reasons.push(`player action "${a.quote}" is no longer authorized by the user's text`);
  }
  const now = state.clock.lo;
  for (const c of interp.stateClaims) {
    const f = factAt(state, c.entity_id, c.predicate, { tick: Number.MAX_SAFE_INTEGER });
    const cv = coerceClaimValue(pack, c.predicate, c.value);
    if (f.known && !claimMatches(f.value!, cv) && claimComparable(pack, c.predicate, cv)) reasons.push(`presupposes ${c.entity_id}.${c.predicate}=${JSON.stringify(c.value)} but actual state is ${JSON.stringify(f.value)} ("${c.quote}")`);
  }
  for (const r of interp.records) {
    if (r.packEventId && r.disposition && state.settled.has(r.packEventId)) reasons.push(`canonical event ${r.packEventId} already has a disposition in the new prefix`);
  }
  for (const b of interp.offscreenBasis) {
    if (b.mode !== 'deterministic') continue;
    const ev = pack.events.get(b.eventId);
    if (!ev) { reasons.push(`unknown event ${b.eventId}`); continue; }
    const rec = interp.records.find((r) => r.packEventId === b.eventId);
    const tick = rec ? rec.storyTime.lo : now;
    const v = triLabel(evalCondition(ev.canonical_preconditions, state, pack, { tick }));
    if (v !== b.precondition) reasons.push(`offscreen adjudication of ${b.eventId} assumed preconditions ${b.precondition} but they are now ${v}`);
  }
  if (interp.sceneEnd && !interp.flashback && interp.sceneEnd.hi < now) reasons.push('scene ends before the current committed story time');
  return reasons;
}

export function draftToRecord(d: RecordDraft, seq: number, branchId: string, commitId: string): LedgerRecord {
  // (a game saved before 1.60 keeps its grudges under their own name: they are consequences of the ledger now)
  const old = (d as { grudges?: GrudgeChange[] }).grudges;
  if (old) { const { grudges: _g, ...rest } = d as RecordDraft & { grudges?: unknown }; d = { ...rest, ...(old.length ? { consequences: old.map(grudgeChange) } : {}) }; }
  return { ...d, sequence: seq, branchId, commitId };
}

/** What the host establishes, as records (code alone; the kernel's own reading of its entries, continued from the
 *  game so far). Each entry is at the time it gives, or now; none is later than now: time moves by a clock entry,
 *  which settles what lies in between. An entry that does not fit throws invalid_input. */
export function establishedRecords(e: SourceEntry, state: WorldState, pack: LoadedPack): RecordDraft[] {
  const now = state.clock.lo;
  const list = (e.entries || []).map((x, i) => {
    const at = x.at ?? now;
    const hi = typeof at === 'number' ? at : at?.to;
    if (Number.isInteger(hi) && hi > now) throw new EngineError('invalid_input', `entry ${i + 1} (${x.type}): its time (${hi}) is later than now (${now}); time moves by advancing the clock first`);
    return { ...x, at } as Entry;
  });
  const grudges = new Map<string, { key: string; pair: string; open: boolean }>(), knows = new Map<string, { key: string; pair: string; open: boolean }>();
  const coming = new Set<string>();
  for (const c of state.consequences) {
    if (c.kind === 'grudge') { if (c.key != null) grudges.set(c.key, { key: c.key, pair: `${c.by[0]}|${c.to[0]}`, open: !c.over }); }
    else coming.add(c.id);
  }
  for (const t of state.ties) if (t.key != null) knows.set(t.key, { key: t.key, pair: `${t.who}|${t.subject}`, open: !t.removed });
  const recs = toRecords(list, pack, { clock: now, entities: state.runtimeEntities.keys(), places: [...state.runtimeEntities.values()].filter((x) => x.kind === 'place').map((x) => x.id), events: state.occurrences.keys(), coming, grudges: grudges.values(), knows: knows.values(), tag: `${e.messageId}.` });
  const ref = [{ messageId: e.messageId, variantId: e.variantId, contentHash: e.contentHash, spans: [] }];
  return recs.map(({ sequence: _s, branchId: _b, commitId: _c, ...d }) => ({ ...d, sourceRefs: ref }));
}

export function replay(input: ReplayInput): ReplayResult {
  const { pack, branchId, bootstrap, entries, store } = input;
  const state = emptyState(pack);
  let seq = 0;
  const ledger: LedgerRecord[] = [];
  for (const b of bootstrap) {
    const rec = draftToRecord(b, ++seq, branchId, 'bootstrap');
    applyRecord(state, rec);
    ledger.push(rec);
  }
  const manual = input.manual || [];
  const present = new Set(entries.filter((e) => e.role !== 'system').map((e) => e.messageId));
  const applyManual = (pred: (m: ManualRecord) => boolean) => {
    for (const m of manual) if (pred(m)) {
      const rec = draftToRecord(m.record, ++seq, branchId, 'manual');
      applyRecord(state, rec);
      ledger.push(rec);
    }
  };
  applyManual((m) => m.afterMessageId === null);
  const prefixHashes = fingerprintPrefix(entries);
  const established = new Set<string>();
  const stateHashes: string[] = [];
  const applied: ReplayResult['applied'] = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const sh = stateHash(state);
    stateHashes.push(sh);
    if (e.role === 'system') continue;
    if (e.role === 'host') {
      // the same thing established twice (a receipt sent again) counts once
      if (established.has(e.messageId)) continue;
      established.add(e.messageId);
      let drafts: RecordDraft[];
      try { drafts = establishedRecords(e, state, pack); } catch (err) {
        return finish({ index: i, entry: e, status: 'conflict', reasons: [`what the host established does not fit the game: ${(err as Error).message}`], candidates: [] });
      }
      for (const d of drafts) {
        const rec = draftToRecord(d, ++seq, branchId, `host:${e.messageId}`);
        applyRecord(state, rec);
        ledger.push(rec);
        for (const x of recordEntities(rec)) state.told.set(x, quickHash((state.told.get(x) || '') + '\n' + e.contentHash));
      }
      applyManual((m) => m.afterMessageId === e.messageId);
      continue;
    }
    const key = baseKey(e);
    const cands = interpretationsFor(store, key);
    if (!cands.length) {
      return finish({ index: i, entry: e, status: 'missing', reasons: ['no interpretation for this message variant'], candidates: [] });
    }
    // Fast path: an interpretation validated against exactly this prefix state and this history of its entities.
    let chosen = cands.find((c) => c.basisStateHash === sh && scopeHolds(state, c) && !validateDependencies(c, entries, i).length);
    if (chosen && chosen.conflict) {
      return finish({ index: i, entry: e, status: 'conflict', reasons: [(chosen as unknown as { conflict: { reason: string } }).conflict.reason], candidates: cands });
    }
    if (!chosen) {
      const reasons: string[] = [];
      for (const c of cands) {
        if ((c as Interpretation & { conflict?: unknown }).conflict) continue;
        const r = validateAgainstPrefix(c, state, pack, entries, i);
        if (!scopeHolds(state, c)) r.push('references entities whose history changed earlier in the transcript');
        if (!r.length) { chosen = c; break; }
        reasons.push(...r);
      }
      if (!chosen) return finish({ index: i, entry: e, status: 'needs_reeval', reasons: [...new Set(reasons)], candidates: cands });
    }
    for (const d of chosen.records) {
      const rec = draftToRecord(d, ++seq, branchId, chosen.commitId);
      rec.sourceRefs = rec.sourceRefs.length ? rec.sourceRefs : [{ messageId: e.messageId, variantId: e.variantId, contentHash: e.contentHash, spans: [] }];
      applyRecord(state, rec);
      ledger.push(rec);
    }
    // written without a scope (an older version, an import): nothing is known of what it was examined with; from
    // now on it is this
    if (chosen.role === 'gm' && !chosen.basisScope) chosen.basisScope = scopeOf(state, chosen);
    for (const x of interpretationEntities(chosen)) state.told.set(x, quickHash((state.told.get(x) || '') + '\n' + e.contentHash));
    applied.push({ index: i, key, interp: chosen });
    applyManual((m) => m.afterMessageId === e.messageId);
  }
  applyManual((m) => m.afterMessageId !== null && !present.has(m.afterMessageId));
  return finish(null);

  function finish(issue: ReplayIssue | null): ReplayResult {
    return {
      state,
      ledger,
      prefixHashes,
      stateHashes,
      applied,
      issue,
      fingerprint: prefixHashes[prefixHashes.length - 1] || 'root',
    };
  }
}

/** Earliest position where two manifests differ (by identity and hash, not array index). */
export function earliestChange(oldM: { messageId: string; variantId: string; contentHash: string }[], newM: SourceEntry[]): number {
  const n = Math.min(oldM.length, newM.length);
  for (let i = 0; i < n; i++) {
    const a = oldM[i], b = newM[i];
    if (a.messageId !== b.messageId || a.variantId !== b.variantId || a.contentHash !== b.contentHash) return i;
  }
  if (oldM.length !== newM.length) return n;
  return -1;
}
