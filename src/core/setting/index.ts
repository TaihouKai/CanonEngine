// 设定 (the setting in play): the module's public face. The rest of Canon Engine reaches it only through this.
//   read — which nodes of the setting graph a turn's texts name, and the part of the graph around them for the game
//          master and the reviewer (no model call)
export { DEFAULT_SETTING_READ, NAMED_MAX, namedNow, settingInPlay, type SettingRead, type SettingReadSettings } from './read';
