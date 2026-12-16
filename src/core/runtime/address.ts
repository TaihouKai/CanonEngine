// 称呼 in a reply, put right in place. User: the GM often gets wrong how people address each other; and a wrong form is
// one word, so it is replaced where it stands instead of the reply being written again.
//
// The review of a reply was to report it (a rule among thirty) and never did (measured: 0 of 8 seeded replies, also
// with a request that had only people's speech to look at). What reads it is a request that has nothing else to do and
// is not told the answer: it lists what one person calls another, place by place, and code compares with the forms on
// record. Told the recorded form, a model confirms it: it attached 「姐姐大人」 to sentences that said 「御坂学姐」.
// Two requests, each one question (user: no merged requests):
//   address_uses — for each pair with a form used always: what the one calls the other in the text;
//   address_said — for each recorded form that stands in the text: who says it.
import { type Id, quoteInText, uniq } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { callStructured, type ModelPort } from './model';
import { PROMPTS } from './prompts';

/** How one person addresses another, as the relation between them has it now. */
export interface AddressPair { by: Id; to: Id; forms: { term: string; use: 'always' | 'usually' | 'sometimes' }[] }
export interface UsesOut { uses: { by: string; to: string; term: string; quote: string }[] }
export interface SaidOut { said: { term: string; of: string; by: string; quote: string }[] }
export interface AddressFix { text: string; fixes: string[]; notes: string[] }

/** The forms of address in force among these people (a relation that ended has none). */
export function addressPairs(index: GameIndex, people: Id[]): AddressPair[] {
  const out: AddressPair[] = [];
  const ids = uniq(people).filter((id) => index.entityKind(id) === 'person');
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    const rel = index.relationNow(a, b);
    if (!rel || rel.ended) return;
    for (const v of rel.views) if (v.address?.length) out.push({ by: v.who, to: rel.people.find((x) => x !== v.who)!, forms: v.address.map((f) => ({ term: f.term, use: f.use })) });
  }));
  return out;
}

// what a person says stands between marks of speech; the rest of a sentence is the narration around it
const SPEECH = /「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"|‘[^’]*’/g;

/** `term` replaced by `form` in one sentence of the text: inside what is said there (the narration around it names
 *  people too, and is not theirs), or, in a sentence with no speech marks (a thought), where it first stands.
 *  null: the sentence or the term is not there. */
export function replaceIn(text: string, quote: string, term: string, form: string): string | null {
  const at = text.indexOf(quote);
  if (at < 0 || !term || !quote.includes(term)) return null;
  let done = false;
  const swap = (s: string) => s.split(term).join(form);
  let fixed = quote.replace(SPEECH, (m) => { if (!m.includes(term)) return m; done = true; return swap(m); });
  if (!done) {
    if (SPEECH.test(quote)) { SPEECH.lastIndex = 0; return null; }
    fixed = quote.replace(term, form);
  }
  SPEECH.lastIndex = 0;
  return text.slice(0, at) + fixed + text.slice(at + quote.length);
}

interface Ctx { index: GameIndex; playerText: string }

/** The text speaks of the word itself: it stands alone between marks somewhere (改口叫“御坂学姐”, ‘姐姐大人’听起来…). Then
 *  how someone is addressed is what the passage is about (live: asked to, the GM had 黑子 say 御坂学姐 on purpose, 美琴
 *  object and a third person remark on it; with the word replaced in her lines the scene no longer made sense). A slip
 *  is never spoken of. */
export function cited(text: string, word: string): boolean {
  return [['「', '」'], ['『', '』'], ['“', '”'], ['‘', '’'], ['"', '"'], ["'", "'"]].some(([l, r]) => text.includes(l + word + r));
}

/** A form that has the other's name, or a part of it, in it (固法前辈, 美琴同学, a short name) is what anyone may say;
 *  one that has not (姐姐大人, a pet name of its own) belongs to whose form it is. Their names are those the world has
 *  for them; the forms on record are not names of theirs for this (the names table knows them as words that mean
 *  them, which is another question). */
function nameOf(index: GameIndex, term: string, to: Id): boolean {
  const low = term.toLowerCase();
  return NAMES(index, to).some((n) => n.length > 1 && (low.includes(n.toLowerCase()) || n.toLowerCase().includes(low)));
}
const NAMES = (index: GameIndex, id: Id) => index.allNames(id);

/** What the pairs with a form used always call each other, held to that form: another word in its place is replaced
 *  where it is said. Left alone: a shortening of the form or the form with more to it (前辈 for 固法前辈), a word the
 *  player's message has, a word the text itself speaks of (cited), an answer whose sentence or word is not in the text. Not known here: a new form the reply
 *  itself has someone take up in place of the one they always used (that is read by the review, after this); it is
 *  put back to the form on record, which holds until the player or the story as recorded changes it. */
