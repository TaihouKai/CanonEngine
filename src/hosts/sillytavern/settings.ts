// The extension's settings: the engine's own and the host's (stored together in SillyTavern's extension settings).
import { DEFAULT_SETTINGS, type EngineSettings } from '../../core';

export interface StSettings extends EngineSettings {
  inspectorOpen: boolean;
  /** The main-branch commit the "not a release" warning was last shown for (channel.ts). */
  mainWarnedCommit?: string;
  uiLang?: string;
  /** Canon reads Persona Library's core text without its Additional Sections (the GM still gets everything). */
  ignorePersonaSections: boolean;
  /** When a reply finishes while the tab is in the background: system notification (where allowed), tab title mark. */
  notifyDone: boolean;
  /** ...and a short chime. */
  notifySound: boolean;
  /** Sampling temperature for internal structured tasks (not the GM's story replies). */
  taskTemperature: number;
  /** Connection profile id for internal analysis tasks; '' = the chat's own connection. */
  taskProfileId: string;
  /** Extra request-body parameters (YAML, as in SillyTavern's "Include Body Parameters") for analysis-profile requests. */
  taskExtraBody: string;
  /** Backup connection profile for analysis tasks the main one blocks or refuses ('' = none), and its extra body. */
  taskBackupProfileId: string;
  taskBackupExtraBody: string;
  /** Canon never reads the chat's first message when it is the character's (a greeting): not when the pack is bound,
   *  not later. The story model still sees it. */
  ignoreFirstMessage: boolean;
  /** Connection profile for 角色盘算 ('' = the analysis connection). */
  mindProfileId: string;
  /** Connection profile for the copilot ('' = the analysis connection). */
  copilotProfileId: string;
  /** 润色: the accepted reply is rewritten before it is shown, by the connection profile chosen, following the
   *  player's own instructions. Wording only: nothing is read from the rewritten text and it is not checked. It
   *  may take several rounds, each with its own instructions and each rewriting what the round before it wrote:
   *  `polishRounds` says how many, `polishPrompts` holds their instructions in order (what was written for a round
   *  beyond the count is kept, for when the count goes up again). */
  polishEnabled: boolean;
  /** The switch in the inspector's header, off until turned on: 润色 runs only with this and `polishEnabled` both on
   *  (the setting says it is set up and wanted; the switch turns it on and off while playing). */
  polishOn: boolean;
  polishProfileId: string;
  /** Whether a polishing request takes the sampling of the preset the connection profile names (temperature,
   *  penalties, top p, the preset's extra body…). Off, it carries the passage and a length limit only, and the
   *  server's own settings decide (a local model started with its own sampling keeps it). */
  polishUsePreset: boolean;
  polishRounds: number;
  polishPrompts: string[];
}

/** The most rounds of 润色 the settings offer. */
export const POLISH_ROUNDS_MAX = 10;

/** How many rounds of 润色 are set: a whole number from 1 to the most offered. */
export function polishRounds(s: { polishRounds?: unknown }): number {
  const n = Math.floor(Number(s.polishRounds));
  return Number.isFinite(n) ? Math.min(POLISH_ROUNDS_MAX, Math.max(1, n)) : 1;
}

/** The instructions of each round set, in order ('' = that round has none and is passed over). */
export function polishPrompts(s: { polishRounds?: unknown; polishPrompts?: unknown }): string[] {
  const all = Array.isArray(s.polishPrompts) ? s.polishPrompts : [];
  return Array.from({ length: polishRounds(s) }, (_, i) => String(all[i] ?? '').trim());
}

export const ST_DEFAULTS: StSettings = {
  ...DEFAULT_SETTINGS, inspectorOpen: false, ignorePersonaSections: false, notifyDone: true, notifySound: true, taskTemperature: 0.2,
  taskProfileId: '', taskExtraBody: '', taskBackupProfileId: '', taskBackupExtraBody: '', ignoreFirstMessage: false, mindProfileId: '', copilotProfileId: '',
  polishEnabled: false, polishOn: false, polishProfileId: '', polishUsePreset: false, polishRounds: 1, polishPrompts: [''],
};

/** Settings saved by earlier versions under other names. */
export function migrateSettings(s: Record<string, unknown>): void {
  // 1.30: the scene tracker (Horae) settings are the engine's generic tracker settings
  if ('followHoraeTime' in s) { if (!('followTrackerTime' in s)) s.followTrackerTime = s.followHoraeTime; delete s.followHoraeTime; }
  if ('horaeWaitMs' in s) { if (!('trackerWaitMs' in s)) s.trackerWaitMs = s.horaeWaitMs; delete s.horaeWaitMs; }
  // 1.91: 润色 has rounds, each with its own instructions; the one set of instructions of 1.90 is the first round's
  if ('polishPrompt' in s) { if (!Array.isArray(s.polishPrompts) || !s.polishPrompts.some((x) => String(x || '').trim())) s.polishPrompts = [String(s.polishPrompt || '')]; delete s.polishPrompt; }
}
