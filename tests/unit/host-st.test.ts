// HS: what the SillyTavern host translates for the engine — World Info's secondary-key logic into the engine's lore
// entries, and settings saved under earlier names.
import { describe, expect, it } from 'vitest';
import { StHost, stLogic } from '../../src/hosts/sillytavern/st';
import { migrateSettings, polishPrompts, polishRounds, POLISH_ROUNDS_MAX } from '../../src/hosts/sillytavern/settings';
import { keyMatches, type LoreEntry } from '../../src/core/runtime/lore';
import { termsFor } from '../../src/core/runtime/worldset';

const entry = (more: Partial<LoreEntry>): LoreEntry => ({ book: 'b', uid: 1, title: 'Council', keys: ['Council'], secondary: [], secondaryLogic: null, constant: false, disabled: false, caseSensitive: null, wholeWords: null, content: 'The Council rules the harbor.', ...more });

describe('SillyTavern host', () => {
  it('HS1 World Info selective + selectiveLogic (0 AND ANY, 1 NOT ALL, 2 NOT ANY, 3 AND ALL) become the engine’s secondary logic', () => {
    expect(stLogic({ selective: false, selectiveLogic: 2 })).toBeNull();
    expect(stLogic({ selective: true, selectiveLogic: 0 })).toBe('any');
    expect(stLogic({ selective: true, selectiveLogic: 1 })).toBe('not_all');
    expect(stLogic({ selective: true, selectiveLogic: 2 })).toBe('not_any');
    expect(stLogic({ selective: true, selectiveLogic: 3 })).toBe('all');
    expect(stLogic({ selective: true })).toBe('any');
  });

  it('HS2 an entry with secondary keys applies as its logic says', async () => {
    const { loreFor } = await import('../../src/core/runtime/lore');
    const pack = { entities: new Map([['council', { id: 'council', name: 'Council', aliases: [], kind: 'organization' }]]) } as any;
    const text = 'Ash works for the Council at the harbor.';
    const fires = (logic: LoreEntry['secondaryLogic'], secondary: string[]) => loreFor([entry({ secondary, secondaryLogic: logic })], text, pack).length > 0;
    expect(fires(null, ['moon'])).toBe(true);
    expect(fires('any', ['moon', 'harbor'])).toBe(true);
    expect(fires('any', ['moon'])).toBe(false);
    expect(fires('all', ['harbor', 'Ash'])).toBe(true);
    expect(fires('all', ['harbor', 'moon'])).toBe(false);
    expect(fires('not_any', ['harbor'])).toBe(false);
    expect(fires('not_any', ['moon'])).toBe(true);
    expect(fires('not_all', ['harbor', 'moon'])).toBe(true);
    expect(fires('not_all', ['harbor', 'Ash'])).toBe(false);
    expect(keyMatches('Council', text, entry({}))).toBe(true);
    expect(termsFor({ text: 'The Council', terms: ['Council'] }, [entry({})], null)).toContain('Council');
  });

  it('HS3 settings saved under the Horae names are kept under the scene tracker names', () => {
    const s: Record<string, unknown> = { followHoraeTime: false, horaeWaitMs: 5000, budgetChars: 1 };
    migrateSettings(s);
    expect(s).toEqual({ followTrackerTime: false, trackerWaitMs: 5000, budgetChars: 1 });
    const t: Record<string, unknown> = { followHoraeTime: true, followTrackerTime: false };
    migrateSettings(t);
    expect(t).toEqual({ followTrackerTime: false });
  });

  it('HS4 润色 of 1.90 had one set of instructions: it is the first round\u2019s', () => {
    const s: Record<string, unknown> = { polishEnabled: true, polishPrompt: 'finer' };
    migrateSettings(s);
    expect(s).toEqual({ polishEnabled: true, polishPrompts: ['finer'] });
    expect(polishRounds(s)).toBe(1);
  });

  it('HS5 rounds of 润色: a whole number from 1 to the most offered; each round its own instructions, those beyond the count kept and not run', () => {
    expect([undefined, 0, -3, 'x', 2.9, '3', 99].map((n) => polishRounds({ polishRounds: n }))).toEqual([1, 1, 1, 1, 2, 3, POLISH_ROUNDS_MAX]);
    expect(polishPrompts({ polishRounds: 2, polishPrompts: [' a ', 'b', 'c'] })).toEqual(['a', 'b']);
    expect(polishPrompts({ polishRounds: 3, polishPrompts: ['a'] })).toEqual(['a', '', '']);
    expect(polishPrompts({})).toEqual(['']);
  });

  it('HS6 several rounds: each rewrites what the round before it wrote, with its own instructions; an empty round is passed over; one failing fails the whole', async () => {
    const asked: [string, string, string][] = [];
    const model = { polish: async (text: string, prompt: string, profile: string) => { asked.push([text, prompt, profile]); if (prompt === 'FAIL') throw new Error('502'); return `${text}+${prompt}`; } };
    const host = new StHost(model as any);
    const signal = new AbortController().signal;
    const set = (more: Record<string, unknown>) => { host.settings = () => ({ polishEnabled: true, polishOn: true, polishProfileId: 'P', ...more }) as any; asked.length = 0; };
    set({ polishRounds: 3, polishPrompts: ['one', '  ', 'three', 'four'] });
    expect(await host.polish('T', signal)).toBe('T+one+three');
    expect(asked).toEqual([['T', 'one', 'P'], ['T+one', 'three', 'P']]);
    // the preset's sampling goes along only when the settings ask for it
    const sent: unknown[] = [];
    const plain = model.polish;
    model.polish = async (text: string, prompt: string, profile: string, _sig?: unknown, usePreset?: unknown) => { sent.push(usePreset); return plain(text, prompt, profile); };
    set({ polishRounds: 1, polishPrompts: ['one'] });
    await host.polish('T', signal);
    set({ polishRounds: 1, polishPrompts: ['one'], polishUsePreset: true });
    await host.polish('T', signal);
    expect(sent).toEqual([false, true]);
    model.polish = plain;
    set({ polishRounds: 1, polishPrompts: ['one', 'two'] });
    expect(await host.polish('T', signal)).toBe('T+one');
    set({ polishRounds: 2, polishPrompts: ['', ''] });
    expect(await host.polish('T', signal)).toBeNull();
    expect(asked).toEqual([]);
    set({ polishRounds: 3, polishPrompts: ['one', 'FAIL', 'three'] });
    await expect(host.polish('T', signal)).rejects.toThrow(/round 2: 502/);
    expect(asked).toHaveLength(2);
    // the setting and the inspector's switch: both, or nothing is polished
    for (const off of [{ polishEnabled: false }, { polishOn: false }, { polishEnabled: false, polishOn: false }]) {
      set({ polishRounds: 2, polishPrompts: ['one', 'two'], ...off });
      expect(await host.polish('T', signal)).toBeNull();
      expect(asked).toEqual([]);
    }
  });
});
