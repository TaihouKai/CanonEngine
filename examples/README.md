# Example history packs

Terms: the packs of existing works here are **not** under the repository's MIT License. See [LICENSE.md](LICENSE.md).

## History packs

The packs of real works that Canon Engine maintains. Load one of these to play: each is one file, with everything in it.

| File | What it is |
| --- | --- |
| `toaru-index.canon.json` | A full chronicle of *A Certain Magical Index* (Old Testament, New Testament, Genesis Testament and side stories): 1,873 events, 1,640 entities, 75 arcs, with natures and ways of thinking for the people who have a wiki page of their own. Built by `tools/pack-builder` from the sources below only. It is kept up to date here whenever it is rebuilt. |
| `fgo-chronicle.canon.json` | A chronicle of the main story of *Fate/Grand Order* (Fuyuki to the prologue of the final chapter: Part 1, Epic of Remnant, Part 2 and the four Ordeal Calls), in Chinese: 3,721 events, 1,069 entities (462 people), 31 arcs, 662 relations with forms of address, natures and ways of thinking, and the setting graph (abilities, 对抗倾向, the story's own fights). Its setting graph is written as the setting of the wider work, Fate and TYPE-MOON: what holds everywhere (the Holy Grail War, summoning, command spells, mystery, magecraft) carries nothing of this game's stage, the wider setting is there to be read without a lorebook (how the world is built, the five Magics, the principles and schools of magecraft, the Mage's Association with the Clock Tower's departments, the Church, the Grail Wars of Fuyuki and elsewhere, True Ancestors, Dead Apostles and the demon-hunting families: some 250 nodes in all), and what only this game has (Chaldea's summoning system, demi-servants, Lostbelts) says in a `premise` what must be so for it to hold. Built by `tools/pack-builder` (project `projects/fgo-cn.json`) and read by hand step by step. It is kept up to date here whenever it is rebuilt. |

### How they are made: `story/` and `settings/`

The setting of a world (what magecraft is, what a Level 5 is) belongs to no one story of it, so each of the two packs above is made of two parts, kept here beside it:

| File | What it is |
| --- | --- |
| `settings/typemoon.canon.json` | The setting of TYPE-MOON's works, and nothing else: 277 nodes (concepts, rules, abilities, and precedents: rulings on what happened when such things met) and the links between them, no people, no events. A pack of its own: import it to play a story of your own in that world, starting on whatever day you choose. |
| `settings/toaru.canon.json` | The setting of *A Certain Magical Index* in the same way: 147 nodes. |
| `story/fgo-chronicle.story.json` | The story's part of the *Fate/Grand Order* pack: its people, events and relations, the story's own fights, and each person's links into the setting. It names the setting pack it is built on and does not contain it, so it is **not a pack to import**: the engine refuses it and says what is missing. |
| `story/toaru-index.story.json` | The story's part of the *A Certain Magical Index* pack. |

`<pack>.canon.json` is exactly `story/<pack>.story.json` composed with its setting pack (`node dist/canon-compose.mjs <story part> <setting pack> -o <pack>`); the pack builder writes all three, and a test (`tests/unit/compose.test.ts`) composes the two parts and checks the result against the pack. A game reads only the pack it was started from, which says in `setting_pack` which setting pack and version is inside it. The sources and rights below hold for the parts as for the packs.

## Example programs

| Folder | What it is |
| --- | --- |
| `minimal-host/` | A host on the kernel alone: an original world, two player characters, no pack (`node examples/minimal-host/story.mjs`). |
| `runtime-host/` | A program with no screen that drives a game on a history pack through the runtime (`createGame`): its own invented pack, its own clock and things, save and continue, the days of its people, the scene told by the program. See its [README](runtime-host/README.md). |

## `demo/`: synthetic packs for tests and demos

Small invented worlds used by the tests, the docs and the website's demo. They are not packs of any work.

| File | What it is |
| --- | --- |
| `demo/demo.canon.json` | A small synthetic pack (a harbor town) used by the tests and the docs. |
| `demo/frames-demo.canon.json` | A synthetic pack with time frames (another era with its own local time). |
| `demo/unrelated-history.canon.json` | A second synthetic pack, for checks that must not mix two worlds. |

## `toaru-index.canon.json`: sources and license

The pack is a derived work: its event summaries, entity descriptions, natures and ways of thinking were written by a language model from these wiki pages, and organized by code (`tools/pack-builder`, project `projects/toaru.json`):

- 灰机wiki — 魔法禁书目录中文维基 (<https://toaru.huijiwiki.com/>): arc pages, timeline pages (时间线) and the date research pages (时间线/考据), the pages of characters, organizations and places. Content licensed under CC BY-NC-SA 3.0.
- The *A Certain Magical Index* Wiki on Fandom (<https://toarumajutsunoindex.fandom.com/>): arc pages and the chronology sections of character pages. Content licensed under CC BY-SA 3.0.

The pack is shared under **CC BY-NC-SA 3.0** (attribution to the wikis above, non-commercial, share alike). It contains no text of the novels, manga or anime themselves. *A Certain Magical Index* and its characters belong to their rights holders (Kazuma Kamachi, Kiyotaka Haimura, ASCII Media Works and others); this pack is an unofficial fan reference.

## `fgo-chronicle.canon.json`: sources and rights

The pack is a derived work, made from the game's own data as served by Atlas Academy (<https://atlasacademy.io/>), Chinese-server text:

- The story scripts of the main quests. The event summaries were written by a language model from the scripts, organized by code, and read chapter by chapter by hand against them; each event's `author_note` names the scripts it rests on. Dates the story does not give are editorial and marked so.
- The servant profiles. People's natures, ways of thinking and abilities follow the profile mapped to them; ability texts stay close to the profiles' wording. People with no profile were written by hand from the events.
- Relations and forms of address were written and checked by hand against the events and the lines each person speaks.
- The nodes of the setting graph that are not particular to this game (the Holy Grail War, summoning, mystery, magecraft, the Counter Force, the Mage's Association and the Church, and the like) were written by the editor, in the editor's own words, from the common setting of TYPE-MOON's works (the Fate titles, Kara no Kyoukai, Tsukihime, Mahoutsukai no Yoru, Lord El-Melloi II's Case Files and their material books); points the editor was unsure of were looked up in the TYPE-MOON Wiki, and none was checked line by line against an original text. They cite the pack's second source, `source-typemoon`. Where the works leave something open (the Fourth Magic, most of the First), the node says so instead of filling it in.

The pack does not contain the scripts themselves; summaries carry terms and occasional short lines from them. *Fate/Grand Order*, its story, characters and profile texts belong to their rights holders (TYPE-MOON, Lasengle, Aniplex; the Chinese edition is published by bilibili). This pack is an unofficial, non-commercial fan reference; unlike the wiki-based pack above, its source is not under an open license, and none is given or implied here for the game's material.
