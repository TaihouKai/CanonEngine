# Canon Engine — persistent and model-response schemas

These runtime schemas are separate from the authored pack schema (`schemas/canon-pack.schema.json`, version `1.0.0`, unchanged). Source of truth: `src/core/runtime/types.ts`, `src/core/kernel/types.ts`, `src/core/game/types.ts` and `schemas/runtime/*.schema.json`.

## 1. Where data lives

| Location | Owner | Content |
| --- | --- | --- |
| `chat_metadata.canonEngine` (saved inside the ST chat file) | Canon Engine | The whole campaign: pinned pack snapshot + hash, binding, bootstrap seed, interpretations, active ledger projection, plans, coverage manifests, journal, recovery state, UI preferences |
| `message.extra.canonEngine` (and `swipe_info[i].extra.canonEngine`) | Canon Engine | `{ mid, vid, commitId? }` — opaque message id, variant id, accepting commit |
| `extension_settings.canonEngine` | Canon Engine | Global preferences: analysis connection profile and extra request parameters, reply length, scene grouping, follow Horae time, limits, timeouts, budget, task temperature, debug, UI language, default inspector state |
| `data/<user>/user/files/canon-pack-*.json` | Canon Engine | Pack library (imported packs; each chat still pins its own snapshot) |
| `localStorage["canonEngine.writer.<sessionId>"]` | Canon Engine | Single-writer heartbeat for this browser profile only (not authoritative data) |

Nothing else is written. Unrelated metadata and other extensions' fields are preserved. Because the campaign is inside the chat file, ordinary ST chat backup/export preserves it; browser storage is never the only copy.

## 2. `CampaignData` (`chat_metadata.canonEngine`)

| Field | Meaning |
| --- | --- |
| `storageVersion` (1), `engineVersion` | Format versions; a newer storage version is refused on import |
| `enabled` | Per-chat switch ("Disable for this chat") |
| `sessionId` | Campaign identity, kept across renames and branches |
| `branchId`, `parentBranch` | Editorial branch identity. A native ST branch (new chat id **and** new integrity slug) gets a new `branchId`; a rename (same integrity) keeps it |
| `chatId`, `integrity` | Last seen ST chat file name and integrity slug (rename/branch detection) |
| `packRef`, `packHash`, `packVersion` | The pinned pack: `packRef` `{ packId, version, title, file }` points at its copy in the pack library (ST user files); `packHash` (SHA-256 of normalized canonical JSON, entity sets sorted) is checked whenever it is loaded, so editing or replacing the file never changes a running campaign — a different file is refused and reported as missing. Chats bound before 1.16.0 (and hosts without a pack store) carry `packSnapshot`, the whole pack; it moves to the library the first time the chat is opened. Backups always carry `packSnapshot` |
| `binding` | `startTick`, optional display `originDate` for day 0, `startLabel`, `examinedMessages`, `unresolved`, `mode` (`new`/`existing`) |
| `bootstrapRecords` | Pre-transcript seed: baseline facts + canonical history adjudicated up to and including the start minute (an event whose window ends at the start minute is settled here, as the gate would call it due) + start clock. The first message's rebuild falls back to this, never to an old first-message snapshot |
| `revision` | Increments on every accepted source change / commit |
| `acceptedHead` | Last accepted commit id |
| `transcriptFingerprint`, `manifest` | Ordered source manifest `[{messageId, variantId, contentHash, role}]` and its chained hash. Compared on every event, reload, chat change and before generation/commit |
| `interpretations` | `{ "<mid>:<vid>:<contentHash>": Interpretation[] }` — the per-variant source interpretation cache (see §3). Inactive swipes keep theirs, so switching back needs no model call |
| `ledgerRecords` | Active ledger projection (rebuildable, kept for inspection/backup) |
| `planRevisions`, `activePlanId` | Plan history (§5) |
| `manifests` | Coverage manifests of accepted replies only (last 40) |
| `pendingTransaction` | Commit journal (§6) |
| `recoveryState` | `ok` / `conflict` (editorial, with message id/index and reason) / `error` (with error kind) / `unsaved` (persistence failure) |
| `uiPreferences` | `inspectorOpen`, `spoilers` |
| `godMode` | 上帝模式: `true`, the player's acts are what happens; absent or `false` (default), they are attempts — whom a pending HARD event needs alive (its outcomes' people and its essential cast) is not killed, and what it is about is not ended |
| `configRevisions` | Audit of binding/config changes (bind, enable/disable, branch, rename, pack update, force complete) |
| `manualRecords` | Records the player added by hand (*强制完成*): `{ afterMessageId, record, at }`, replayed after that message (at the end if it is gone) |
| `focusEvents` | Event ids the player marked *关注*; pruned when the event is settled or its window has passed |
| `integration` | `{ since }`: narrative integration is part of this campaign (set for chats bound with 1.4.0 or later; older campaigns keep working without it) |
| `playerProfiles` | `ProfileRevision[]` `{ rev, afterMessageId, profile, createdAt }`: the player's profile read from the Persona, one revision per identity change, in effect after its anchor message (`null`: from the start). `profile`: `personaName`, `personaText` (the standard Persona description it was read from), `personaHash`, `source` (`standard_persona`), `playerId`, `summary`, `publicIdentity`, `affiliations[]`/`places[]` (entity ids: pack ids or `rt.org.*`/`rt.place.*`), `resources`, `goals`, `relationships[]` (`basis` persona_stated/implied), `knowers[]` (`level` exists/identity/secrets, `basis`), `uncertain`, `notes` (what the controller dropped and why). Its runtime entities enter history through a `persona_seed` manual record |
| `personaKeptHash` | A Persona the player chose to keep out of this game (no "identity changed" prompt for it) |
| `integrationCache` | Derived, rebuildable cache of the integrate task: `key` (hash of everything it depends on), `tick`, checked `opportunities[]`, `assessments[]`, `dropped[]` (with reasons). Never history |

