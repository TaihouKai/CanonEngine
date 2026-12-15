// 设定 (the setting in play): the module's public face. The rest of Canon Engine reaches it only through this.
//   read — which nodes of the setting graph a turn's texts name, and the part of the graph around them for the game
//          master and the reviewer (code)
//   touch — what the player's message means of the setting without naming it (one model call, kept with the message)
//   panel — the inspector's view of what the last replies were given
export { DEFAULT_SETTING_READ, FIGHTS_OFFERED, NO_READ, inPlayAfter, namedNow, settingInPlay, type Carried, type SettingRead, type SettingReadSettings } from './read';
export { touchedByMessage, type Touched } from './touch';
export { settingReadsView, type SettingReadView } from './panel';
