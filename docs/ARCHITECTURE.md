# Canon Engine — architecture

## Layers

The engine (`src/core`) knows no host. A host — SillyTavern (`src/hosts/sillytavern`) or Canon Engine Play, a page
of its own (`src/hosts/web`) — implements
`HostPort` (the conversation, storage, publishing replies, the Persona, optional lore entries, scene tracker and pack
store) and `ModelPort` (analysis tasks and story drafts), and uses the core only through `src/core/index.ts`.
`scripts/check-boundary.mjs` (run by `npm run build` and `npm test`) fails the build when the core imports a host or
uses a host global, or a host reaches past the core's entry point. `npm run build` also bundles the core alone as
`dist/canon-core.mjs`.

```mermaid
flowchart LR
  subgraph core [src/core — the engine, no host]
  subgraph domain [domain — pure]
    pack[pack: schema + semantic lint, Graph A]
    time[time: ticks, bounds]
    red[reducer: facts, occurrences, dispositions]
    sch[schedule: crossed intervals, default adjudication, bootstrap]
    wq[world-query: identity, occurrence & entity indexes, causal closure, lexical search]
  end
  subgraph runtime [runtime — controller]
    rep[replay/reconcile]
    eng[engine: operation pipeline, journal, backup]
    pl[planner + impact + forced control]
    adj[adjudicator]
    ctx[context: retrieval + packet]
    gate[gate: deterministic validation + coverage]
    mdl[model: structured task runner]
    port[host: HostPort, the host's side]
  end
  subgraph combat [combat — 战斗分析, used through combat/index.ts]
    cgraph[graph + state: the pack's setting graph, this game's changes, the walk]
    cjudge[message, judge, turn, reply, review, panel]
  end
  cui[ui: timeline window, inspector, texts]
  end
  subgraph st [src/hosts/sillytavern — the SillyTavern host]
    sth[StHost / StModel: interceptor, quiet draft, raw tasks, prompt hooks, publish, verified save]
    hor[Horae as the scene tracker]
    lore[World Info as lore entries; 本局设定 in its scan]
    stui[settings drawer, library, notifications, clock API]
    lock[writer lock]
  end
  subgraph web [src/hosts/web — Canon Engine Play]
    wh[WebHost: saved games in IndexedDB, publish, Persona]
    wm[WebModel: any OpenAI-compatible API, the GM's instructions]
  end
  domain --> runtime
  combat --> runtime
  runtime --> cui
  st -->|src/core/index.ts| core
  web -->|src/core/index.ts| core
```

战斗分析 is a module of its own (`src/core/combat`), and the rest of the core uses it only through `src/core/combat/index.ts`:
- **Pure parts the domain layer uses directly.** `graph.ts` (the pack's setting graph: index and lint) and `state.ts` (this game's combat changes replayed under `WorldState.combat`: links, states, 对抗倾向, the fight, who saw which ability, and the walk that takes what a fight needs).
- **The steps of a turn**, each one call from the engine or the gate:
  - `message.ts`: the player's message starts, goes on with or ends a fight;
  - `turn.ts` and `judge.ts`: before the reply, a fight under way is judged (`combat_fill`, `combat`, checked by code);
  - `reply.ts`: what the GM gets;
  - `review.ts`: the reply held to the ruling, and states and GM-started fights recorded;
  - `panel.ts`: the inspector's 战斗 page (the fight, the rulings with their reasoning and the nodes they were given, people, and the setting around one focus: the graph two steps out, three in the large window, and the focus in full) and its edits;
  - `prompts.ts`: the models' instructions about fights.
- **What stays in the engine** is what only the engine knows: the lorebook as this game has it, the Persona, the scene. The UI is `ui/combat-panel.ts`, the inspector's 战斗 page, and `ui/combat-graph.ts`, its graph (one canvas, no library: a radial layout computed once, points glide to it, nothing drawn while nothing moves).
- **Enforced.** `check-boundary.mjs` also fails when the core reaches past `combat/index.ts`, or the module reaches into the engine, the gate or the UI.

主动敌对 (the world comes for the player) is a module of its own in the same way (`src/core/hostility`, through `hostility/index.ts`):
- `state.ts`: grudges against the player and dangers that came, replayed under `WorldState.hostility`; the dangers linked from places and organizations, with their hours.
- `turn.ts`: before the reply, at most one thing comes for the player, decided by code. It is either a grudge whose time has come, or a danger of where the player is. The danger is drawn from how common it is and the danger level, with a roll fixed for each three-hour stretch, at most once a story day, and only when the switch is on. The GM gets a required section and writes up to where the attack begins.
- `review.ts`: grudges the reply shows taken up (with their words, and when they come) or settled. A fight with a holder settles the grudge (code). What was due must come: a fight begins, or at least a hostile contact; otherwise the reply is sent back.
- `panel.ts`, `prompts.ts`: the inspector's 「谁要找你麻烦」 section (`ui/hostility-panel.ts`) and the review's part of the evaluate prompt.
- The boundary check covers it like 战斗.