Story time is an integer tick `day * 1440 + minute` (signed day). `StoryTime = { lo, hi, precision }` keeps uncertainty; `lo == hi` is a point.

## 3. `Interpretation` (one message variant)

| Field | Meaning |
| --- | --- |
| `key`, `messageId`, `variantId`, `contentHash`, `role` | Source identity. The content hash covers role, author name, exact text and attachment identity |
| `commitId`, `origin` | `engine_commit` (accepted by a managed operation), `extraction` (existing/edited message), `retained_reeval` (re-checked after an earlier edit) |
| `records` | Ledger record drafts derived from this message (§4) |
| `intents` | Player attempts/dialogue/beliefs (not facts) |
| `stateClaims` | Facts the GM text presupposes (checked deterministically on replay) |
| `playerActions` | Player actions narrated by the GM with the authorizing user quote |
| `dependsOn` | Source dependencies `{messageId, contentHash}` (e.g. the user message a reply answered) |
| `sceneEnd`, `flashback`, `sceneEntities` | Scene end time, flashback framing, depicted entities (next turn's scene scope) |
| `offscreenBasis` | Crossed canonical events adjudicated with this reply and the precondition truth value they assumed |
| `basisScope`, `named` | What it was examined against beside the state hash: per entity it is about or names, the digest of what earlier messages had told about that entity (`WorldState.told`). Valid only while both are the same |
| `planId` | GM reply: the plan it was written and settled under. Examined again later, its offscreen events are settled with that plan (the newest reply without one: the plan in force; an older one: none) |
| `banner` | Spoiler-free major-deviation banner bound to this variant/commit |
| `basisStateHash` | Hash of the prefix state it was validated against (fast replay path; dependencies are still re-checked) |
| `conflict` | Present when the message cannot follow its (edited) prefix: an editorial conflict, never a diegetic event |
| `configRequests`, `declines`, `warnings`, `manifestId` | Out-of-character requests (never applied), participation declines, diagnostics, coverage manifest id |

## 4. Ledger record (`LedgerRecord`)

Required fields: `recordId`, `commitId`, `branchId`, `sequence`, `kind`, `storyTime`, `sourceRefs`, `factsSetOrUnset`, `eventOccurrenceIds`, `visibility`, `summary`, `evidenceKind`.

- `kind`: `initial_bootstrap`, `user_assertion`, `enacted_action`, `world_event`, `canon_occurrence`, `canon_disposition`, `authored_intervention`, `time_advance`, `participation_decline`, `runtime_entity`, `configuration_revision`, `persona_seed`, `engagement`, `world_contact`, `scene_frame`, `combat`. Models can never create `initial_bootstrap`, configuration or `persona_seed` records.
- Narrative integration: `persona_seed` carries the player's runtime entities (no occurrence; `evidenceKind: bootstrap`). `engagement` (on the player's message, or a manual record from the panel) carries `engagement: { scopeKind (event/arc/faction/contact/storyline), scopeRef, scopeLabel, stance (declined/deferred/accepted/joined/limited/ooc_suppress/reopened), quote, until, source (player_message/ui) }`. `world_contact` (on the GM reply) carries `contact: { scopeKind, scopeRef, scopeLabel, opportunityId, contactKind (invitation/request/information/probe/hostile/consequence/encounter), actors, quote }`. Both live in the interpretation of their message variant, so swipes, edits, deletions and branches replay them like any other record.
- Time frames: `scene_frame` (on the GM reply whose reviewer reported `scene_frame`, or a manual record from 当前时空) carries `frameId` (a pack frame id or `main`). The reducer keeps the latest one as `WorldState.sceneFrame`; like every record it belongs to its message variant, so swipes, edits and deletions replay it.
- 战斗: a record may carry `combatLinks` (an entity gains or loses a link to a node of the setting graph: `{entity, node, label, removed?, source, quote?}`), `statuses` (states: `{entity, text, count?, until?, node?, removed?, source, quote?}`; a state with the same text replaces the one before, and `removed` ends it), `styles` (a changed 对抗倾向), `fight` (`{ongoing, participants, source: player/engine/ui, why?}`) and `witnessed` (who saw which ability, `{node, part?, who}`: they become its knowers). `source` ranks ui > persona > play > pack > fill (`fill` is what the judge filled in for someone the sources say nothing about). The judge's ruling for a turn is a record of kind `combat` on the player's message, at the time the fight happens. The reducer keeps them under `WorldState.combat`, read by `combat/state.ts` (`linksOf`, `statusesOf`, `styleOf`, `fightNow`, `knowsNode`, `walkCombat`).
- 主动敌对: a record may carry `grudges` (`{holder, why, quote, comes, ended?, source}`: someone holds a grudge against the player and comes from `comes` on; `ended` avenged — a fight with them began —, reconciled, or ui; the latest per holder holds) and `danger` (`{node, place}`: a danger of the setting came to the player at the record's time). Kind `hostility` is the panel's. `renames` (`{id, name}`): someone the game knew under another name or a description, now named (runtime entities only).
- `sourceRefs`: `{ messageId, variantId, contentHash, spans: [{quote}] }`. Quotes are verified verbatim (case-insensitive, whitespace-normalized) against the source text.
- `evidenceKind`: `direct`, `attempt`, `quote`, `hypothetical`, `dream`, `belief`, `outcome`, `adjudication`, `bootstrap`.
- Canon records add `packEventId`, `disposition` (`occurred`/`diverged`/`omitted`), `dispositionReason`, `adjudicationId`, `triggerCommitId` (the time-advance commit that caused an offscreen adjudication), and `override` (a forced completion replaces an earlier disposition). For `occurred` preconditions a `diverged` event counts as UNKNOWN (judged by the model), not as false.
- `occurrences[]` (`Occurrence`): `occurrenceId`, `title`, faithful `account`, `actors`, `affected`, `locations`, `time`, actual `outcome` deltas, supported actual `causes` (occurrence ids — distinct from source dependency), `refPhrases` (aliases for later mentions), optional `packEventId`, `origin` (`player`/`gm`/`canon`/`offscreen`/`bootstrap`/`intervention`), `visibility`.
- `runtimeEntities[]`: code-assigned ids `rt.<slug>.<random>`; a model can propose names, never ids, and cannot reuse a canonical id or rename a known identity.

The reducer is pure and idempotent (a record id applies once). Occurrences are kept separate from fluent facts; a later reversal changes state but never deletes the occurrence. Missing facts are UNKNOWN.

Every fact a model task records with op `set` — `evaluate` transitions, `adjudicate` effects, `extract_user` asserted facts — says how long it holds: `until` is `"lasting"`, `{minutes}` (hours and days written as minutes; "30m", "2小时", `{hours}` are read too) or `{event}` (a canon event of the pack that is not over yet), read by code (`runtime/ends.ts`). It is optional in the task shapes, so a missing one never sends the whole analysis back: what is missing or unreadable is asked of the same model with the `ends` follow-up. An offscreen result that is the pack event's own effect takes the pack's end; who joins or leaves (`add`/`remove`) lasts by its nature.

A `FactDelta` `set`/`add`/`remove` may carry `until` (a pack effect always does; `"lasting"` is the same as none): `{ minutes }` gives its transition an `end` tick, `{ event }` an `untilEvent` (the end is that event's settlement, or the end of its window when it is never settled). A fact is read as the latest transition at that time that is not over; when one is over, the one before it holds again (`factAt`, `transitionOver`). Facts that end by themselves do not count as the player's lasting state (`playerContextHash`).

## 5. Plans

`PlanRevision`: `planId`, `worldRevision`, `sourcePrefixHash`, `mode` (`NORMAL`/`FORCED_CONVERGENCE`), `protectedAnchorIds`, `assumptions` (with optional fact references), `rationale`, `risks`, `steps`, `inadequacyNote`, `status` (`active`/`stale`/`superseded`), `preconditionSignature` (truth values of protected anchors' original prerequisites; a change forces replanning), `playerContextHash` (profile revision, the player's decisions and the lasting state of the player's own entities; a change forces replanning).
`PlanStep`: `step_id`, `actors`, `targets`, `earliest`, `latest`, `prerequisites`, `action`, `intended_effects`, `visibility`, `knowers`, `depends_on`, `means` (`ordinary`/`extraordinary`), `serves_anchor`, `status` (`proposed`/`ready`/`enacted`/`invalidated`), `enactedBy` (record id). A step is enacted only by a committed record that cites it with evidence.

## 6. Commit journal (`pendingTransaction`)

`{ commitId, operationId, predecessorRevision, sourceFingerprint, targetHash, opType, interpretation, priorReply?, phase }`. Written before native publication; the publish save persists chat + journal atomically (one ST chat file). After the engine delta is saved the journal is cleared. On reload/next reconcile: if a message with the journaled variant id exists, the commit is finalized; otherwise it is discarded (and a regenerate's prior reply is restored). A failed save never reports success; `recoveryState: unsaved` stays until a save succeeds (Retry). A reply that was published but whose save failed is in the conversation and in the journal: Retry (and the next rebuild) saves it, it is never written a second time; when the journal itself was lost, the reply is read as a message of the conversation. An operation whose chat was changed under it writes nothing into the other chat (not the reply it replaced, not its failure).

Changes from outside a turn (pack update or relink, binding, enable/disable, backup import, identity update, 本局设定 edits, a chat being loaded) are refused while a reply is being made, cancel the rebuild that is running and wait for it to end; they never run across one.

A turn never goes on without what it needs from the models: while HARD events are ahead, no valid plan fails the turn (`narrative_validation_failure`, Retry plans again); an offscreen event that is not HARD and gets no valid adjudication fails the turn (`invalid_model_json`) instead of being written as omitted.

## 7. Coverage manifest

`{ manifestId, sessionId, branchId, revision, sourcePrefixHash, packHash, operationId, candidateHash, sceneCheckpoint, overlayHash, entries[], suppliedContextHash, complete, gaps[], attempt }`. Each entry: discovered reference/claim span, kind, assertion label, resolved ids, disposition (`resolved`/`ambiguous`/`new`/`unresolved`), triggers (`causal`/`mentioned`/`scene`), lookups (occurrences, entities, canon events, explicit UNKNOWNs), checked flag. A candidate is accepted only when the manifest for **its exact content hash** is complete and the deterministic gate has no violation. Rejected attempts' manifests are not stored.

## 8. Request fences

Every model call belongs to an operation with fences `{ sessionId, branchId, revision, sourcePrefixHash, operationId, packHash, chatId, epoch }`. Before using any result and immediately before commit, all fences are compared with the current source; any native edit/delete/swipe/chat switch increments the epoch. AbortController is only an optimization.

## 9. Internal model task contracts (`schemas/runtime/*.schema.json`)

All tasks: one JSON object, `additionalProperties: false` everywhere (extra mutation fields are rejected), at most 3 attempts with the validation error fed back, then an actionable `invalid_model_json` error. Inputs are JSON data marked as untrusted fiction; prompts are in `src/runtime/prompts.ts`. Fixtures: `tests/fixtures/model/`.

| Task | Output (summary) |
| --- | --- |
| `extract_user` | input: the Persona in effect at that message (its profile revision; the live Persona for campaigns without integration) and `engagement_context` (decisions, recent contacts, near events/arcs, organizations); output adds `fight` (`state` none/starts/continues/ends, `participants`, `new_people[]` {name, description, quote} for people the message brings in, `why`), with input `fight_now`; output: `statements[]` (`asserted_fact` / `attempted_action` / `spoken_dialogue` / `belief` / `hypothetical` / `ooc_config_request` / `time_proposal` / `participation_decline` / `engagement` with `stance`, `scope_kind`, `scope_ref`, `scope_label`, `until`; verbatim `quote`, typed `facts` only for explicit assertions), `references[]` (direct/indirect/alias/pronoun with candidate ids), `scene_entities` |
| `combat` | the judge, run before the GM while a fight is going on (`WorldState` fight ongoing): input the pack's `basis`, what a walk from the fighters, those present and the place reaches (full text near, gist far; secret parts only for their knowers; in order: what they are linked to, the fighters taking turns; original fights between two or more of them; further out; at most 3 other fights each, those over in the story first — once over the budget the rest is left out), each one's states, what they hold (`holds`), what the world's record says of them now (`world_now`) and 对抗倾向, lore and Persona text about them, `canon_fixed` (the outcomes of the next HARD events — one of the next two, or one whose window opens within two days, and not yet open — about someone here, what they hold, or a thing at work in the fight: they do not happen in it), the player's message with its statements, recent turns and the time; output `joins[]` (people present who join of their own accord), `player_outcomes[]` (every outcome the player's message states: `stands` and, where it does not, the objective `basis` that stops it), `exchanges[]` (`actor`, `text`, `basis[]` {ref, quote}: a node id, a source ref (`persona`, `lore:<book>/<uid>`), `style:<fighter id>` or `world:<id>` (a line of their states, holds or world_now) with words of that source, or a `canon_fixed` ref `canon:<event id>` (words a source does not have are dropped), else `judgement`; `unsupported`), `statuses[]`, `witnessed[]`, `handovers[]` (`object` someone here holds, `to` a fighter, someone present or null: they become the object's `holder` facts; one that would bring about a `canon_fixed` outcome is left out), `stops[]`, `over`, `over_why`, `stop_at`. An outcome stopped without an objective basis (a node reached without filled-in links, a source's own words, a `world:` line, a `canon_fixed` line; never a 对抗倾向) is asked again with it standing. The ruling binds the GM (it only writes it up) and the review |
| `combat_fill` | before `combat`, only for fighters whose sources leave something empty: input the menu of the pack's concepts and abilities and what is known of each; output `people[]` `{who, links[{node, label}], style|null}`, recorded at the lowest source (`fill`) |
| `discover` | `references[]` and `claims[]` over the whole candidate (kind, assertion label narrator/new_event/belief/rumor/lie/hypothetical/flashback/dialogue/plan, temporal scope, optional `expected` typed fact) |
| `evaluate` | input adds `grudges_now` (the grudges in force), `canon_events_now` (open non-HARD events), `horae_time` (new replies only), `scene_grouping`, and with integration `player_entity`, `engagement` (decisions), `offered_contact`, `recent_contacts`; output adds `contacts[]` (quote, actors, kind, scope, opportunity_id) and may report a violation with code `engagement_pressure`; output adds `statuses[]` (states the reply shows begin, change or end), `fight` (`starts`, `participants`, `resolved_unruled`, `quote`: a fight the GM started) and `ruling_conflicts[]` (with input `fight_ruling`: where the reply goes against the ruling; embellishment is not a conflict); output: `decision` (retain/repair/conflict), `scene_end`, `flashback`, `time_evidence[]` (each expression of time in the player's message and the reply: `quote`, `kind` now/elapsed/mentioned, `at` {lo, hi} for now, `minutes` for elapsed — checked against the text and bounding `scene_end`, runtime/scenetime.ts), `claim_checks[]` (one per discovered claim), `transitions[]`, `occurrences[]`, `state_claims[]` (optional `at` time for flashbacks), `player_actions[]`, `step_enactments[]`, `new_entities[]`, `violations[]`, `hard_checks[]`, `grudges[]` (`who`, `why`, `quote`, `comes` {day, minute} or null: the next evening), `grudges_ended[]` (`who`, `quote`); `new_entities[].same_as` (the registry id of someone already known under another name or a description) |
| `adjudicate` | input adds `upstream_happened_differently` and `recent_actual_play_with_these_characters` when relevant; output: `adjudications[]`: occurred/diverged/omitted/postponed with time, account, actors, causes, typed effects, reason, `extraordinary` |
| `impact` | changed facts, affected anchors/steps (ids validated), scope local/global/unknown, severity none/minor/major, replan |
| `plan` | input adds `player` (the shared player context: identity, organizations, places, who knows what, lasting state, recent history, decisions — or the Persona's name and text without integration), `player_interests` (*关注*, only without integration) and `others_original_situation` (context only); output: rationale, protected anchors, assumptions, risks, mode, steps (see §5), inadequacy note |
| `profile` | the player's presence read from the standard Persona: `player` (name, aliases, summary, public identity), `affiliations[]`, `places[]` (with `existing_id` for known entities), resources, goals, `relationships[]` and `knowers[]` (with `basis` persona_stated/implied and knower `level`), `uncertain`; `nature` goes onto the player's entity (`aspects.nature`) |
| `persona_abilities` | after `profile`: what the player character can do, read into the same aspects as any person of the world. Input: the Persona, its public identity, the setting's own nodes (`id \| kind \| name \| gist`: concepts, rules, shared abilities) and the lorebook background. Output: `abilities[]` `{name, gist, text, parts[] {part, text, secret}, secret, links[] {to, label}, of}` and `setting[]` `{node, label}`; `of` names the power an ability is a use of. The code keeps each ability once (by name), takes its summary as what it does when no `effect` is given (an ability with neither is left out), resolves `of` by either name of the power (the one outside or inside brackets, else the one name that contains it), sends a use of a use to the power and leaves one that fits nothing, or a ring, an ability of its own (each said in the notes), gives it the id `<playerId>.<slug>`, makes a secret one (or part) known to the player and the knowers the profile says know their secrets, and keeps links only to the setting's own nodes; all go onto the player's entity (`aspects.abilities`, `aspects.setting`). A failed call leaves them without, said in the profile's notes. |
| `ends` | a follow-up asked in the conversation of `evaluate`, `adjudicate` or `extract_user` (its messages and its own answer), only for the facts it set without a readable `until`: `ends[]` `{ n, until, why }`. Up to 3 rounds (each with a retry of an unreadable reply); answers are kept round by round and only what is still missing is asked again; a model that still cannot say fails the turn (`invalid_model_json`, Retry) |
| `affiliations` | after `profile`: input `persona` and `organizations[]` (the candidates the code collects: the world's organizations the Persona names, those 本局设定 renamed, those the read gave — `ref`, name, aliases, about, members, `read` status/role or null); output `organizations[]` `{ ref, status: member/joining/former/none, role, leads, secrecy, why }`, which replaces the read's affiliations |
| `integrate` | input: the player context, `candidate_events` (near, in window, under way, 关注, the player's connections; with people/cast, status, original conditions now and the player's decision on it), engagement lines, recent contacts, 关注; output: `assessments[]` (direct_impact/opportunity/no_connection with reason) and up to 4 `opportunities[]` (scope, kind, direct_impact, actors, motivation, knowledge, contact, establishes, earliest/latest, priority, basis_refs) |

Retrieval, coverage and commit decisions are controller-owned; no task depends on provider function calling.
