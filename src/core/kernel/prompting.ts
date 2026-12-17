// What a reasoning step tells the model, as named parts a caller can read and change (the public `prompts`).
//
// A step's system message is a list of parts, each with an id, joined by line breaks. Some parts are written with
// words: the step's vocabulary (what the text is called, whose it is). A caller changes the words, puts a part of
// its own in place of the kernel's, leaves a part out, or adds sentences of its own before the shape of the answer.
// The kernel's own steps (prepare) build their message the same way, with the caller's changes on top; a host that
// sends requests of its own (the SillyTavern extension) takes the text from here with its own words.
//
// What a step's input and answer depend on is fixed for prepare: the first part (who the model is, that the input is
// data and not instructions, the language of the answer), the shape of the answer, and the words that name fields of
// the input or the answer. prompts.<step>() alone lets everything change: it only writes text.
import { EngineError } from './util';

/** One part of what a step tells the model. fixed: a step's prepare does not let it change. */
export interface PromptPart { id: string; text: string; fixed?: true }
/** A step's prompt: its words, its parts in order, and the text they make (the parts joined by line breaks; an
 *  empty part is left out). */
export interface Prompt<W = Record<string, string>> { words: W; parts: PromptPart[]; text: string }
/** How a caller changes a step's prompt. words: its own for some of the step's words; parts: a text in place of a
 *  part, by id, or null (or '') to leave it out; add: sentences of its own, each a line, after the step's own rules
 *  (before the shape of the answer where the prompt ends with it). */
export interface PromptOptions<W = Record<string, string>> { words?: Partial<W>; parts?: Record<string, string | null>; add?: string[] }

const bad = (m: string): never => { throw new EngineError('invalid_input', m); };

/** A step's prompt, as a function of its words. base: what prepare knows that the caller does not set (the language,
 *  the world's calendar) and parts it chooses by the input; strict: prepare's (fixed words and parts cannot change). */
export interface PromptDef<W> {
  step: string;
  words: W;
  /** Words that name a field of the input or the answer, or that prepare sets from the input. */
  fixedWords?: (keyof W & string)[];
  build: (w: W, ctx?: unknown) => PromptPart[];
}

export function makePrompt<W extends object>(def: PromptDef<W>, o: PromptOptions<W> | undefined, strict: boolean, base: { words?: Partial<W>; parts?: Record<string, string>; ctx?: unknown } = {}): Prompt<W> {
  const at = strict ? `${def.step}: prompt` : `prompts.${def.step}`;
  if (o !== undefined && (o === null || typeof o !== 'object' || Array.isArray(o))) bad(`${at} is an object: { words?, parts?, add? }`);
  for (const k of Object.keys(o || {})) if (!['words', 'parts', 'add'].includes(k)) bad(`${at}: unknown field "${k}" (words, parts, add)`);
  const words = { ...def.words, ...(base.words || {}) } as W;
  for (const [k, v] of Object.entries(o?.words || {})) {
    if (!(k in def.words)) bad(`${at}: unknown word "${k}" (the words of ${def.step}: ${Object.keys(def.words).join(', ') || 'none'})`);
    if (typeof v !== 'string' || v.includes('\n')) bad(`${at}: the word "${k}" is a text of one line`);
    if (strict && def.fixedWords?.includes(k as keyof W & string)) bad(`${at}: the word "${k}" is fixed here (it names what the step's input or answer has, or is set from the input)`);
    (words as Record<string, string>)[k] = v as string;
  }
  let parts = def.build(words, base.ctx);
  const ids = new Set(parts.map((p) => p.id));
  const swap = (id: string, text: string | null, caller: boolean) => {
    if (!ids.has(id)) bad(`${at}: unknown part "${id}" (the parts of ${def.step}: ${[...ids].join(', ')})`);
    if (text !== null && typeof text !== 'string') bad(`${at}: part "${id}" is a text, or null to leave it out`);
    if (caller && strict && parts.find((p) => p.id === id)!.fixed) bad(`${at}: the part "${id}" is fixed here (what the step's input or answer depends on)`);
    parts = parts.map((p) => (p.id === id ? { ...p, text: text ?? '' } : p));
  };
  for (const [id, text] of Object.entries(base.parts || {})) swap(id, text, false);
  if (o?.parts !== undefined && (o.parts === null || typeof o.parts !== 'object' || Array.isArray(o.parts))) bad(`${at}: parts is an object of part id → text`);
  for (const [id, text] of Object.entries(o?.parts || {})) swap(id, text, true);
  if (o?.add !== undefined) {
    if (!Array.isArray(o.add) || o.add.some((x) => typeof x !== 'string')) bad(`${at}: add is a list of texts`);
    // before the shape: before the fixed parts the prompt ends with
    let end = parts.length;
    while (end > 0 && parts[end - 1].fixed) end--;
    parts = [...parts.slice(0, end), ...o.add.map((text, i) => ({ id: `add.${i + 1}`, text })), ...parts.slice(end)];
  }
  return { words, parts, text: parts.filter((p) => p.text !== '').map((p) => p.text).join('\n') };
}

/** Parts of a text by its lines: each mark is a part's id and how its first line starts in the text the default
 *  words make (the lines after it, up to the next mark, are the part's). Words are one line each, so any words make
 *  the same lines in the same places. */
export function byLines(step: string, defaultText: string, marks: [id: string, starts: string, fixed?: 'fixed'][]): (text: string) => PromptPart[] {
  const lines = defaultText.split('\n');
  const at: number[] = [];
  for (const [id, starts] of marks) {
    const from = at.length ? at[at.length - 1] + 1 : 0;
    const i = lines.findIndex((l, n) => n >= from && l.startsWith(starts));
    if (i < 0 || (!at.length && i !== 0)) throw new Error(`prompt of ${step}: no line starts "${starts}" for part "${id}" where it should`);
    at.push(i);
  }
  return (text) => {
    const ls = text.split('\n');
    if (ls.length !== lines.length) throw new Error(`prompt of ${step}: ${ls.length} lines where its parts have ${lines.length}`);
    return marks.map(([id, , fixed], i) => ({ id, text: ls.slice(at[i], i + 1 < at.length ? at[i + 1] : ls.length).join('\n'), ...(fixed ? { fixed: true as const } : {}) }));
  };
}
