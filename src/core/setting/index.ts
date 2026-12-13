// 设定 (the setting in play): the module's public face. The rest of Canon Engine reaches it only through this.
//   read — which nodes of the setting graph a turn's texts name, and the part of the graph around them for the game
//          master and the reviewer (no model call)
//   panel — the inspector's view of what the last replies were given
export { DEFAULT_SETTING_READ, NAMED_MAX, NO_READ, inPlayAfter, namedNow, settingInPlay, type Carried, type SettingRead, type SettingReadSettings } from './read';
export { settingReadsView, type SettingReadView } from './panel';