export function settleUses(text: string, pairs: AddressPair[], uses: UsesOut['uses'], c: Ctx): AddressFix {
  const name = (id: Id) => c.index.entityName(id);
  const fixes: string[] = []; const notes: string[] = [];
  for (const u of uses) {
    const pair = pairs.find((p) => name(p.by) === u.by && name(p.to) === u.to);
    const form = pair?.forms.find((f) => f.use === 'always')?.term;
    const term = String(u.term || '').trim();
    if (!pair || !form || !term || !u.quote || !quoteInText(u.quote, text) || !u.quote.includes(term)) continue;
    if (term.includes(form) || form.includes(term)) continue;
    // a word the player's message has is the player's doing (their own speech, or a name they had someone take up)
    if (c.playerText.includes(term)) continue;
    if (cited(text, term)) { if (!notes.some((n) => n.includes(`「${term}」`))) notes.push(`${u.by} calls ${u.to} 「${term}」 (their form is always 「${form}」): left, the text speaks of that word itself`); continue; }
    const next = replaceIn(text, u.quote, term, form);
    if (!next || next === text) continue;
    text = next;
    fixes.push(`${u.by} called ${u.to} 「${term}」; their form for them is always 「${form}」: replaced ("${u.quote.slice(0, 60)}")`);
  }
  return { text, fixes, notes };
}

/** Who says each recorded form: said by someone other than the one whose form it is, a form that is not simply the
 *  other's name is replaced by the speaker's own form for that person where they have one; where they have none it is
 *  noted (which name they would use instead is not for code to choose). Left alone: a form the player's message has. */
export function settleSaid(text: string, pairs: AddressPair[], said: SaidOut['said'], c: Ctx): AddressFix {
  const name = (id: Id) => c.index.entityName(id);
  const fixes: string[] = []; const notes: string[] = [];
  for (const s of said) {
    const term = String(s.term || '').trim();
    const owners = pairs.filter((p) => name(p.to) === s.of && p.forms.some((f) => f.term === term));
    if (!owners.length || !s.by || !s.quote || !quoteInText(s.quote, text) || !s.quote.includes(term)) continue;
    const to = owners[0].to;
    const by = c.index.whoOne(s.by, { text });
    if (!by || by === to || owners.some((p) => p.by === by)) continue;
    if (nameOf(c.index, term, to) || c.playerText.includes(term)) continue;
    // the word spoken of, not used (‘姐姐大人’听起来…)
    if (cited(s.quote, term)) continue;
    const own = pairs.find((p) => p.by === by && p.to === to)?.forms.find((f) => f.use !== 'sometimes')?.term;
    const next = own ? replaceIn(text, s.quote, term, own) : null;
    if (next && next !== text) { text = next; fixes.push(`${name(by)} called ${s.of} 「${term}」, the form of ${owners.map((p) => name(p.by)).join(', ')}; their own is 「${own}」: replaced ("${s.quote.slice(0, 60)}")`); }
    else notes.push(`${name(by)} calls ${s.of} 「${term}」, which is the form of ${owners.map((p) => name(p.by)).join(', ')} for them ("${s.quote.slice(0, 60)}")`);
  }
  return { text, fixes, notes };
}

/** A reply with the forms of address among these people put right. Nothing is asked when no form is on record for
 *  them; a request that fails leaves the text as it is (noted). */
export async function fixAddress(a: { port: ModelPort; index: GameIndex; text: string; people: Id[]; playerText: string; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void }): Promise<AddressFix> {
  const pairs = addressPairs(a.index, a.people);
  const name = (id: Id) => a.index.entityName(id);
  const always = pairs.filter((p) => p.forms.some((f) => f.use === 'always'));
  const terms = uniq(pairs.flatMap((p) => p.forms.filter((f) => a.text.includes(f.term) && !nameOf(a.index, f.term, p.to)).map((f) => `${f.term}\n${name(p.to)}`)));
  const c: Ctx = { index: a.index, playerText: a.playerText };
  const opts = { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: 2048 };
  const notes: string[] = [];
  const failed = (what: string) => (e: unknown) => { if (a.signal?.aborted) throw e; notes.push(`${what}: not checked this time (${(e as Error).message.slice(0, 120)})`); return null; };
  const [uses, said] = await Promise.all([
    always.length ? callStructured<UsesOut>(a.port, 'address_uses', PROMPTS.address_uses, { pairs: always.map((p) => `${name(p.by)} → ${name(p.to)}`), text: a.text }, opts).catch(failed('address_uses')) : null,
    terms.length ? callStructured<SaidOut>(a.port, 'address_said', PROMPTS.address_said, { terms: terms.map((t) => ({ term: t.split('\n')[0], of: t.split('\n')[1] })), text: a.text }, opts).catch(failed('address_said')) : null,
  ]);
  const one = settleUses(a.text, always, uses?.uses || [], c);
  const two = settleSaid(one.text, pairs, said?.said || [], c);
  return { text: two.text, fixes: [...one.fixes, ...two.fixes], notes: [...notes, ...one.notes, ...two.notes] };
}
