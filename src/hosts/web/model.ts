// Models for the web host: any OpenAI-compatible chat completions API the player connects (Venice, DeepSeek,
// OpenRouter, a local server...), called straight from the browser with the player's own key.
import { chatCompletions, draftMessages, storyText, type ChatMsg, type DraftInfo, type DraftRequest, type ModelConnection, type ModelPort, type TaskName, type TokenUsage } from '../../core';

export interface Connection { baseUrl: string; apiKey: string; model: string; temperature: number; maxTokens: number; extraBody: string }
export const PROVIDERS: { id: string; label: string; baseUrl: string; model: string }[] = [
  { id: 'venice', label: 'Venice', baseUrl: 'https://api.venice.ai/api/v1', model: 'deepseek-v4-1-flash' },
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'deepseek/deepseek-chat' },
];

/** The player's connection as the engine's chat model takes one. */
function conn(c: Connection): ModelConnection {
  if (!c.baseUrl || !c.model) throw new Error('no model connection: set one in the settings');
  let extra: Record<string, unknown> = {};
  if (c.extraBody.trim()) { try { extra = JSON.parse(c.extraBody); } catch { throw new Error('the connection\'s extra parameters are not valid JSON'); } }
  return { url: c.baseUrl, key: c.apiKey, model: c.model, temperature: c.temperature, extra };
}

/** What the GM is given besides the engine's context: its instructions, the player's character and world notes. */
export interface Stage { gmPrompt: string; persona: { name: string; description: string }; worldNotes: string; history: ChatMsg[] }

export class WebModel implements ModelPort {
  story: () => Connection;
  /** The analysis connection; the story's when not set. */
  tasks: () => Connection | null;
  stage: () => Stage;
  private usage: TokenUsage = { input: 0, output: 0, calls: 0, unreported: 0, storyInput: 0, storyOutput: 0, costUsd: 0, storyCostUsd: 0, costUnreported: 0 };
  private draftInfo: DraftInfo | null = null;
  /** The last draft's prompt, for the inspector. */
  lastDraftPrompt: ChatMsg[] | null = null;

  constructor(story: () => Connection, tasks: () => Connection | null, stage: () => Stage) {
    this.story = story; this.tasks = tasks; this.stage = stage;
  }

  describeTaskConnection(): string { const c = this.tasks() || this.story(); return `${c.model} @ ${c.baseUrl}`; }

  private chat = chatCompletions({
    story: () => conn(this.story()), questions: () => { const t = this.tasks(); return t ? conn(t) : null; },
    onUsage: (u) => {
      this.usage.calls++;
      if (u.inputTokens !== undefined) {
        this.usage.input += u.inputTokens; this.usage.output += u.outputTokens || 0;
        if (u.story) { this.usage.storyInput! += u.inputTokens; this.usage.storyOutput! += u.outputTokens || 0; }
      } else this.usage.unreported++;
      if (u.costUsd !== undefined) { this.usage.costUsd! += u.costUsd; if (u.story) this.usage.storyCostUsd! += u.costUsd; } else this.usage.costUnreported!++;
    },
  });

  async runTask(task: TaskName, messages: ChatMsg[], opts: { signal?: AbortSignal; maxTokens?: number; onStart?: () => void }): Promise<string> {
    opts.onStart?.();
    return (await this.chat(messages, { maxTokens: opts.maxTokens || 4096, story: false, task, signal: opts.signal })).text;
  }

  async generateDraft(req: DraftRequest): Promise<string> {
    const st = this.stage(), maxTokens = this.story().maxTokens || 4096;
    const messages = draftMessages({ gm: st.gmPrompt, players: [st.persona], notes: st.worldNotes, history: st.history, req });
    this.lastDraftPrompt = messages;
    const out = await this.chat(messages, { maxTokens, story: true, signal: req.signal });
    this.draftInfo = { finish: out.finish, outputTokens: out.outputTokens, reasoningTokens: out.reasoningTokens, maxTokens };
    return storyText(out.text);
  }

  lastDraftInfo(): DraftInfo | null { return this.draftInfo; }
  takeUsage(): TokenUsage {
    const u = this.usage;
    this.usage = { input: 0, output: 0, calls: 0, unreported: 0, storyInput: 0, storyOutput: 0, costUsd: 0, storyCostUsd: 0, costUnreported: 0 };
    return u;
  }
}