A place within a place is data of the world, and the kernel's (`PackEntity.within`, a world definition's `within`, an `entity` entry's):
- **One relation, declared.** A place names the place it is part of; `WorldIndex.placeWithin`, `placesAround` (outwards, the nearest first), `placesInside` (everything in it) and `isAt` read it, and nothing else in the code decides what lies in what. Until 1.84.0 this was guessed from a fact whose predicate was named like `located_in` (a pattern over predicate ids); no pack had such a predicate, so the guess never held anything, and it is removed.
- **Who reads it.** `query.place`; `arrange.present` and a game's `present` (a place asked about counts with the places in it); the entity's state given to the steps (`entityState().parents`, with what is so of each place around it) and through it the claim check (a place in a ruined one); the runtime's ask about where a reply takes the player character (a reply that names only places around the told one has not moved them), and the told scene's line for the game master ("at the stage, in the assembly hall, in Linden Hall").
- **What it is not.** No distances, no ways between places, nothing about sight or hearing: a map is the host's. Where a person is is not kept either; the host tells it (the scene, the days).

The words someone says (`speak`, `kernel/reasoning.ts`) is a step for a host that stages its own scenes: one line, from the person as `deliberate` and `choose` give them (mind, nature, only what they know), with the forms of address in force towards those spoken to. What the line is to do comes from the caller (`act`), so a choice made by `choose` and the words for it are two requests and the second cannot change the first. Where the caller gives its `manners`, the answer must name one of them (code checks). It writes nothing to the ledger.

**A rule is a function of the world, and the text turn is one caller of it.** Where a rule about the world was first written as a check on a reply, a program that drives a game with data must be able to reach the same rule without a reply. The first one moved this way (1.85.0): what has someone within a time and whether they know of it. `CanonEngine.held` (public as `game.held`) answers it from the kernel's `arrange.held` (the ledger's commitments), the fixed events of the pack (`fixedAt`: by the person's day, else by the event's time) and the kept judgement of foreknowledge (`judgeForeknowledge`, `knownBy`); the review of a reply uses the same three through `arrangeInput`. The gate keeps one thing of its own: the arrangements as they stand *within* the reply it is reading (one reply can call off a meeting and make another). Three more followed (1.86.0), each one function with two callers, in `game/schedule.ts`: `preempts` (a change that establishes a near fixed event's outcome before the event), `ends` over `kept` (a change that ends what the story still needs: `alive` false for a person, `exists` false for a thing), and, for entries only, the dead not acting (`CanonEngine.refuseEstablished`; in a reply that is read by the reviewer as a contradiction). The gate and `establish` call the same functions. What a player character undertakes is an arrangement like any other (`arrangements/review.ts`: `by` is the player character; read only from the player's own words; `missedRecords` writes down that it was not kept), and what was not kept with the people of a scene is told the narrator by the module itself (`turn.ts` `notKept`), not left to retrieval. Whether someone knows of a fixed event beforehand has one source, `CanonEngine.foreknown`: the pack's word in the cast (`foreknown`), else the judgement kept for the game. What is still a check on text only is listed in `TODO.md`.

