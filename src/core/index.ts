// Canon Engine core: the engine without any host. A host (src/hosts/sillytavern; any other program) implements
// HostPort and ModelPort and uses only what this file exports; scripts/check-boundary.mjs keeps it so. Built on its
// own as dist/canon-core.mjs.

// the engine and what a host gives it
export { CanonEngine, DEFAULT_SETTINGS, labelForError, formatUsd, joinContinuation, type EngineSettings, type CopilotProposal, type CopilotView } from './runtime/engine';
export { COPILOT_GUIDE_EN, COPILOT_GUIDE_ZH } from './copilot';
export type { HostPort, Persona, PublishRequest, LorePort, SceneTrackerPort, SceneTrackerStatus } from './runtime/host';
export { TASK_TAG, isTransient, type ChatMsg, type DraftRequest, type ModelPort, type TaskName, type TokenUsage, type DraftInfo } from './runtime/model';
export { ENGINE_RELEASE, type CampaignData, type Interpretation, type OpType, type SourceEntry } from './runtime/types';
export type { LoreEntry } from './runtime/lore';
export { textHash, type WorldAddition, type WorldOverride } from './runtime/worldset';
export { VOICE_KINDS, playerVoice } from './runtime/voice';
export { storyOnly } from './runtime/ooc';
export { GM_PROMPT_EN, GM_PROMPT_ZH } from './runtime/gm-prompt';
export { RecordHost, type RecordHostOptions } from './runtime/record-host';
export { chatCompletions, draftMessages, storyText, type Complete, type Completion, type Connection as ModelConnection } from './runtime/chat-model';
export { createGame, type Game, type GameOptions } from './runtime/api';
export { parseLeapTime } from './runtime/leap';
export { interpretationsFor, baseKey } from './runtime/replay';
export { membershipView, natureView, type MembershipView, type NatureViewData } from './runtime/views';

// history packs and the world
export { composePack, settingOnlyProblems, type ComposeResult } from './game/compose';
export { validatePackText, lintPack, type LoadedPack, type LintIssue, type PackValidationResult } from './game/pack';
export { buildBootstrap } from './game/schedule';
export { reduce, type WorldState } from './game/ledger';
export { GameIndex } from './game/game-index';
export { WorldIndex, walkSetting, settingNodes, linksOf } from './kernel';
export { settingInPlay } from './setting';
export { aspectReader, aspectWritten, ASPECTS, type Ability, type Aspects, type AspectKey, type SettingLink, type Fighting } from './kernel';
export { formatTick, fromTick, parseTickLabel, parseDateLabel, parseOriginLabel } from './kernel';
export { newId, sha256, deepClone, EngineError } from './kernel';
export type { LedgerRecord } from './kernel';

// the interface pieces any host can show: the timeline window, the inspector, the texts
export { GraphPanel, packGraph, currentGraph } from './ui/graph';
export { timelineData } from './ui/timeline';
export { createInspector } from './ui/inspector';
export { t, setLang, getLang } from './ui/i18n';
