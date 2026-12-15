// 设定: what the model is told when it says what of the setting the player's message brings into play (setting_touch).
// runtime/prompts.ts puts it into that task's prompt.
import { touchTask } from '../kernel';

/** setting_touch: the entries of the setting the player's message brings into play without naming them. */
export const SETTING_TOUCH_TASK = touchTask({ Msg: "The player's message", msg: 'the message' });