约定 (what people agree to for a later time) is a module of the same kind (`src/core/arrangements`, through `arrangements/index.ts`). It is on for every host and has no setting:
- **What is stored is nothing new.** An arrangement is a consequence of the ledger (the kernel's: `by` the one who undertook it, `to` those it is with and its place, `comes`, `lapses`). So the days of a game (`arrange`), `advance` and the due-list know it without knowing this module.
- `review.ts`: the review returns what is proposed for a later time and how it is answered (`yes`, `no`, `open`); code takes only a yes whose words are in the reply. It then checks who undertakes it (a person of the world; a player character only for what the player's own words undertake, the answer `own`), that its time is ahead, that the place is a place, and that it can stand: a fixed event that has that person then and that they know of beforehand, or another arrangement of theirs for that time, sends the draft back with the reason. The fixed event is found by the event's own time (`fixedHold`, over `storyHas` in `runtime/days.ts`: what the original story has someone at, read from the story alone; the days a program gives only say how long an event with a single time lasts, never whether it binds; and it has its people until its time is over, whether or not the event is settled: whether they know of it is a question of its own, `knowsOf`, true once it has begun. `holdsOf` gives every fixed event within a time with that flag, for a program's question (`held`) and for the gate alike: any one they know of is enough not to agree, and one they do not know of is never a reason given); whether they know of it is the judgement `foreknow`, asked before the gate once for a person and an event (`engine.foreknowHolds`). The judgement also says from how long before they know (`ahead`: long, day, moment), and code compares that with how far ahead the arrangement is made (`knownBy`): the question "does she know just before it starts" had Mikoto refuse, two days ahead, a meeting at the hour of a fight nobody could foresee. What comes on them without warning stops nothing. Named by the id of one that stands, an entry is that arrangement (moved, called off, or said again).
- **A day named by its day of the week** is not taken as the model counted it: the review says which day of the week the words name (`on`), and code looks the day up (kernel `dayNamed`, from the list `daysAhead` that the request was given).
- **Asked and not yet answered.** An entry answered `open` is kept on the reply's interpretation (`proposed`) while those asked are still with the player character and its time is ahead. Whether a later reply answers it is asked by a request of its own (`proposal_answer`, sent only when something is open): inside the long review a bare "all right" two messages later was not read.
- **Its time.** With its people together when its time has come it is marked `met` (code: those present as the reply ends and those the host told; in a conversation, where nobody said who is there, also those who act in it — in a scene the host told, acting is not being there: someone named in `scene.knownTo` may speak from elsewhere). When its time runs out without that, `missedRecords` writes what happened, at the moment it ran out, in a reply or in a stretch of time (`readClock`): the world's account (`missed:<id>:<comes>`), and for each person who was shown there their own (`missed:<id>:<comes>:<who>`), which says what they were in a position to see and no more (kernel `shownTo`); it is written from the world with what happened in that time already in it, so someone who died on the way did not wait, and someone the original story had elsewhere at that time (`away`: an event that took place with them in its cast) is written down as the one who did not come, with the reason. A reply written for that time is told so too (`notComing`, from the engine's `elsewhere`: a fixed event still to come, or one that took place): the GM's ARRANGED line says the person does not come and where the story has them (before the time has come, only once they know it themselves: `knownBy`), the reviewer's `arrangements_now` carries `not_coming`, and an assertion check that points at such an arrangement (`asserted_checks.not_coming`) is not held against the reply: that someone did not come is the code's to know, the reviewer only says which arrangement the player's words are about. A reply that ends after the time ran out with its people together is taken as neither.
- `turn.ts`: the GM's `ARRANGED` section (what stands for the people of the scene and the players; `NOW`, `UNDER WAY`). `panel.ts` and `ui/arrangements-panel.ts`: the inspector's 「有约在先」 section, where one can be taken away (a record like any other). `prompts.ts`: the review's part of the evaluate prompt and the request about what is open.
- A host is asked about each one made or moved (`Ask { arrange }`) and gets what was kept from `say` (`arranged`).

设定 (the setting graph in any turn) is a module of the same kind (`src/core/setting`, through `setting/index.ts`). The graph is the pack's section `setting`; a fight is one reader of it, this module the other:
- The reading itself is the kernel's (`kernel/setting-read.ts`, public as `query.inPlay` and `query.inPlayAfter`), so any host gets the same one; `read.ts` here only passes the engine's settings and words the section for the GM and the reviewer. Before the reply, the nodes the player's message names are found by code (a concept, a rule or an ability whose name, or one of its other names (`aliases`), stands in the text; what belongs to one entity only where that entity is in play), at most `settingNamedMax` (8) of them a turn; the kernel itself has no such number, it takes `most` from its caller. The walk starts from them: the named nodes whole, what they link to and what links to them in a line each, within a budget. With them goes what those acting are in the setting (the player characters and the people the message speaks of: the concepts they are linked to) and the rules those concepts come under, since a rule often stands between the thing named and the one who touches it. The GM gets it as a required section (SETTING IN PLAY); the reviewer gets the same read of the message and the reply, and reports a reply that plainly goes against it as a note that does not force a rewrite.
- What was named stays in play for the following turns without its name (`inPlayAfter`): each reply's record carries it on with a count of the replies that went by without the player or the reply naming it, and it is dropped at `settingCarryTurns` (3) or when the story jumps in time.
- What the reply itself names of the setting and was not given (`raised`) is in play for the next turn only, unless named again.
- What the message means without the name is read by a model (`setting/touch.ts`, task `setting_touch`; the kernel's `touch` step, `kernel/setting-touch.ts`): a message says the thing in everyday words, or shows a situation a rule is about, far more often than it writes a name, and no list of other names closes that. The request is the list of the setting's entries (every concept, rule, ability and precedent that is the world's own: id, kind, name, gist; then what belongs to those in the scene), and the message; the answer is ids with the words of the message that show each. The code keeps an id that was offered whose words stand in the message. It runs beside `extract_user` (not inside it: one question to a request), is kept with the message (`Interpretation.touched`), so nothing asks again on a replay, and is given to the reading as `touched`: each counts as named (tie `meant`). The list is the same for every message and stands first in the request, for a provider's cache. A failed request leaves what the names give.
- A name is an ordinary word too (a reply's "little angel" raised the entry for angels). The names code finds in the text are shown in the same request (`named`), and the answer may say of one that it stands there with another meaning (`not_meant`, with the words that show it): such a node is not named by that text (`Interpretation.unmeant`, the reading's `unmeant`). When it could be the entry, it is.
- The reply is read the same way, beside its review (`touchedByText` on each candidate): what the reply has in play by itself — the names that are meant, and what it shows without a name (`inText`) — gives `used` and `raised`. The two requests of a turn are worded alike and start alike, so they share one cached start. An id that is in none of the lists is asked about once in the same conversation (live: an entry's id made up from its name).
- The step is made to be answered without thinking first. A model that thinks goes through the entries one by one and weighs the doubtful ones over and over, thousands of tokens for a sentence, to the same answer or to none; a limit of tokens does not stop it (where the provider counts the thinking inside the limit, the limit is spent on thinking and the answer is empty: found with DeepSeek, 1.71.2; one provider that turns the limit into a budget of thinking had hidden it). So the kernel's step says `thinking: 'off'` for the caller to pass on, its limit (`touchRoom`, by the length of the text) is what the answer needs, and a long text is read a passage at a time, the requests beside each other, the readings joined (`touchPassages`, `joinTouched`; kernel `touch.prepareAll` / `acceptAll`; `touchedByText` does the same for a long message or reply).
- An ability is in play only when the one who does the thing is one of those who have it. The task says so, which is enough for a model that thinks first and not for one that does not (read against the whole list it takes the entry whose words are nearest). So each ability read by meaning is checked by a request of its own (`setting_holder`; `holderTurns`, `settleHolders`; kernel `checks` and `touch.settle`): who does it, what they are, who has the ability, whether anyone could do the same in the ordinary way. One that is not the doer's is left out; a check that fails leaves it in. The verdict is made in code from what the check read (`holderVerdict`): its fields are held to each other, and someone the records know (a line in the check's `people`) and do not show as one of those an ability is bound to — a kind of being, a class, a bloodline — does not have it, whatever the answer's last field says.
- A name said not to be meant is checked the same way (`setting_meant`; `meantTurns`, `settleMeant`; in the kernel among the same `checks`). Without thinking a model says "not meant" too easily (of a script that spoke of magecraft throughout, one reading in six came back with half a dozen such names), and what that loses is what the text plainly speaks of. The name stays out only when the check says so too; a check that says it is meant, or fails, lets it count. An id written as its whole line (`id | kind | name`) is read as that entry.
- A precedent is a ruling, a fight is a record (1.71). A human game master does not know a storyline: when a player tries something, what they cite is a ruling — "when such things met, this happened" — and a ruling belongs with the rules. So a node of kind `precedent` is told of the things of the setting, not of the people, has no `who`, and is linked to the concepts, rules and abilities it is a case of (`SettingIndex.casesOf`; an entity's own ability too). It lives in the setting pack, and comes to whoever has such a thing in play: `walkSetting` takes, of each thing a start has at depth 1 (is it, is linked to it, has it as an own ability), the `PRECEDENTS_EACH` precedents that fit best — the most of their things in play here, then the thing with the fewest precedents — whole when all its things are in play (it applies as it stands), else as a gist. So a fight of people nobody wrote is judged by the rulings of what they are. A node of kind `fight` is the record of one fight of the story's people (`who`, `event_id`, no links): part of their history, it comes only with them (`fightsOf`), and is the story's, never a setting pack's. The earlier design had one kind for both and brought the fights of others "of the same kind" by likeness (`alike`); that is gone.
- In a reading (`readSetting`), the precedents of what is named or carried come as gists (tie `link`, inward); one the message itself shows comes whole when it is touched: precedents are in the list the `touch` step reads. A fight's judge gets the same `touched` and `unmeant` as the reading, so a thing the message means without naming is a start of its walk too.
- Nothing is added to a turn with nothing in play.
- What was read is kept with the reply (`Interpretation.setting`, ids only): the nodes named with their words, those carried from the turns before, the nodes taken, those left out for the budget, and which of them the reply itself names. `docs/SETTING_GRAPH_PLAN_ZH.md` says what these records are for.
- The setting of a world can be a pack of its own, and a story's pack built on it (`game/compose.ts`, `composePack`; `dist/canon-compose.mjs`). A setting pack is a pack with a setting graph and no entities or events; a story's part names it (`setting_pack`, `included: false`) and holds only what is the story's (its fights as precedents, its dangers, the links that touch them, who of its people knows what the setting keeps secret); the two are composed into the one pack a game starts from, which has the setting pack's nodes beside its own and says which pack and version they are (`included: true`). Everything that reads the graph reads that one pack: nothing at run time knows of two files. The story's part alone is refused by `validatePack`. A pack with no events has no timeline: binding takes any start time, and nothing speaks of coverage (`events.size` decides, in `engine.ts` and `context.ts`).
- A node may say what must be so for it to hold (`premise`: for a thing of one organization, one place, one incident, written as conditions). It is given with the node in every form — whole, as a gist, to the fight's judge, in the inspector — and the section tells the narrator that such an entry holds only where its premise is so in the story, as the world stands or as the story has brought it about.
- For any host: `query.inPlay` is this whole reading in one call (texts, who is there, who acts, what is carried, the budget, how many starts at most) and says of every node why it is there (`tie`: named by which words, carried, what someone is, or reached over which link); `query.inPlayAfter` gives what stays in play for the next turn. The two steps it is made of stay public too: `query.named` and `query.reach` with `inward`.

NSFW 模式 (the world holds back while the player wants a scene uninterrupted) is a small module of the same kind (`src/core/nsfw/index.ts`):
- Only the player turns it on and off, with the button at the top of the inspector; it is kept with the game (`Campaign.nsfwMode`). Nothing reads it from the text.
- While on, the engine leaves out every way the world reaches the player: the integrate task is not run, no world reaction, no required contact, no grudge or danger, no chance companion event, no pack hook or 关注; the GM gets the PRIVATE SCENE instruction. What was due waits for the first reply after it is turned off.

Graph A (pinned pack), the actual history ledger, Graph B (projection = reducer state over baseline + ledger) and future plans are separate types and namespaces. Indexes are rebuildable projections; the selected transcript + pinned pack + binding seed are the only authorities.

## Source of truth and replay

1. `readTranscript()` gives `[ {messageId, variantId, contentHash, role, text} ]` from `message.extra.canonEngine` ids (assigned once; duplicates from native copies get fresh ids). The hash covers role, author, text and attachments.
2. Each variant has stored **interpretations** (records, state claims, player actions with authorizing quotes, source dependencies, scene time, offscreen basis).
3. `replay()` applies bootstrap records, then each message's interpretation in order, then any **manual records** the player added (*强制完成*) right after the message that was last when they were made (at the end if that message is gone). Validity per message is checked deterministically: source dependencies and agency authorizations (always), presupposed state, duplicate canonical dispositions, offscreen precondition assumptions, time monotonicity, and whether it touches entities whose history changed earlier: the replay keeps, per entity, a running digest of the earlier messages that are about it (`WorldState.told`), and an interpretation carries the digests it was examined with (`basisScope`) — it holds only while they are the same, so the same chat gives the same answer whatever was rebuilt, failed or cancelled in between. An interpretation validated against the identical prefix state and the same digests is reused (fast path) — still subject to the dependency check. A fact changed by what joins or leaves it (`add`/`remove`) is worked out again when a record is put in at an earlier story time than changes already there (an event recorded at the start of its window).
4. The first message without a valid interpretation is (re)interpreted by a model task against the new prefix (user: extraction; GM: discovery + retrieval + evaluator in `retained` mode). An incompatible retained message becomes an editorial **conflict**: its text is kept, generation pauses, nothing is invented to justify it.

Unchanged prefixes therefore replay with zero model calls; edits of either role at any position, deletions, swipe selection, reload and branch switches all reduce to "replay the selected transcript".

## One foreground operation

```mermaid
sequenceDiagram
  participant U as User (native Send/Swipe/Regenerate/Continue)
  participant ST as SillyTavern
  participant E as Engine
  participant M as Model (ST connection)
  U->>ST: native action
  ST->>E: GENERATION_STARTED (capture prior reply) / generate_interceptor
  E-->>ST: abort native generation
  E->>E: lock, settle, reconcile (rebuild dirty suffix), capture fences
  E->>E: Horae freshness barrier (wait / reanalyze / exclude)
  E->>M: plan (only when needed; ≤2 ordinary + 1 forced)
  E->>E: pre-generation retrieval (mentioned ∪ causal ∪ scene) → context packet
  E->>M: private draft (Generate quiet + engine context)
  loop initial + ≤2 repairs
    E->>M: whole-draft discovery
    E->>E: fresh retrieval over the full ledger (+ deterministic name/occurrence scan)
    E->>M: evaluator / final narrative review with fetched records
    E->>E: interval adjudication if the draft advances time (re-review with staged history)
    E->>E: deterministic gate + coverage manifest bound to the candidate hash
    E->>M: repair draft with violations + facts (if needed)
  end
  E->>E: fence check
  E->>ST: journal → saveReply (native events; Horae sees accepted text only) → verified save
  E->>E: apply delta, deterministic replay, save
  E->>M: impact assessment (post-commit; may mark plan stale / set banner)
```

Model requests inside the operation: steps that do not wait for each other are asked for at the same moment (the reading of the player's message beside what it means of the setting, the passages of a long text, each check of a reading, what the reply means of the setting beside its review). The tavern adapter (`StModel`, `src/hosts/sillytavern/st.ts`) sends them according to how they travel. A request through a connection profile is a plain request that uses nothing the tavern shares: such requests go out beside each other, at most `BESIDE` (four) at a time. A request through the tavern's own generation, and the story draft, use shared state (the settings swapped in for the request, the stop button): they go one at a time, and never while requests of the other kind are out. The review of a reply stays one request: split into parts it was faster by a few seconds and cost 63% more input, with nothing more found (CHANGELOG 1.72.0).

Forms of address in a draft (`src/core/runtime/address.ts`): before the review, what the people of the draft call each other is read by two requests of their own (`address_uses`, asked without the forms on record; `address_said`), compared in code with the forms the relations have, and a wrong one is replaced where it is said: a word, not a reason to write the reply again. The review reads the text as it will be kept. They are asked beside `discover` for the draft as it came (`discoverReply` keeps the answer for the review).

## Retrieval (WORLD_STATE_CONTEXT_CONTRACT)

`retrieve()` builds the union of
- **mentioned** history: references from the user extractor / draft discovery resolved by exact identity (names, aliases, ids), occurrence reference phrases, lexical IDF search (words + CJK bigrams) and model-provided candidates from an occurrence catalogue; indirect person references resolve through matching occurrences to their actors;
- **causal** history: the records that established the current values of every relevant entity's facts, plus their transitive supported causes; parent/containment entities;
- **scene/entity constraints**: current facts with validity, support summary, explicit UNKNOWNs, uncertain transitions, parent constraints.

The packet gives the model record **content** (account, actors, actual outcome, causes, later changes, visibility/knowledge boundaries, evidence), canon statuses (`occurred/diverged/omitted/pending/future/unscheduled` — never presenting unfulfilled canon or plans as history), deviations, HARD obligations, ready plan steps, opportunities, and the exact player scope. Required sections are never truncated (compact mode first, then an explicit capacity error); optional sections are dropped first.

After generation the same retrieval runs again on the **whole candidate** (discovery + a deterministic floor: every known entity name and occurrence phrase in the text gets a lookup and an explicit review item). The evaluator receives this expanded context; every discovered claim needs a verdict; contradictions block; the coverage manifest is bound to the exact candidate hash, revision, scene checkpoint and staged overlay. Each repair repeats everything.

## 称呼: whom the words of the story mean

A turn is read by several steps: the reading of the player's message (`extract_user`), what of the setting it means (`setting_touch`; for each ability among it whether it is the doer's: `setting_holder`; for each name it calls not meant whether that is so: `setting_meant`), who a fight's newcomer is (`combat_who`), the reading of the reply (`discover`), its review (`evaluate`) and the gate, and the fight's ruling. Each of them meets words for people and things — a description such as 「金发混混」, another name, an id a model wrote. There is one table of whom such words mean, and one lookup (`WorldIndex.whoIs`); no step matches names on its own.

- **Written by the step that found them** (`LedgerRecord.names`, record kind `naming`, `kernel/names.ts`): a reading's reference with one candidate, by words that are not already a name of theirs (never a pronoun); a fight's newcomer identified as a person of the world (with why); a reply's newcomer the review says is someone known (`same_as`). They belong to the message or reply that wrote them, so an edit, a swipe or a deleted message takes them away with it.
- **Of whom**: people, organizations and objects (`NAMED_KINDS`) — who words mean. Not places or anything else: 「宿舍楼下」 (below the dorm) and 「隔壁宿舍」 (the room next door) were written down as 宿舍, and nothing reads a place's words through the table. Such words are not written down, and bindings to them from before are left out when read; within the turn that reads them they still find the place (the step's own words).
- **How long**: words found in the text are the latest step's, renewed whenever they are used for the same one again, and over `SCENE_GAP` (180) minutes of story time after their last use — another blond thug next week is someone else. A text that moves time on (a time skip in the player's message, a reply whose scene ends hours later) is read at that time. The player's own word in the panel (`source: ui`) stands over the text and holds until taken back; words the player says are not someone (`removed`) are never them from the text again.
- **The lookup**: an id is itself (a runtime id cut short too); this turn's own words first, then the table, then names (`resolveEntity`; `exact` without containment), leaving out what the player denied. A name the player character shares with someone (神光爱丽丝 and 爱丽丝·异典 are both 「爱丽丝」) is the player character unless the text names the other by a name of their own; an id a model gave for words of a text is read the same way (`readIds`), never for a closed list of ids such as a ruling's fighters. The deterministic scan (`scanEntities`) finds the table's words and applies the same rule.
- **Who a newcomer is**: the people the player's message brings in without a name (a fight's newcomers, and outside a fight the people the reading described but could not say) are told apart the same way: one the message's references already name, one holding an object the world says someone holds now, else a call with candidates (`combat_who`; each newcomer gets their best candidates in turn). A newcomer of the reply holding such an object is that one too, unless the reply names them besides. What is found is written down as 称呼.
- **Told to the models**: the registry of every reading step lists the words in force (and the player's denials); the ruling gets each fighter's and bystander's `called`.
- **The panel**: 检查面板 → 世界 → 称呼 shows the words in force (whom, which step, the quote, until when), lets the player make words mean someone from now on, say they are not someone, or take back their own word.

The Persona card's own people and places (`integration.ts`) and names typed into the panel are resolved by name only (`resolveEntity`): they are not words of the story.

## Paying for model input once

DeepSeek (and other providers with a prompt cache) charge a small part of the price for input that starts a request
the way an earlier request started. What a request shares with an earlier one counts only from its first character
up to the first difference, so the layout of a request decides what is paid in full:

- `taskMessages` (model.ts) orders a task's input fields by `cacheOrdered`: what holds for the whole game (Persona,
  HARD register, plan) first, then the large context (retrieved history, entities), then what changes with every call
  (registry, references, claims), and last the thing the call is about (the reply, the message, the time).
- A task's instructions are the same every call; an instruction for a field that is only sometimes given is included
  anyway (the review's chance events), so the instructions never differ from turn to turn.
- Not done, measured (2026-11-25): the retrieved history changes by about half from one turn to the next (records
  are found by what the turn mentions), so no order of its records keeps a long shared start across turns.

## 历史包备忘: an answer is not paid for twice

Binding a pack calls no model: it is read, checked and indexed by code. What a new game pays for first is the model reading of the Persona against the world (`profile`, `affiliations`, `persona_abilities`) and the check of the lorebook and the pack's texts against this game's 本局设定 (`world_check`, live 45–115 calls, most of a first turn's cost). None of it is the pack's alone, so none of it can be done when a pack is imported; but a new game with the same pack, Persona and lorebook asks exactly the same questions.

- **The memo** (`runtime/memo.ts`, `HostPort.memo`): answers kept per pack (ST: `canon-memo-<hash>.json` beside the pack in the user's files, removed with the pack; web: the browser's pack store). A key is a hash of everything a question is made of, the task's instructions included: a changed prompt, pack text, Persona or lorebook entry is a new question.
- **What is kept**: a whole Persona reading (its exact input); the lorebook check per text (the changes, the player's name, the text and its time), so an edited lorebook entry is the only one asked again; whether a companion knows their next canon event (`foreknow`, per pair: the pack's story alone).
- **本局设定 is read on its own** (`world_changes`: the Persona, the world's description and the lorebook background, nothing that depends on the time). The rest of the Persona reading is given the organizations' people at the game's start and is read again for another start time; the changes are not, so a game started at another time takes the same changes and every verdict made for them. The check is given the player by name only, for the same reason.
- **Not history**: each game keeps what it used in its own chat as before; the memo only saves the call, and losing it loses nothing but the saving. A failed or left-out answer is not kept. 重新检查 asks every text again and keeps the new answers.
- The turn's timing line says how many answers were reused (沿用 n 条).

## Deterministic gate (summary)

Evidence quotes must exist in the candidate; entities/predicates/values are type-checked against pack + runtime registry (new entities get code ids; known identities cannot be renamed into new ones); time cannot move backwards outside flashbacks; a near HARD event's exact required outcome (one of the next two pending HARD events or within 2 days; a real change, not the value already holding) can only be produced by that event's own occurrence inside its authored bounds with a reviewer-confirmed depiction — other values of the same fact are ordinary story; crossed HARD deadlines must be realized onscreen or by staged offscreen adjudication; an end-time range that reaches a HARD checkpoint the reply does not depict is taken as ending before it (its lower bound already lies before; the event stays due); narrated player actions need a verbatim authorizing quote from the user's message; presupposed state is checked at the claim's own checkpoint (flashback claims at their time), including containment in destroyed parents (partial damage does not imply destruction; explicit exceptions win); a claimed change cannot validate itself without its own occurrence; engine labels/JSON in prose are rejected; plan enactments need an occurrence and evidence.

## Planning and convergence

Rolling detailed plan for the next two pending HARD anchors plus any anchors flagged by impact; compact register for the rest. The planner also receives, as context only, the starting situation of non-HARD original events of the next 24 hours (so its steps do not make anyone act on knowledge they would not have yet, and secret HARD outcomes get routes out of public view) and the player's *关注* events, for which it may add up to two non-binding steps that give the player a chance to be present. Replanning triggers: no plan, stale plan after a source change (revalidated by assumptions), a protected anchor's prerequisite truth value changed, an expired unenacted step, a protected anchor fulfilled, impact assessment (`replan` or non-local scope), or a diagnosed large-scale change (a `world` entity no longer exists while a protected anchor depends on it) which authorizes **forced convergence** directly. Otherwise forced mode is authorized only after validated ordinary proposals failed. Plans are validated (no dropped/renamed/rescheduled/weakened anchors, no alternate worlds, no player consent, times within bounds, extraordinary means only in forced mode; an effect contradicts an anchor's outcome only when its step serves that anchor or is still running at its deadline — intermediate states before it are allowed; mistyped effects are repaired or dropped, and a forgotten protected-anchor id is added). Plans are intentions; they never change facts. HARD obligations are additionally enforced at their checkpoints by the gate/adjudicator even without a valid plan.

## Narrative integration (the world reacts to the player)

`src/runtime/integration.ts`. Campaigns bound from 1.4.0 read the standard Persona once (task `profile`) into a checked profile revision; its player/organization/place runtime entities enter history as a `persona_seed` manual record. A changed Persona is reported; the player updates the identity from the current position or keeps it, and older messages keep the revision they were written with (`profileAt`).

- **Shared player context** (`playerContext`): identity, organizations and places with their current state, connections, knowers with levels, the player's actual history (every occurrence with the player's entities, the ones with the candidates' people always kept) and decisions. The HARD planner gets it too (P0) and replans when `playerContextHash` changes.
- **Decisions and contacts** are records in the interpretation of their message (`engagement` on the player's message, `world_contact` on the reply), so replay handles edits, deletions, swipes, continues, branches and failed saves. `engagementView` gives the current stance per scope: joined/accepted/reopened lift a refusal of exactly that scope (an event joined lifts an arc refusal for that event only), a single act (`limited`) lifts nothing, a deferral ends at its time.
- **Suggestions** (`integrate`, run in parallel with the planner, cached by the hash of everything they depend on) are checked by `checkOpportunities` and filtered again by `selectOpportunity` against the current decisions. They are never history and are not PROPOSED ACTIONS (a time skip never executes them). 关注 and pack hooks are inputs of this task; the legacy GM lines remain for campaigns without integration and as a fallback, without declined events.
- **Review**: the reviewer receives the decisions, the offered contact and recent contacts; it records contacts and reports `engagement_pressure`, which the gate keeps out of its HARD-noise filter.

## SOFT / FREE events

Non-HARD canon is default history, never planned toward:

- **GM context.** Events whose window is open (and whose preconditions are not FALSE) are listed as under way. The `起因` part of the next 24 hours of non-HARD events is given as *where other characters stand*: what they know, want and are doing — explicitly not obligations, with an instruction not to steer toward them. Player-focused events (*关注*) get a section asking for natural in-world chances to be present, from 24 hours before their window until it ends; focus is removed once the event is settled or its window has passed.
- **Reviewer.** The non-HARD events open around the scene (`canon_events_now`) are always passed, so a depicted one is recorded with its id (occurred / diverged) instead of as an ordinary scene beat.
- **Settlement when the window closes.** Preconditions TRUE and no actual play involving the event's people since 2 days before its window → recorded deterministically along the original route (no model call). Play involved its people → the model judges it from that play (as written, diverged, omitted), falling back to the original route. A prerequisite that happened differently (`diverged`) makes `occurred` conditions UNKNOWN, so the model judges with the actual account of that prerequisite. Preconditions FALSE → omitted with the reason. HARD events are never omitted.
- **Force complete.** A manual record (`origin: intervention`, `override: true`) marks the event occurred with its effects and HARD outcomes, replacing an earlier disposition; active plans become stale.

## Story time

The clock moves only through time-advance records (scene end of an accepted reply) and never backwards. The reviewer estimates how long each reply takes; explicit times in the text win. With a scene tracker the host provides (SillyTavern: Horae) installed and fresh, a new reply (not a swipe/regenerate/continue) starts no earlier than the tracker's story time at the end of the previous reply, if that is later than the engine clock and at most 3 days ahead (`followTrackerTime`).

## Scene boxes

With scene grouping on, the reviewer may file a beat under the current box (`continues`). The gate enforces the box limits (at most 4 beats, 90 minutes, one place) whatever the reviewer says, and the graph splits older chains by the same limits. Canon events never continue a box.

## Durable recovery boundary

ST and Horae are not one transaction. The guaranteed invariant: a rejected draft never enters chat, Horae, memory or the ledger. A commit writes a journal (with the full interpretation) into chat metadata before `saveReply`; ST persists chat + metadata in one file, so after a crash either the reply and its journal are durable together (journal finalized on next load) or neither is (journal discarded, regenerate prior restored). Native rendering callbacks (e.g. Horae's background analysis) may save the chat themselves; this is safe because they save the same in-memory chat/metadata. Saves are serialized through ST's own save path and verified by reading the file back; a failed save is reported (`unsaved`) and cleared only by a verified successful save.
