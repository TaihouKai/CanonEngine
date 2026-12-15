// 设定 in the inspector: what the last replies were given of the setting graph (names for the ids kept with each).
import { type Id, formatTick, settingNodes } from '../kernel';
import type { GameIndex } from '../game/game-index';
import type { SettingRead } from './read';

type Origin = Parameters<typeof formatTick>[1];
type Shown = { id: Id; name: string; kind: string };
/** One reply's read of the setting: what the player's message named (with its words; meant: it did not write the
 *  name, the words are those that show it), what the scene still had in
 *  play, what those acting are, what
 *  else was taken (used: the reply itself names it), what did not fit. */
export interface SettingReadView { when: string; named: (Shown & { words: string; used: boolean; meant?: true })[]; carried: (Shown & { used: boolean })[]; /** what else of the setting the reply names itself (in play for the next turn). */ raised: Shown[]; are: (Shown & { who: string })[]; taken: (Shown & { used: boolean })[]; left: Shown[]; chars: number }

/** The last few reads, latest first (nodes that are no longer in the setting are left out). */
export function settingReadsView(index: GameIndex, reads: { tick: number; read: SettingRead & { used: Id[]; raised?: Id[] } }[], origin: Origin, last = 5): SettingReadView[] {
  const N = settingNodes(index.pack, index.state);
  const shown = (id: Id): Shown | null => { const n = N.get(id); return n ? { id, name: n.name, kind: n.owner === n.id ? index.entityKind(n.id) || n.kind : n.kind } : null; };
  const list = <T>(ids: Id[], more: (id: Id) => T) => ids.flatMap((id) => { const s = shown(id); return s ? [{ ...s, ...more(id) }] : []; });
  return reads.slice(-last).reverse().map(({ tick, read: r }) => {
    const used = new Set(r.used), named = new Map(r.named.map((n) => [n.node, n])), are = new Map((r.are || []).map((a) => [a.node, a.who]));
    return {
      when: formatTick(tick, origin),
      named: list([...named.keys()], (id) => ({ words: named.get(id)!.words, used: used.has(id), ...(named.get(id)!.meant ? { meant: true as const } : {}) })),
      carried: list((r.carried || []).map((c) => c.node), (id) => ({ used: used.has(id) })),
      are: list([...are.keys()], (id) => ({ who: index.entityExists(are.get(id)!) ? index.entityName(are.get(id)!) : are.get(id)! })),
      taken: list(r.nodes.map((n) => n.id).filter((id) => !named.has(id) && !are.has(id) && !(r.carried || []).some((c) => c.node === id)), (id) => ({ used: used.has(id) })),
      left: list(r.left, () => ({})),
      raised: list(r.raised || [], () => ({})),
      chars: r.chars,
    };
  });
}
