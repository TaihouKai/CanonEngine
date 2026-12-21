// A chat model as the engine uses one outside a host that has its own prompt assembly: one function that completes a
// chat (Complete), the one for any OpenAI-compatible chat completions API (chatCompletions), and how a reply's prompt
// is put together (draftMessages). The web host and RecordHost both write their replies through these.
import type { ChatMsg, DraftRequest, TaskName } from './model';

/** What a model answered. finish: the provider's reason the text ended ("length": cut off by the token limit). */
export interface Completion { text: string; finish?: string; inputTokens?: number; outputTokens?: number; reasoningTokens?: number; costUsd?: number }

/** One request to a chat model; returns the answer (its text, or the text with what the provider reported). story: a
 *  reply of the world is being written (the rest are the engine's own questions, which want a low temperature, no
 *  long thinking, and an answer in JSON); task: which question. */
export type Complete = (messages: ChatMsg[], o: { maxTokens: number; story: boolean; task?: TaskName; signal?: AbortSignal }) => Promise<string | Completion>;

/** A model behind an OpenAI-compatible chat completions API. url: the API's base ("https://api.deepseek.com"); extra:
 *  fields added to every request body. */
export interface Connection { url: string; key?: string; model: string; temperature?: number; extra?: Record<string, unknown> }

type Given<T> = T | (() => T);
const now = <T>(g: Given<T>): T => (typeof g === 'function' ? (g as () => T)() : g);

/** Complete over OpenAI-compatible chat completions. story: the model that writes the replies; questions: the model
 *  for the engine's own questions (default: the story's). The questions are asked without thinking where the provider
 *  is known to have a switch for it (Venice, DeepSeek), and an empty answer to one is asked again with a larger
 *  budget. onUsage: told what each request used. */
export function chatCompletions(c: { story: Given<Connection>; questions?: Given<Connection | null>; onUsage?: (u: Completion & { story: boolean; task?: TaskName }) => void; fetch?: typeof fetch }): (messages: ChatMsg[], o: Parameters<Complete>[1]) => Promise<Completion> {
  const ask = async (conn: Connection, messages: ChatMsg[], maxTokens: number, o: Parameters<Complete>[1]): Promise<Completion> => {
    if (!conn?.url || !conn.model) throw new Error('no model connection (url, model)');
    let extra: Record<string, unknown> = { ...(conn.extra || {}) };
    // Venice adds a system prompt of its own unless told not to; the questions run without thinking (it makes each
    // minutes long and the structured answers no better)
    if (/venice\.ai/.test(conn.url)) extra = { ...extra, venice_parameters: { include_venice_system_prompt: false, ...(o.story ? {} : { disable_thinking: true }), ...(extra.venice_parameters as object || {}) } };
    else if (/api\.deepseek\.com/.test(conn.url) && !o.story && !('thinking' in extra)) extra = { ...extra, thinking: { type: 'disabled' } };
    const res = await (c.fetch || fetch)(conn.url.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST', signal: o.signal,
      headers: { 'Content-Type': 'application/json', ...(conn.key ? { Authorization: `Bearer ${conn.key}` } : {}) },
      body: JSON.stringify({ model: conn.model, messages, max_tokens: maxTokens, temperature: o.story ? conn.temperature ?? 0.8 : 0.2, stream: false, ...extra }),
    });
    if (!res.ok) throw new Error(`model request failed: HTTP ${res.status} ${res.statusText} ${(await res.text().catch(() => '')).slice(0, 300)}`);
    const d = await res.json();
    const u = d?.usage, cost = Number(d?.cost?.usd ?? u?.cost), ch = d?.choices?.[0];
    const out: Completion = { text: String(ch?.message?.content ?? ''), ...(ch?.finish_reason ? { finish: ch.finish_reason } : {}),
      ...(u ? { inputTokens: u.prompt_tokens || 0, outputTokens: u.completion_tokens || 0, ...(u.completion_tokens_details?.reasoning_tokens !== undefined ? { reasoningTokens: u.completion_tokens_details.reasoning_tokens } : {}) } : {}),
      ...(Number.isFinite(cost) ? { costUsd: cost } : {}) };
    c.onUsage?.({ ...out, story: o.story, ...(o.task ? { task: o.task } : {}) });
    return out;
  };
  return async (messages, o) => {
    if (o.story) {
      const out = await ask(now(c.story), messages, o.maxTokens, o);
      if (!out.text.trim()) throw new Error('the model returned an empty reply');
      return out;
    }
    const conn = (c.questions !== undefined ? now(c.questions) : null) || now(c.story);
    // an empty answer is usually a reasoning model that spent the budget thinking: once more with a larger one
    let budget = o.maxTokens;
    for (let attempt = 1; ; attempt++) {
      const out = await ask(conn, messages, budget, o);
      if (out.text.trim()) return out;
      if (attempt >= 3) throw new Error(`the model returned an empty reply ${attempt} times (last budget ${budget} tokens)`);
      budget = Math.min(budget * 2, 16384);
    }
  };
}

/** The prompt of a reply: the game master's standing instructions with the player characters and the world notes, the
 *  conversation so far, the engine's context just before the latest message, and any instruction and the length after
 *  it (the last things before the reply). */
export function draftMessages(a: { gm: string; players: { name: string; description: string }[]; notes?: string; history: ChatMsg[]; req: DraftRequest }): ChatMsg[] {
  const history = a.history.slice();
  if (a.req.excludeLastAssistant && history[history.length - 1]?.role === 'assistant') history.pop();
  const who = a.players.length === 1 ? a.players[0].description.trim() || '(no description)' : a.players.map((p) => `${p.name}:\n${p.description.trim() || '(no description)'}`).join('\n\n');
  const head = [a.gm.trim(), `PLAYER CHARACTER${a.players.length > 1 ? 'S' : ''} (the player writes as ${a.players.map((p) => p.name).join(', ')}):\n${who}`,
    a.notes?.trim() ? `WORLD NOTES:\n${a.notes.trim()}` : ''].filter(Boolean).join('\n\n');
  const messages: ChatMsg[] = [{ role: 'system', content: head }, ...history.slice(0, -1), { role: 'system', content: a.req.engineContext }, ...history.slice(-1)];
  if (a.req.instruction) messages.push({ role: 'system', content: a.req.instruction });
  if (a.req.lengthNote) messages.push({ role: 'system', content: a.req.lengthNote });
  return messages;
}

/** Reasoning a model wrote into its text (<think>...</think>) is not the story. */
export const storyText = (text: string): string => text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, '');
