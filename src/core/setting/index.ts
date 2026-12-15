// 设定 (the setting in play): the module's public face. The rest of Canon Engine reaches it only through this.
//   read — which nodes of the setting graph a turn's texts name, and the part of the graph around them for the game
//          master and the reviewer (code)
//   touch — what a text of the story means of the setting without naming it, and which of its names are only words
//           there (one model call for the player's message, kept with it; one for the reply)
//   panel — the inspector's view of what the last replies were given
export { DEFAULT_SETTING_READ, FIGHTS_OFFERED, NO_READ, inPlayAfter, namedNow, settingInPlay, type Carried, type SettingRead, type SettingReadSettings } from './read';
export { inText, touchedByText, type TouchRead, type Touched } from './touch';
export { settingReadsView, type SettingReadView } from './panel';
