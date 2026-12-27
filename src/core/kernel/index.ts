// The general engine as the rest of this repository uses it: its public interface (api.ts, what dist/canon-kernel is
// built from) and the building blocks a module built on the engine needs (the game layer extends the kernel's state
// and index; the session formats times and values the kernel's way). Nothing outside src/core/kernel imports a file
// of it other than this one (scripts/check-boundary.mjs), so this list is what the kernel owes the code above it:
// a name is added here on purpose, and one nothing uses any more is taken out.
export * from './api';
export { toRecords } from './entries';
export { DELIBERATION_TEXT, MIND_FIELDS, mindOf } from './reasoning';
export type { DrawOption } from './reasoning';
export { arrange, type Commitment, type Stretch, type Whereabouts } from './arranging';
export { relationChanges, relationsRule } from './relating';
export { lastsRule } from './lasting';
export { checkClaim, claimsRule } from './claims';
export { whoIsNew } from './newcomers';
export { setDifference } from './reducer';
export { cleanUntil, judgeTurn, type JudgeKeys, type JudgeOut, type RulingCore, type RulingExchange, type StatedOutcome } from './judging';
export { applyCombat, settingNodes, emptyCombatState, fightNow, heldBy, holderOf, knowsNode, linksOf, statusesOf, styleOf, tiesOf, walkSetting, PRECEDENTS_EACH,
  type CombatState, type ComingHolder, type LinkNow, type Replayed, type StatusNow, type Style, type Walk, type WalkedNode } from './confrontation';
export { PERCEIVE_KINDS, UNKNOWN } from './types';
export type * from './types';
export { EngineError, deepClone, extractJson, hashObject, newId, quickHash, quoteInText, sha256, stableStringify, uniq } from './util';
export { claimComparable, claimMatches, coerceClaimValue, normalizeName, normalizeValue, pairKey, valuesEqual } from './values';
export { DAY, agoLabel, formatStoryTime, formatTick, fromTick, occurrenceTime, parseDateLabel, parseOriginLabel, parseTickLabel, toTick, type Calendar, dayNamed, daysAhead, weekdayOf } from './time';
export { MAIN_FRAME, conversionText, frameName, indexFrames, localTime, parseLocal } from './frames';
export type { FrameIndex } from './frames';
export { ASPECTS, aspectReader, aspectWritten, holdsNow, lintAspects } from './aspects';
export type { Ability, AspectKey, Aspects, Fighting, SettingLink } from './aspects';
export { indexSetting, lintSetting } from './setting-graph';
export { NO_READ, inPlayAfter, namedNow, readSetting, type Carried, type SettingRead } from './setting-read';
export type { SettingIndex } from './setting-graph';
export { indexWorld } from './world';
export type { World } from './world';
export { applyChange, deltaText } from './delta';
export { NAMED_KINDS, bindingFrom, describes } from './names';
export { type TimeEvidence, checkTimeEvidence, evidenceLine, settleSceneEnd, timeRule, DAYS_AHEAD_WORDS } from './timing';
export { ADDRESS_USES, addressLine, cleanAddress, cleanForms, cleanViews } from './address';
export { HOLDER, applyKernel, emptyKernelState, factAt, settle } from './reducer';
export type { Checkpoint, KernelState, RelationEntry, Settled, TieEntry } from './reducer';
export { comingAt, grudgeId, grudgesNow, outcomesAt, tellingsAt } from './consequences';
export type { Grudge } from './consequences';
export { WorldIndex } from './world-query';
export { KERNEL_GRANTS, KERNEL_POLICY, confine, isPublic, knowsEvent, partiesOf, projectRecords, shownTo, widest } from './knowing';
export type { FieldPolicy, Reach, ViewContext, Viewing, WritePolicy } from './knowing';
export type { EntityStateView, HistoryRecordView, RelationBody } from './world-query';
export { type FillOut, fillTurn } from './filling';
export { type IdentifyOut, identifyTurn, thingCandidates, whoCandidates } from './identifying';
export { type HolderOut, type MeantOut, type TouchOut, HOLDER_ROOM, MEANT_ROOM, holderKnown, holderTurns, holderVerdict, joinTouched, meantTurns, settleHolders, settleMeant, touchPassages, touchRoom, touchTurn } from './setting-touch';
