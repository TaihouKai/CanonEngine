// 设定: what the model is told when it says what of the setting a text of the story brings into play (setting_touch).
// runtime/prompts.ts puts it into that task's prompt.
import { HOLDER_TASK, MEANT_TASK, TOUCH_WORDS, touchTask } from '../kernel';

/** setting_touch: the entries of the setting a text brings into play without naming them. The player's message and
 *  the reply are read with the same words, so that both requests start alike (one cached start for both). */
export const SETTING_TOUCH_TASK = touchTask(TOUCH_WORDS);

/** setting_holder: whether an ability a text is said to show is the doer's, or an ordinary act that resembles it. */
export const SETTING_HOLDER_TASK = HOLDER_TASK;
/** setting_meant: whether a name that stands in a text is meant there, or only reads like the entry's name. */
export const SETTING_MEANT_TASK = MEANT_TASK;
