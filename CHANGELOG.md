# Changelog

## 1.95.2 — 2026-12-27

Engine; kernel interface 0.23.2 (corrections; no call added or removed, some records and answers change). From a downstream game's closing review of 1.95.1, on what is written down when an arrangement's time runs out and on who is in a scene. Both findings reproduced as described.

- **What is written down when an arrangement's time runs out is so at that moment.** The record (`missed:<id>:<comes>`) was an event lasting from the arrangement's start to its end, and whoever acts in an event knows of it from when it starts: looking back to a minute into the arrangement, both knew how it would end. It is now an event of the moment the time ran out (`at` is `lapses`). Only this kind of event changes; nothing else about events over a stretch of time does.
- **The world's account, and what each person has of it.** "Whoever was there knows what was written" took having been there for having been there together: two people who came at two times were both made the doers of one event, and each learned of the other's coming (and the next reply was told it, also with a third person). The world's account keeps everything that was shown, under the same id. Where someone was shown there it is nobody's by that; each person who was there has an account of their own, `missed:<id>:<comes>:<who>`, written by the rule the arrangement's own projection already used (kernel `shownTo`): what was shown of themselves, of the others what was reported in one report with their own being there, and of anyone else only that they were not found — title, doers and words alike. Everyone has their own whether or not it says the same as the world's: which record someone has must not depend on what another did where they could not see it (a test compares two games that differ only in whether the other came after the first had left: the same knowledge, and the same request to the story model). The reminder a later reply gets is written the same way: each person with what they have.
- **Why someone did not come is theirs.** Where a fixed event of the story had someone, the account said where they were, and every party knew it. The world's account still says it and is known to them; the others have an account of their own that says they did not come. What is taken for granted where nothing was shown (they waited, the player character did not come: one account, known to all its people) is unchanged.
- **Being in reach of a scene is not being in it.** In a scene whose people the program told, someone it only named as knowing what the scene shows (`scene.knownTo`) and who acted in it — a voice on the telephone — counted as there, and an arrangement to meet in person was marked as met with no one having been asked whether they came. Who knows, who may act and who is there are three things now: what such a person says, does and undertakes is kept as theirs, and only being in the scene (`scene.with`, or brought in by the reply and let stand by the program) settles what takes being there (`met`, `came`, `away`). A conversation, where nobody said who is there, reads it from the texts as before.
- **A scene shows its people there together.** The report a text turn writes of who came listed only those newly shown; someone already reported there and in the scene now was not on it, so the others in the scene did not have their being there. It lists all of the arrangement's people in the scene.
- **Behaviour changes for a program:** the time of `missed:…` events; `knownTo` of the world's account is empty where someone was shown there (ask the person's own, `missed:<id>:<comes>:<who>`); a person's own account does not say where another was unless it was reported in one report with their being there; a reason of the story is not known to the other parties; someone named only in `scene.knownTo` does not come. No model request is added or removed. Saves load as they are; records written before are not rewritten. Upgrade notes: `docs/KNOWLEDGE_PROJECTION_ZH.md` section 九, `docs/ARRANGEMENTS_FOR_HOSTS_ZH.md`.
- **Tests:** `arrangements.test.ts` AN23, AN23b, AN23c, AN24 (new); AN5, AN7b, AN7l, AN10, AN13, AN13c, AN14, AN14b, AN15, AN17 (what they fixed of the old knowers and times). The two example programs that settle an arrangement print each person's own account.

## 1.95.1 — 2026-12-27

Engine; kernel interface 0.23.1 (corrections; no call added or removed, some answers change). From a downstream game's independent review of 1.95.0 (twelve tests, eight failing, all reproduced). The review asked for the architecture to be looked at from three sides rather than exit by exit; 1.95.0 said who may *read* what and left three things unsaid. The record, the objections and the notes for hosts are in `docs/KNOWLEDGE_PROJECTION_ZH.md`, section 8.

- **Who may write: a scene's reach.** With `scene.with`, the events of a reply were held to the people of the scene, and nothing else its reading recorded was: a review that named someone absent made them the one who did something (and so someone who knows it), someone who knows a thing about the player character, the holder of a grudge, a party to an arrangement, someone with a view of someone. The read table now has its dual, a write policy for every field of a record (it does not compile, and throws, where a field has none), and every record a reply's reading produces goes through it before it is kept, held to who the scene can reach: `scene.with`, `scene.knownTo`, the player characters, someone the reply brings in and the program lets in, someone the reply introduces, whoever the world sent. What falls on someone outside is left out and the thing itself is recorded without them; what they knew before stays as it was. Three grounds keep someone outside their part: an event of the original story has its cast and its pack's knowers, something of the past was done by whoever did it, and a party to an arrangement stays one when it is moved. A phone call or a shout through a wall is the program's to say, with `scene.knownTo`.
- **When it happened and when someone came to know of it are two things.** Something of the past told in a scene (an anecdote) was recorded as known to the scene's people from the time it happened. With `scene.with` it is now recorded at its own time, known from then to whoever did it, and those who hear of it come to know at the scene's time (`scene.knownTo: 'public'`: public from now). In the kernel, several entries making one event public made it public from the first one *written*; it is the earliest *time*, in whatever order, and never before the event.
- **What several people know together is no more than one of them knows.** A projection for several people kept a cause wherever both events were known to *someone*: one who knew only that the key was hidden and one who knew only that it was missed were told, together, that the one came of the other. What ties two events (a cause, what one carries on, a link of the game's) is kept only where one of them knows of both; the two events are still there. The narrator's request says whose it is ("not public; that it is why is known to: …"). The events a `knows` rests on and the reasons of an arrangement are filtered the same way.
- **A projection is always made from the world.** `project` given a projection worked on what was left in it, so facts whose cause had been left unsaid came back as facts nobody made. It is now the same call on the world the projection was made from, within it — some of its people, no later a time, `facts: 'world'` only where it has them so — and anything wider is `invalid_input`; so is `recall` with a `viewer` the projection was not made for.
- **Fixed: the conversation given to a reply could begin with a reply and without its first line of who is there.** The notes were worked out before the messages were cut to the `recent` window (default 40: from the 21st exchange on; with `recent: 4`, the third). Messages are chosen first, cut to the window beginning at a player's message, and the notes are written for what is given. `recent` must be a whole number, 1 or more. The engine does not make turns alternate (a turn that failed leaves a message with no reply); that is written down as the contract.
- **Fixed: answers that shared arrays with the state.** `query.knowledge` (its `events`), `relation`, `relations` and `confrontation` gave what the state holds; changing an answer changed later answers. They give copies, the schema a step carries is frozen, and a test changes every answer of the golden request and asks again.
- **Fixed: `query.knowledge` listed nothing of what play recorded about a single player character**: such a record said whom it is about only when there were several. It always does (the SillyTavern panel's edits too).
- Contracts written down, not changed: what someone *now* knows of the past and what they knew *then* are two questions (`project` with and without `at`), and `at` is story time, not what was written by then; one `came` entry naming several says they were there together, entries apart say each knows of their own coming.
- A conversation with no `scene.with` (SillyTavern) is told and recorded as before, except the wording of a cause that is not public, and the history window. No question to a model is added or removed. Saved games load as they are; what an earlier release recorded is not rewritten.
- Not done (in TODO.md): a bound by what was written by a time; whether "there together" should be said apart from `came`; an arrangement changed in one party's absence is changed in what that party knows too; a conversation's anecdotes keep the time the review read. **Lazy evaluation** (a design direction the review brought): assessed against this release with first measurements, with the open research tasks listed; nothing of it is built.

## 1.95.0 — 2026-12-27

Engine; kernel interface 0.23.0. From a downstream game's architecture proposal on 1.94.2 (eight assertions, five failing, all reproduced), taken as what it asked for: one mechanism, not five fixes. The record of the review, what is connected and what is not, and the notes for hosts are in `docs/KNOWLEDGE_PROJECTION_ZH.md`.

- **Who has grounds to know what is one rule** (`src/core/kernel/knowing.ts`): an event is known to someone when it is public or was made public by then, they did it, they were named, or they came to know of it by then. It was written six times over, not alike (some left out those who did it, some the time someone learned). `query.knowsOf`, an event's `knownTo`, `recall`, "nobody acts on what they do not know" and everything below now ask it.
- **Added: `project(s, { as, at, facts })` — the world as some people have grounds to know it is the ledger itself, projected.** Each record is taken through a table that says, for every kind of content a record carries, whose it is; what is left is reduced the ordinary way. The result is a state like any other, so every query and every reasoning step runs on it unchanged, there is no second state to keep in step, and a new kind of question needs no rule of its own. `facts: 'known'`: each fact as they last had grounds to know it (a value may be out of date); `facts: 'world'`: each fact as it is, with what made it so left unsaid where they do not know of it. `at`: as of a time. From the command line: `"project"` on an ask. Worked out once per state, people and time (measured: 60 ms on 5,000 entries, 170 ms on 20,000).
- **A scene told by the program is written from what its people have grounds to know.** With `scene.with`, every question a model is asked for the scene — reading the player's message, what the people there mean to do, the draft, reading the reply, the review, the draft written again — is written from the projection for those people and the player characters, facts as they are. An event nobody there knows of is in none of them; a gate someone shut unseen is shut, and the reply is held to it, with what shut it told as something nobody here has grounds to know of. What someone there knows about another person is told as that one's own. The story model is shown the exchanges someone now there was there for, with a line where the company changes. What the world decides — what a reply is checked against and recorded as, what the original story fixes, people's days, a fight, what is due — is decided on the world as before. No model call is added: on the same game the old and the new release ask the same questions turn by turn, and all of a turn's requests together differ in length by under 1%.
- **Who knows what a reply showed** (with `scene.with`): those who were there and the player characters, where it was whatever the reviewing model wrote (mostly public). `scene.knownTo` names who else knows, or says `'public'`; afterwards a `learn` entry does, and `say` gives `events` (id, title, who knows) to write it with. The reviewing model can find that fewer of those there know, never more. An event of the original story played out in the scene keeps the knowers the pack gives it. `learn` takes `who: 'public'`: the event is public from then on, and what it came of is not.
- **Changed answers** (the reason for the new interface version): an event's `knownTo` lists everyone with grounds to know of it now — those named, those who did it, those who came to know since — where it listed only those named; `recall` with a `viewer` searches what that one knows, so an event they do not know no longer takes a place among the matches, and an event's `causes` no longer lists one they do not know of; `recall` refuses a `limit` that is not a whole number above 0.
- **Fixed: a grudge one character holds against another came for the player character.** What is due against the player, what the review is asked about and the panel took every standing grudge; they take those held against a player character.
- **Fixed: the review was told where someone not in the scene is** when something they had undertaken came due. It is told that they do not come, and that why is not known in this scene.
- **Fixed: several things one person knows about the player character were one item**, the last written; forgetting one removed them all. Each stands by itself.
- **Kept from being undone.** A record field with no policy does not compile in the layer that adds it and throws when projected; the build fails when code outside the rule reads who an event is known to, or calls an index a scene's index by a cast; and a test runs a whole turn, a draft sent back included, in two worlds that differ only in what nobody in the scene has grounds to know, and requires every question to a model to be the same word for word.
- A conversation with no `scene.with` (SillyTavern) is told as before: the narrator has the whole world. Its labels are more exact: who knows an event includes those who did it and those who came to know, and a cause that is not public says so. Saved games load as they are; what an earlier release recorded keeps the knowers it was recorded with.
- Not done (in TODO.md): the setting's nodes and people's abilities, how two people stand to each other, and the original story's part of the request are told as before; the two questions asked on the whole world (how the world reaches the player character, the route to a fixed event) word their answers for the narrator; being there counts as having heard; a fact no event changed is everyone's. A person's own mistaken or assumed picture of the world is not built: what the design keeps open for it is written down in `docs/KNOWLEDGE_PROJECTION_ZH.md`.

## 1.94.2 — 2026-12-27

Engine; kernel interface 0.22.4 (a correction, no call changes). From a downstream game's review of 1.94.1.

- **Fixed: someone only named in a turn was taken to be in the scene for what is ARRANGED.** A program that tells the scene (`scene.with`) has said who is in it; the section was given those people together with everyone the turn's texts concern, so asking Sora about Ms. Arai told the narrator Ms. Arai's own errand, and — of a meeting the two share — that Ms. Arai privately does not mean to come. Told who is there, only what one of them (or a player character) is party to is told; of a party who is not there, nothing that is theirs alone: not what they mean, not that they know they cannot come, not which event of the story has them (that they do not come is still said when its time is there). What was arranged and missed (NOT KEPT, KEPT) follows the same people.
- **Fixed: a reply in which someone answers for an absent person's time was checked against that person's other undertakings, and sent back naming them.** Told who is there, someone who is not undertakes nothing in a reply: it is what was said of them, no arrangement is made by it, and nothing of theirs is looked at — so whether a reply is sent back does not depend on it either.
- A conversation (no `scene.with`) is unchanged: who is there is read from the texts, and the narrator, who also moves the people, is told as before.

## 1.94.1 — 2026-12-27

Engine; kernel interface 0.22.3 (a correction, no call changes).

- **Fixed: someone who is not in the scene had their day told to the narrator, and whoever was asked could say it.** With `days`, a player asking Sora where Ms. Arai went put Ms. Arai's activity, its place and its end into the story request, though nothing in the world has Sora know any of it; a line asking the model to keep to what people "would" know was all that stood between. Someone named who is not here is now told as not here and nothing else, and as not coming by being spoken of, called for or looked for. What someone in the scene knows of them comes, with its knowers, from what the engine already tells: an arrangement they share, and what the record has them know (`knownTo`) — so what they were told can be said, and a change since is not known. Where everyone is stays the world's: `whereabouts`, `present` and the ruling on who a reply brings in are unchanged; no day is dropped and no request is added. From a downstream game's review.
- Not done (in TODO.md): a scene that reaches someone absent (a telephone, a window) gives the narrator nothing of where they are; a routine everybody knows is not common knowledge unless the world's setting or the record says so.

## 1.94.0 — 2026-12-25

SillyTavern only; the kernel interface is unchanged (0.22.2).

- **润色 (Polish): the reply as it was before polishing can be read.** When the last reply was polished, the status bar has a button "润色前原文" beside "检查面板"; it shows the reply as it was accepted, before any rewriting, with a button to copy it. With several rounds it is what was there before the first round, not what a round in between wrote. The text is kept with the message itself and with each alternative of it, so it is there after a reload and follows the alternative shown; of a continued reply it is the whole message before any polishing. A reply published as it was (polishing off, or failed) has no button. Nothing reads this text: it is there for the player to compare.

## 1.93.0 — 2026-12-25

SillyTavern only; the kernel interface is unchanged (0.22.2).

- **润色 (Polish): the preset's sampling goes along only when asked for.** A new checkbox in the card, "带上连接配置里预设的采样参数", off by default. Off, a polishing request carries the passage, the model name and a length limit only: no temperature, frequency or presence penalty, top p, nor the preset's extra body, so the server's own settings decide — a local model (llama-server and the like) keeps the sampling it was started with. On, the request takes them from the preset the connection profile names. **This changes the default**: until now the preset's values were always sent; tick the box to keep that.

## 1.92.2 — 2026-12-25

SillyTavern only; the kernel interface is unchanged (0.22.2).

- **Fixed: "reading the player message" slow, or failing after three tries, when the story preset has a frequency or presence penalty.** Analysis requests took the preset's penalties along with the rest of it. Their answers are JSON, where the same field names come again and again; penalized for repeating, the model drifted into made-up names part of the way through, the answer was no JSON, and it was sent again (measured on the reported setup, frequency 0.3 / presence 0.2: five answers of six broken; without the penalties six of six whole, and sooner). Analysis requests now carry no penalty on repeating, whatever the preset says — through a connection profile and on the chat's own connection alike. The story draft and polishing keep the preset's values.

## 1.92.1 — 2026-12-25

The kernel interface is unchanged (0.22.2).

- **Fixed: a turn failed with "no parseable JSON object" when one item of a list in the model's answer was not JSON** (live: `{ "kind": "", "" }` as the last item of a reading of the player's message, written the same way on each of three sends). Such an item says nothing: it is now left out and the rest of the answer is used, with no resend, as is already done for an item that is JSON but does not fit its shape. Only for lists of records (statements, references, claims, new entities, transitions, occurrences, step enactments); anything else broken in an answer is still sent back. The turn report lists what was left out.

## 1.92.0 — 2026-12-25

SillyTavern only; the kernel interface is unchanged (0.22.2).

- **润色 (Polish) switch in the inspector**: a "润色" checkbox at the top right of the inspector turns polishing on and off while you play. It is off by default, and replies are polished only when it and "启用润色" in the settings are both on. **After updating, polishing is off until you tick it.** The settings card says so while the switch is off.

## 1.91.0 — 2026-12-24

SillyTavern only; the kernel interface is unchanged (0.22.2).

- **润色 (Polish) in several rounds**: the card has a number of rounds (1–10, 1 by default) and one box of instructions per round. Round 1 rewrites the reply; each later round rewrites what the round before it wrote, with its own instructions (it is given neither the reply as first written nor the earlier instructions). One model request per round. A round with empty instructions is passed over. It is all the rounds or none: if any round fails the reply is shown as it was before polishing, with a notice naming the round. Lowering the number keeps the instructions of the rounds dropped. The instructions set in 1.90.0 become round 1's.

## 1.90.0 — 2026-12-24

SillyTavern extension. The open interface is unchanged (0.22.2).

- **润色 (Polish)**: a new card in the settings, off by default — a switch, a connection profile and your own instructions. With all three set, each reply that has passed its checks is rewritten by that connection following your instructions, and the rewritten text is what is shown. Wording only: what the engine records of the world comes from the reply as it was before the rewrite; the rewritten text is neither checked nor read again. A continued reply has only its added part rewritten. One more model request per reply; if it fails the reply is shown as it was, with a notice.

## 1.89.2 — 2026-12-24

Interface 0.22.2. Two things left over from the review of 1.89.1; no call changes.

- **A start or a resume not yet done is a call under way** (runtime). An `atomic` call made while a `resume` on the same game had not finished went through beside it (after a `start`: `invalid_input`). It is refused with `busy`, as while any other change is under way.
- **A place within another is not another place** (kernel, runtime). In one reply, something in the hall and something at the school the hall is in no longer send the reply back: in the hall they are at both. Where two things someone undertook hold at once, one at a place within the other's, `arrange.at` has them at the inner place, whichever was written or began first (it gave the one that began first). Two places apart exclude each other as before; what cannot be otherwise still has them. That the places agree does not say the two things can be done together: that is the program's ruling.

## 1.89.1 — 2026-12-24

Interface 0.22.1. From an independent review of 1.89.0 (six items, all reproduced: 7 failing assertions and one observation). No call changes.

- **A call kept whole or not at all has the game to itself** (runtime). While an `atomic` call was under way `start` and `resume` went through, and the snapshot put back on failure overwrote the game just loaded. Until the call is kept (its one save included) or put back, everything that would put another state in the game's place now throws `busy` before touching anything: `establish`, `advance`, `say`, `godMode`, `start`, `resume`. `cancel` is not refused; another game is not concerned; a plain call still under way refuses an atomic one.
- **`query.outcomes`: when it became void is not when it is asked** (kernel). `void` took the time of the query as its time and turned `lapsed` once the arrangement's time ran out. It is now void from when the last of those who were to do it died, and stays so; someone who dies after its time changes nothing; whom it is with does not count. That they met, said only after its time ran out, no longer turns `lapsed` into `met`.
- **An answer cannot change the ledger** (kernel). `outcomes`, `consequences`, `due`, `event`, `recall` and `grudges` gave out the ledger's own lists: emptying one changed later answers, whereabouts and the save. They give copies.
- **What was written down as final is not said otherwise afterwards** (runtime). After an arrangement's time ran out and the world wrote down that its people did not meet, `establish` took `met: true` for it, and both stood. It is refused (`contradiction`, naming the event); who came and who was away is still taken late.
- **Two things at once in one reply** (runtime). Someone who in one reply agreed to two things whose times overlap at two different places had both recorded. The reply is written again; neither is dropped by code. One that takes none of their time, one that follows the other, the same place, two people's: kept as before.
- **A meeting the program reported is remembered** (runtime). An arrangement `met: true` said took place with no scene of it left nothing the narrator was told. Once its time is over, a reply with one of its people is told that it took place, as theirs to know, until something they both lived since is on record.
- The hand-off notes no longer suggest replacing a game's own "kept" events with `query.outcomes`: one is the program's fact, the other someone's memory.

## 1.89.0 — 2026-12-24

Interface 0.22.0. From an independent review of 1.88.1 with reports from a game built on the runtime (five items, all reproduced). One correction; the rest are additions a program opts into, and nothing changes for one that uses none of them.

- **Correction — set changes stand on the set as it is at their time** (kernel). An `add` or `drop` took the last change before it as what it changed, also when that one had held only for a while and was over: the same member added again was "no change", another member brought the expired ones back, a `drop` lost what had been so before. Each is now worked out on what holds at its time among the changes before it, and so is every change after one put in at an earlier time (a set that held for a while no longer shields them). A member said again that makes what is there last longer is a change. A marker settled for an earlier time than a change that stood on what it ended works that change out again. `drop` takes `lasts`, as `add` and `set` do (it was ignored without a word). A game that worked around this by resetting such sets at midnight can drop the workaround.
- **Something of their own that gives way** (`yields` on a consequence; kernel `Commitment.yields`). Where its time overlaps something else they undertook that does not yield, the other has them and it keeps the rest of its time; it stands and is not given up. `whereabouts`, `present`, `held` and the narration agree, with no model.
- **A request for that hour is the program's to decide** (runtime). In a reply, someone asked for an hour in which they have such a thing was refused before the program's `rule` was asked. Now the ask carries what is in the way (`Ask.arrange.inTheWay`), and the ruling is one of: refuse (`ok: false, why`), come (`ok: true`: the errand gives way for that time), or say yes and keep to what they had (`ok: true, free: [who]`). Only for what `yields`, only when nothing else stands against it (a fixed event they know of or anything else they undertook refuses as before), only in a game with a `rule`. The ask changes nothing: the ruling takes effect with the reply that is kept.
- **How an arrangement ended** (`query.outcomes`). After its time an arrangement is no longer among `consequences`; its outcome stays answerable by id: `met`, `lapsed`, `over`, `moved`, `void` or `standing`, with who was shown there and away. What the ledger was told, nothing taken for granted.
- **A call kept whole or not at all** (`atomic` on `game.say` and `game.advance`). A turn that fails leaves the game as it was: no message left unanswered in the record, nothing saved in between, the same id again a new turn. Without it, as before.
- **Validator**: warns of an effect on a place or a thing that holds for so many minutes from the start of an event whose window is no shorter — settled at the end of its window with nobody playing it, such an effect is already over. The timing itself is unchanged (pinned by a test).
- New example `examples/runtime-host/errand.mjs`; hand-off notes `docs/ARRANGEMENTS_FOR_HOSTS.md` (English) and `docs/ARRANGEMENTS_FOR_HOSTS_ZH.md`.

## 1.88.1 — 2026-12-23

Interface 0.21.1. Three corrections found by an independent review of 1.88.0 through the public runtime (12 cases, 5 failing, all reproduced). No call changes.

- **A change of an arrangement holds from when it is made** (kernel, `arrange`). The latest change of an arrangement was applied to all of its time: someone freed of it at 17:10 was no longer in the hall at 17:05, and someone held again at 17:10 had been there since 17:00; the evidence reported in between stayed, the day around it did not. Each change is now how it stood from the time it was made until the next: what its time had already taken stays, and `whereabouts`, `present` and `held` for an hour that has passed answer as they did then, after a save too. The same for one moved to another time or called off under way. A change made before its time changes all of it, as before.
- **A reply is told who knows what** (runtime). After an arrangement's time ran out, a reply with someone of it in the scene was given the whole account with "those named know it": Sora, who was elsewhere, was handed what only Yui had found. Each line now says who of those there knows it; someone who was not there for it is given only that it was arranged and what they did themselves, and what one does not know is not told as common knowledge. A promise simply not kept (nothing shown, both know) is told as before.
- **What someone means is not told as what happened** (runtime). Someone `free` of an arrangement and not in the scene at its time was told as "has not come and is not there. No word of it was sent" — also when they had been shown there. The reply is now told only not to show them waiting there; whether they came is what was shown, and nothing is said of word sent. The same line for someone it holds who was shown elsewhere (the general rule had them waiting).
- Both shown there and not met: "they did not meet". It said "not at the same moment", which was not shown.

## 1.88.0 — 2026-12-23

Interface 0.21.0. What was said, where someone will be, and what happened are three things of an arrangement. The user's decisions on the proposal 1.87.0 began, after an independent review of 1.87.0 through the public runtime. For a program building on the runtime: `docs/ARRANGEMENTS_FOR_HOSTS_ZH.md`, and `examples/runtime-host/promise.mjs` (runs with no network).

- **There, away, or nothing known** (kernel; <https://taihoukai.github.io/CanonEngine/api/#entry-consequence>). Beside `came`, a consequence takes `away`: who of its people was shown not to be there within its time. Named in neither, nothing is known of them. A program that watched says so of both sides, and the game no longer has anyone wait who did not.
- **What is taken for granted never goes against what was shown.** Sora talking with the player character in town at 17:29 was written down as having "kept to it at the assembly hall until 17:30". A scene elsewhere within an arrangement's time now shows its people in that scene away. When the time runs out, what was shown is written down in the same words whichever side it is of — who was there, who was elsewhere, who was not found — and not who waited the time out, who sent no word, or whose fault it was. Who was there knows it; with nobody there, nobody learns what the other did. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-arranged>.
- **Kept as it was:** with nothing shown of anyone, the people of the world are taken to have kept their word and a player character not to have come. A game that says nothing of where anyone is (a chat) is told that: a promise not kept is remembered.
- **What was shown adds up** (kernel). `met`, `came` and `away` of one arrangement at one time are kept over later entries: a program that reports one person and then another has reported both. In 0.20 the later entry replaced the earlier.
- **An arrangement that takes none of someone's time** (kernel): `free` names those of `by` it does not hold. What was said stands, comes due and is settled; their day goes on as it would (`whereabouts`, `present`, `held`, `arrange.at`, and what else they may undertake then). Said when it is made or later, and taken back with `free: []`. For someone who says yes and does not mean to come, or who changes their mind: how that is decided is the program's. It is the program's knowledge alone; a reply with them in the scene is told privately.
- **Saying yes knowing better** (runtime): `scene.assents` with a message names who says yes to what is asked of them whether or not they are free then. Without it, as before, someone who knows of a clash cannot agree. What they agree to stands with them `free` of it: nobody is in two places, and what they had stays theirs.
- `advance`: `stopped.lapses`, until when what has come holds — what a program knows of who came is said before time is moved past it.
- **Behaviour changes for a program:** titles and accounts of `missed:<id>:<comes>` events where something was shown; evidence adds up instead of being replaced. Saves load as they are.

## 1.87.0 — 2026-12-23

Interface 0.20.0. Who came to an arrangement, and what is written down when its time runs out. From a proposal by the agent building a game on the runtime, with a probe on the example pack; the first part of it (the rest is in TODO.md, with what was decided against and why).

- **A player character who was there is no longer said not to have come.** The player character alone in the hall at five, the arrangement's time running out: the game wrote "Sora kept to it at the assembly hall until 17:30; Yui did not come, and sent no word". Coming is each person's own and meeting is theirs together; only the second was kept.
- **`came` on a consequence** (kernel; <https://taihoukai.github.io/CanonEngine/api/#entry-consequence>): who of its people has been where it is for within its time, as far as that was shown. Evidence, not a verdict: someone not named was not shown there. `query.consequences` gives it.
- **A reply shows who came:** its scene at the arrangement's place (that place or within it; a place that is known) within its time has the people of that scene there, the player character alone too. A program with a map of its own says it with `came`, no word spoken.
- **Settled by what was shown, the same whoever it is of** (<https://taihoukai.github.io/CanonEngine/api/#game-arranged>): the player character shown there and the other not — "Yui was at the assembly hall for it within its time; Sora was not found there, and no word had come" (not that Sora stayed away, nor why, nor that anyone waited the time out); both shown and never together — "they did not meet"; what the player character undertook themselves, there for it and the one it was for not found — no broken word. The event keeps its id, `missed:<id>:<comes>`, is written once, and is known to its people as before.
- **Unchanged, and a default:** with nothing shown of anyone, the people of the world are taken to have kept their word and the player character not to have come. A game that tells nothing of where anyone is (a chat) depends on that; a program that knows better says who came.
- Example: `examples/runtime-host/host.mjs`, path 12.

## 1.86.5 — 2026-12-23

Interface 0.19.5. A correction in the engine's runtime, in the text turn, reported from a game built on the runtime with a reproduction on the example pack. It was so since 1.83.0. The kernel is unchanged.

- **An arrangement takes place at its place.** A reply whose scene had its people with the player character in its time marked it as met, wherever the scene was: a few words with Sora in town kept a meeting arranged for the hall, and the mark stayed through a save. Now the scene has to be where the arrangement is for: at that place or within it (the hall, for one at the school), by the world's own account of places (`within`). Reference: <https://taihoukai.github.io/CanonEngine/api/#game-arranged>.
  - **A program that says where the scene is** (`scene.place`): that place is exact. The school is not its hall. A reply that takes the player character somewhere else itself ends there (as the `to` it asks of the program says).
  - **Nobody says where the scene is** (a chat, the extension): the place is read from the reply, and a reading can show that they are elsewhere, nothing less. No place read, the place around the one arranged, a place the story brought in without saying where it lies: it takes place as before.
  - An arrangement with no place needs only its people, as before. One the program itself marked `met` stays so.
  - Not met for being elsewhere, it stands unchanged: it takes place in a later reply that has them there within its time, and runs out by the usual rule if they never are. When its time runs out within a reply that has them together elsewhere, neither a meeting nor a wait in vain is written down.
- **Behaviour change for a program:** `met` is no longer set by a reply in another place. A program with a map of its own that marks `met` itself is not affected. Saves load as they are; a mark set wrongly before is not taken back.

## 1.86.4 — 2026-12-23

Interface 0.19.4. A correction in the engine's runtime, in the text turn, found by an outside review with fault injection. It was so since 1.83.0; the extension and Play get the correction too. The kernel is unchanged.

- **"Could not be judged" is not "does not know".** Where the pack does not say who knows of a fixed event, a model is asked. When that request failed, or answered for some of the events only, the review of a reply took the person as not knowing and let them agree to be elsewhere; the arrangement was written down and stayed through a save. `game.held` threw `provider_failure` for the same input. Now a reply in which they agree for such a time is sent back and written with them leaving the answer open (they have to see what they have on then): nothing is agreed, no event is named, and the turn does not fail. The judgement is asked for again the next time. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-held>.
- One they are known to know of still decides it, whatever could not be judged of the others. A pack that says who knows (`foreknown`) never asks, and is not concerned.

## 1.86.3 — 2026-12-23

Interface 0.19.3. A correction in the engine's runtime, in the text turn, found by an outside review of 1.86.2 with a reproduction on the example pack. It was so since 1.83.0; the extension and Play get the correction too. The kernel is unchanged.

- **Several fixed events within the time someone agrees to: any one they know of is enough for them not to agree.** The review of a reply looked at the first fixed event within that time only. With one they do not know of at 17:30 and one they do know of at 18:00, someone asked to be elsewhere from 17:30 to 18:30 agreed; asked from 18:00, they refused. `game.held` gave both with the right `known`, so a program and a reply disagreed. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-held>.
  - A reply and a program's question now answer by one function: the fixed events within the time, each with whether the person knows of it. What the world has someone at and what they know stay two things: the draft is sent back for the event they know of and names that one only; one they do not know of is never given as a reason, and with none known they agree in good faith as before.
  - Where the pack does not say who knows of an event, every fixed event within the time is asked about in the one request (only the first was). Nothing is asked where one that is known already decides it.
  - An arrangement that stands across two such events: the narrator is told the person cannot keep it by the one they know of, before its time (it was told only when the first of them was known).
- Why someone did not come (written down afterwards) is still told by the first event that had them: that is what happened, whatever they knew.

## 1.86.2 — 2026-12-23

Interface 0.19.2. A correction in the engine's runtime, found by an outside review of 1.86.1 with a reproduction on the example pack. The kernel is unchanged.

- **An event of the original story has its people until its time is over, whether or not it is settled.** An event with a single time is settled when that time comes, and its people are at it after that (to the end of that part of their day, or a scene long). Asked at 18:10 about 18:20, `game.held` no longer gave the ceremony that began at six, while `whereabouts` and `present` still had Rei in the hall; a reply could have her agree to be elsewhere for that time. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-held>.
  - Where it came from: 1.86.1 made one function of two, and took the rule "only events still to come" from the one a game without days used. In a game with days that was new in 1.86.1. In a game without days, the extension and Play included, it had been so since 1.83.0 for the scene after a fixed event with a single time.
  - Whether someone knows of an event: once it has begun (its time has come, or it took place) they are in it and know, whatever they knew beforehand, and no model is asked about one that has begun. Before, an event that comes without warning counted as unknown to them while they were in it.
  - Who did not come to a meeting is also told by a fixed event that is under way and not settled yet (one with a window): it was written down that they had waited.
- What a program's question and a reply are held to stays the fixed events; an event that is not fixed still counts only once it took place, as before.

## 1.86.1 — 2026-12-23

Interface 0.19.1. A correction in the engine (runtime and kernel), found by an outside review of 1.80 to 1.86 with a reproduction on the example pack. Nothing changes in the extension or Play: they tell no days.

- **What the original story has someone at no longer depends on the days a program gives.** In a game with `days`, an event bound its cast only when its time lay within one stretch of that person's day. So a fixed event was lost for someone the program gave no day (or no stretch at that hour), for an event running from one stretch into the next or over midnight, and `game.held` lost it when the span asked began the day before. An ordinary appointment could then stand where a fixed event should (`whereabouts`). Now it is read from the story alone, by one function for a game with days and one without: an event whose time the pack knows to within a day has its cast from its time to the end of its window. The days only say how long an event with a single time lasts (to the end of the stretch it falls in, as before; a scene long where there is none). Reference: <https://taihoukai.github.io/CanonEngine/api/#game-days>.
  - `game.held` gives every fixed event within the span, the soonest first; it gave one.
  - `present` also finds someone outside `days.people` whom something binds at the place (what they undertook, an event they are in the cast of): asked by person or by place, the answer is the same. The narrator is told of them likewise.
  - `days.people` is the one word on whose days are told: nothing is drawn for anyone else, and `days.of` is not asked about them.
  - What changes for a pack with coarse times, in a game with days: an event known only as a window (part of a day, a day) now has its cast for the whole window; before, it did not bind at all unless the window lay inside one stretch.
- **Kernel, `arrange.at`:** something of the ledger coming by someone, with no end, at a time no stretch covers, was dropped; it holds a scene long, as `arrange.held` already had it.

## 1.86.0 — 2026-12-22

Interface 0.19.0 (was 0.18.0). The engine's runtime, for every host; the kernel is unchanged. In the extension and Play the first point changes what happens in a game.

- **A player character is held to their word like anyone.** People of the world were kept to what they agreed to, and a player character could promise anything and nothing came of it. Now what a player character undertakes themselves for someone, in the player's own words ("I'll bring you the notes at eight"), is kept as an arrangement by them. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-arranged>.
  - Only the player's message makes one, and a request is not one: "meet me at five?" is asked of the other and their answer decides it, as before. Nobody acts it out for the player character, and they are free to undertake two things for one hour.
  - The narrator is told of it for the people it concerns. Time stops when it comes due (`advance`: `stopped.by` is the player character). With those it is for in its time, it took place. When its time runs out without that, the game writes down with no model that the player character did not come to them, and they know it; not for someone who was dead by then or whom a fixed event had elsewhere.
  - What was arranged with someone and not kept is now told the narrator outright whenever that person is in the scene, for as long as the two have not been in anything together since. Until now the narrator learned of a missed meeting only when a search of the history happened to find it.
  - Measured with the model the tavern uses, in English and Chinese. Of 20 readings of an undertaking, 16 were read as the player character's own, 3 as the other person's arrangement (they said they would be there: kept just the same), 1 was not read. A request was never read as an undertaking (16 of 16). A plan the player character only mentions was read as one once, before the wording was tightened, and not after (2 of 2). What people of the world agree to is read as before (50 of 52, the two being the case that a request of its own answers).
- **The world's rules hold for a program's own entries as for a reply** (`establish`). A program that drives a game with data never passes the review of a reply, and three rules lived only there. They are now functions both call. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-establish>.
  - What a fixed event brings about cannot be established before that event while it is near (`story_needs`, `as: 'outcome'`).
  - With god mode off, a thing a fixed event is about cannot be ended (`story_needs`, `as: 'being'`). The fact that says so is `exists`, as `alive` is for people; a reply that sets it is sent back by code as well, where until now only the reviewer's reading of the prose decided. A thing already gone is no longer kept.
  - Someone who is dead does not act or undertake anything (a new kind of error, `contradiction`). What is done to them, what they did before, and the entry they die in are taken.
  - A program that relied on such entries being taken gets an error now.
- **A history pack can say who knows of a fixed event beforehand.** `foreknown` on a person in an event's cast: `long`, `day`, `moment` or `none`. It decides whether they would agree to be elsewhere at that time. With it, `game.held` and the review of a reply ask no model; without it, a model is asked once per game as before. The two example packs of the original stories do not say it yet. Authoring guide: `docs/HISTORY_PACK_AUTHORING_GUIDE.md`.
- The example program (`examples/runtime-host`) has an eleventh path for all of this, and its pack says `foreknown` for its three casts: one question fewer is asked of the model.

## 1.85.0 — 2026-12-22

Interface 0.18.0 (was 0.17.0). The engine's open interface (the runtime, the kernel). The extension and Play are the same to use.

- **Someone who knows they are held does not agree, in a game with no replies too.** The engine already sent back a reply in which someone agreed to be elsewhere while a fixed event of the original story had them, or while they had undertaken something else. That rule was reachable only by having a reply written: a program that decides by itself what its people do had no way to ask it, and its people could agree to anything. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-held>.
  - Runtime: `game.held({ who, from, to? })` gives what has someone within a time to come and whether they know of it now: what they undertook before (they know), and a fixed event they are in the cast of (known when they know of it that far ahead). Held and known: the program does not offer them to agree. Held and not known: they agree in good faith, and when the time comes the game writes down that they did not come.
  - Whether someone knows of a fixed event beforehand is asked of the model once for a person and an event, as before, and kept with the game; the rest is code. No answer is never taken for "does not know": the call fails and can be made again.
  - Kernel: `arrange.held(s, { who, from, to?, commitments? })`, the same question over the ledger's commitments and the caller's own, with no model.
  - `establish` is as it was: what a program establishes is what happened, and only what would undo a fixed event is refused. Whether someone would agree is asked before the choice.
- The example program (`examples/runtime-host`) has a tenth path: nobody writes a reply; the program asks what has Rei and Sora on Friday evening, offers each what she could do, has her choose and say her line, and establishes the meeting.
- `TODO.md` lists what else is still a check on a reply's text only, found by going through the gate rule by rule.

## 1.84.0 — 2026-12-22

Interface 0.17.0 (was 0.16.0). The engine's open interface (the kernel, the runtime) and the pack format: two things a game that stages its own scenes was missing. The extension and Play are the same to use.

- **The words someone says** (kernel: `speak`). A game that shows its scenes itself decides with `choose` what someone does, and had no way to get the line they say for it short of a whole narrated reply. `speak.prepare` / `speak.accept` give one line and nothing around it: in the person's own voice, from only what they know, addressing the people they speak to by the forms of address in force between them. Reference: <https://taihoukai.github.io/CanonEngine/api/#speak>.
  - The caller says what the line is to do (`act`: the option taken, an answer to give); the line does that and commits them to nothing more. Without it they say what they would say to the moment (`text`).
  - `manners`: the game's own list of the ways a line can be shown (a face, a gesture, a tone). Given, the answer names one of them, and `accept` takes no other.
  - `length`, `leave` (people whose words are someone else's to decide: a player's character), and the wording through `prompts.speak` like every step.
  - Nothing is written to the ledger. With a real model: about 0.6 s and one request a line, in the small example world and in the Index pack.
- **Places within places** (kernel, runtime, pack format). A place can say the place it is part of: a room of a house, a building in a district. It is said with `within` on the entity, in a world's definition, in a history pack and in the `entity` entry that brings a place in. Reference: <https://taihoukai.github.io/CanonEngine/api/#places-def>.
  - New `query.place(s, id)`: the places a place lies in, the nearest first, and the places in it.
  - `arrange.present` and a game's `present({ places })` count the places within the ones asked about: someone in a room of the house is at the house.
  - In a game that tells the scene: a reply that names only a place the told one lies within (told the kitchen, it speaks of the house) is no longer taken for the player character leaving, and the game master is told the places around the scene.
  - A place lying in a ruined one cannot be shown working as before: that check reads `within` now.
  - It is a relation between places and not a map: no distances, no routes, nothing about what is seen from where. Those stay the host's.
  - **For a caller:** what lies in what was guessed until now from a fact whose predicate was named like `located_in`. None of the shipped packs had one, so the guess held nothing; it is gone. A world that relied on it says `within` on the place.
  - `canon-lint` refuses `within` on something that is not a place, a target that is not a place of the pack, and a place within itself. The two shipped packs do not say it for their places yet: their sources have to be read for it, place by place.
- The example program (`examples/runtime-host`) has the assembly hall as part of the school and shows who is in each.

## 1.83.1 — 2026-12-22

The history packs and the pack builder, and two corrections in the engine found with them. The interface is unchanged (0.16.0).

- **An event one person is alone at has a cast.** The builder wrote a cast only when two or more people were there, a rule from when the cast was a line for the game master. The engine now reads the cast as whom an event has at its time (a person's day, what they cannot agree to be elsewhere for, whom a fixed event needs), so a fixed event with one person at it held nobody: found in the real tavern, where Mikoto agreed to go to a bookshop at the hour she destroys the AIM burst. One person alone is now a cast.
- **Re-import the packs:** Index 7.7.0 (181 more events with a cast; 208 of its 214 fixed events have one, the six others have nobody at a scene or name only an organization) and FGO 1.9.0 (108 more). Every new entry was read by hand. In the Index, five people are marked as needed by their fixed event, one is not; one wrong person was replaced (the Sisters abroad, not No. 10032), one teller taken out of the cast, and one false "reappeared" removed.
- **How far ahead someone knows.** Whether a person knows beforehand of a fixed event they are at was judged as of the moment before it starts. Asked about a meeting two days ahead, that had Mikoto refuse for a fight nobody could foresee (the judgement: she knows, she aims at its core). The judgement now also says from how long before they know (it stands days ahead; from the day before; only as it comes about), and code compares that with how far ahead the meeting is. On ten fixed pairs, 70 of 70 right.
- **When the hour comes and a fixed event has her.** The narrator was told that whoever undertook an arrangement is where it was to be, waiting; with the fixed event now binding her, that was wrong. A reply written for that time is told that she does not come and where the story has her (before that time, only once she knows it herself: then she says so), and the reviewer gets the same. A player who writes that nobody came has there only said what the world did: live, a reply that showed Mikoto kept away by the fight was sent back three times as taking the player's word for it. The reviewer now says which arrangement such a statement is about, and code decides.
- Builder: a review file can say `absent` for someone linked to an event who is not at it (the one who tells of it afterwards, the other end of a call).

## 1.83.0 — 2026-12-22

Interface 0.16.0 (was 0.15.0). Mostly the engine's open interface (the runtime and the kernel). The extension and Play get the same thing by themselves, with one new section in the inspector.

- **What people agree to.** The player asks someone to meet them at five, to bring something tomorrow, to wait by the gate. When that person agrees in the reply, the engine now keeps it. Nothing is set up for it and there is no switch. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-arranged>.
  - It is kept as something coming by that person (a `consequence` of the ledger). So their day follows it and nobody else's changes, time stops when it comes, and the game master is told what stands for the people of a scene and that they keep to it.
  - The reading is cautious. Asking back, hesitating, or "we will see" arranges nothing. What was asked stays open while the conversation lasts, and a yes some messages later makes it, at the time and place first proposed.
  - Code checks each one. The one who undertakes it is a person of the world; its time is ahead; nobody undertakes two things for one time; nobody agrees to be elsewhere while a fixed event of the original story has them. A reply that has them agree all the same is written again, with the person saying why they cannot.
  - Moved by agreement, it is the same arrangement at its new time. Called off, the day is as it was before.
  - When its time comes with its people together, it takes place. When its time runs out without the player character, the engine writes down, with no model, that the other one waited: something that happened, which those concerned know of. They remember it the next day.
- **Runtime.**
  - `say` returns `arranged`: what the kept reply arranged, moved or called off (`{ id, what, by, to, place, comes, lapses, status, quote }`).
  - A fifth kind of `Ask`, `{ arrange, by: 'reply' }`: the program rules on what someone undertakes before the reply is kept. Refused with a reason ("boarders are in from seven"), the reply is written again with that person not agreeing.
  - A program with a map of its own, where two people can stand together and say nothing, says that they met: it establishes the same consequence with `met: true`. When the one who agreed could not get there, it says what happened and settles the arrangement in one receipt.
  - **For a caller:** `Ask` has five kinds now, and `{ arrange }` comes to every program with a `rule`, whether or not it tells the scene. Tell them apart by `'change' in ask`, `'time' in ask`, `'who' in ask`, `'to' in ask`, `'arrange' in ask`; do not take the last branch for granted.
- **Kernel.**
  - A `consequence` entry takes `met` (its people have come together for it), and `query.consequences` gives it.
  - A `Commitment` of `arrange` takes `firm`: something that cannot be otherwise holds over the others where they overlap; among the rest, the one that began first. The runtime uses it for the cast of a fixed event.
  - **Days of the week.** A calendar takes `week`: the names of the days of the world's week, day 0's first. Without it, a calendar with an `origin` has the seven-day week of its dates. `query.time` gives `weekday`, and `read` is given the coming days with their numbers (`days_ahead`) to look a named day up in. Found with a real model: "Thursday at five", said on a Tuesday, was put on the Friday in 6 of 6 readings, with and without dates; given the list, 8 of 8 are right, in English and Chinese.
  - A quote is also found in a text when it was given wrapped in quotation marks the text does not have around it. Found with a real model: an agreement was lost because its words were cited with quotation marks added.
- **History packs.** `calendar.week` (optional): the days of the world's week, day 0's first, for a world that has a week and no dates. A game with a date for day 0 needs nothing: the week comes from the date.
- **Every game that knows its days of the week** (a date for day 0, or the pack's `week`): the game master is told what day it is, and the review and the reading of the player's message are given the coming days. The extension and Play give day 0 a date from the pack's label by default, so they have this by themselves.
- **Extension.** The inspector's 「接触」 page has a new section, 「有约在先」: what people have undertaken for a later time (what, who, with whom, where, from when to when), each with a button to take it away. Nothing to switch on.
- `examples/runtime-host` has a ninth path: a meeting agreed in a reply, moved by agreement, a change the program's house rule refuses, the one who agreed blocked on the program's map (its receipt counted once), someone a fixed event needs who cannot agree to be elsewhere, and a meeting the player character misses.
- Measured on a real model (DeepSeek), on fixed texts in English and Chinese at low and high temperature: whether a reply's words are an agreement, 126 of 126 read right; whether a later reply answers what was open, 104 of 104. Before the reviewer was made to say how a proposal was answered, it returned the player's own request as arranged in 16 of 18 replies where the other person only asked back.
- An arrangement moved by its hour alone ("six instead") keeps its own day: the review is given the standing time as day and minute as well as in words; before, it sometimes put the new hour on today.
- What was asked and taken back is not agreed to: when the player character withdraws a proposal that was still open, "okay, off it is" is no yes (the question about what is open says so, and code does not take a yes that the review read as a refusal or a calling off from the same people). Seen with a real model in about one answer in ten.
- The same words make one arrangement: a yes to what was open, read a second time by the review as something new, is dropped.
- A day named by its day of the week is looked up by code. The list of days alone was not enough in a long review: in the real tavern a model that quoted "Saturday at ten" gave the Friday's number 9 times in 16. The review now also says which day of the week it read (`on`), which it got right every time, and code takes the day of that name (kernel `dayNamed`).
- A fixed event of the original story has its cast in every game, with or without days told by the program. It stops someone agreeing to be elsewhere only when they know of it beforehand (a duty, a ceremony: asked once per person and event, the judgement the engine already made for companions). What comes on them without warning stops nothing: they agree in good faith, and when the time has passed the game writes down that they did not come, and why. Before, a tavern game did not check fixed events at all, and a game with days told the game master that the person "knows" of a fight nobody could foresee.
- A reply that ends after an arrangement's time has run out, with its people together, is taken neither as the meeting nor as a missed one (before: as the meeting, also when the one who had waited came to say so).
- A field of the input that a model copies into its answer is left out instead of asked again (the reading of a player's message copied `days_ahead` in most turns of the real tavern, one extra request each).
- Known limit: the Chinese word 大后天 (three days on) is still read as two days on by this model more often than not, whatever it is told. Days named by weekday, by date, 明天 and 后天 are read right.
- Not in this release: what the player character promises binds nobody in code (the one who waited knows). People do not yet propose arrangements to the player on their own initiative beyond what a reply has them say.

## 1.82.0 — 2026-12-22

Interface 0.15.0 (was 0.14.0). This release is the engine's open interface: the kernel and the runtime. The extension and Play behave as before.

- **The days of the world's people, with no model.** A game with a map has to know where everyone is, and cannot ask a model for each of them. A program now gives the game its people's days in its own vocabulary, and the engine answers where each one is and what they are about. Reference: <https://taihoukai.github.io/CanonEngine/api/#game-days>.
  - `createGame({ days: { people, of(who, day) } })`: whose days are arranged, and the stretches of one person's day (lessons, the free afternoon, the night), each with what they could do in it: how likely each thing is (`weight`), how long it takes in all (`takes`), what must be so for it (`needs`, a condition on the world's facts), and the ways to do it (`options`).
  - `game.whereabouts({ who, at? })` and `game.present({ places?, at? })`: by person or by place, for now or another time. The answer is the same however and however often it is asked: nobody is in two places, nobody is drawn again by being looked for, and someone who came from far is found like someone always there.
  - A day is fitted to what binds the person. What the game has coming by them (a meeting agreed, established by the program as a `consequence`) puts them there at that time and leaves less time before it, so a trip too long for what is left is not made. So does **what the original story needs them at**: an event they are in the cast of. The afternoon before a fixed event is as short as it really is.
  - Only something real changes a day: a commitment made or called off, a fact an option needs (the gate shut: nobody goes to town). It changes what it touches and nobody else's day. Nothing is stored for a day nobody looked at.
  - What was looked at once it had begun stands from then on, in the save, also when a later version of the program weighs the options differently. `start` takes a `seed`: the same seed, pack and days give the same days on any machine.
  - For a developer every answer carries how its draw stood: each option, whether it was open, why not (`weight`, `needs` with the parts that failed, `time`, `ways`), its share, and the number drawn.
- **The scene, told by the program.** `say` takes `scene: { place?, with? }`: where the player character is and who is with them, as the program's map has it. The reply is written into that scene whatever the last reply left, and the game master is told what the people in it are about by their days, and where the people the player names are when they are not here.
  - What a reply does to a told scene is asked of the program like the other things it decides. `{ who, here }`: someone the reply's text brings to the player character, or has leave. `{ to }`: a place the reply takes the player character to. Refused with a reason ("Rei is down in the town, half an hour away"), the reply is written again without it; let stand, it comes back from `say` for the program to carry out on its map.
  - **For a typed caller:** `Ask` has four kinds now. Tell them apart by `'change' in ask`, `'time' in ask`, `'who' in ask`, `'to' in ask`. The two new ones come only to a program that tells the scene.
- **Kernel.** Two functions with no model, for any host, also through the JSON command line.
  - `choose.draw(state, { options, key, time?, at? })`: one of the things someone could do, by weight, layer by layer, fixed by `key`. A kind of thing with a hundred equal ways is as likely as with one.
  - `arrange.at` and `arrange.present`: where someone is at a time, from the stretches of their day and what the ledger has them committed to (everything coming by them; a commitment known when a free part of the day began shortens it, one made later takes them from what they were doing).
- `examples/runtime-host` has the school's days (`days.mjs`) and two more paths: an ordinary afternoon (by place and by person, the day of a far trip under the seed, an afternoon the story cuts short, a meeting agreed and called off, with no model asked), and a message with its scene told, where the reply brings in someone who is elsewhere and the program says no by looking up where she is.
- Tried on a real model (DeepSeek, through the example's pack and days): asked about someone absent, the reply says where her day has her and does not bring her in; called for down the corridor, she does not come; someone silent in the room is not reported as gone; a reply that walks the player character to another building is asked, and refused, is written again where the scene is; knocking at the lodge brings the watchman, who is there by his day, and the program lets it stand.
- Not in this release: a plan made in a reply (the player and someone agree to meet later) does not yet become a commitment by itself; the program establishes it. That is next.

For the extension and Play: nothing to do. They give no days and tell no scene, so their turns go as before.

## 1.81.0 — 2026-12-22

Interface 0.14.0 (was 0.13.0). This release is the engine's open interface; the extension and Play change in one small way, at the end.

- **The runtime is public: a game on a history pack, driven by any program.** Until now the open interface was the kernel alone (a world and its reasoning), and everything about an original story — fixed events, the managed turn, time that settles what it crosses — could only be had inside SillyTavern or Play. It is now one file, `dist/canon-runtime.mjs`, with its types, and the kernel's whole interface is in it. Reference: <https://taihoukai.github.io/CanonEngine/api/#runtime>.
  - `createGame` makes a game; `start` begins one on a pack, `resume` continues a saved one. The engine keeps the game's record itself and hands the whole game over as one text at every change (`onSave`). The pack is the program's own file and is not in it.
  - Three calls drive it. `say`: what the player wrote, and the world's reply, checked before it is kept. `establish`: what the program's own simulation did, as entries of the ledger, read by code with no model. `advance`: time moves, the original events on the way are settled, and time stops early at whatever the world has for a player character. Each takes an id of the caller's and counts once however often it is sent, so a failed call is made again and a crashed program replays what it sent.
  - **What the program decides stays the program's.** It names the facts that are its own (`owns`) and whether it keeps the clock (`keepsTime`). A reply cannot change one of those facts or move that clock, however the change came into it. What the reply shows of them comes out as asks; the program rules on them before the reply is kept (`rule`: a refusal has the reply written again with the reason, such as "the key breaks in the lock"), and carries out itself what it let stand.
  - What a fixed event cannot happen without is kept from the program as from a reply. `needs()` says who and what the story still needs and until when; with god mode off, `establish` refuses the death of someone on that list (`story_needs`), as a reply that killed them is written again.
  - A stretch of time in which the player changed nothing costs no model call.
  - `chatCompletions` makes the model function for any OpenAI-compatible API; a program may give its own.
  - `examples/runtime-host` is a complete program on it with no screen: an invented boarding school, a clock and a gate the program keeps, six paths (a quiet day, a ruling, save and continue, a reply that lets time pass, time stopping for the player, what the story still needs). It runs on written answers, with no network, and prints the same thing every run; the tests hold it to that. It also runs on a real model.
  - Contract tests hold the runtime's exported names, what a game has, and its declaration file, beside the kernel's.
- **Kernel, reading time from a text.** An hour written in English words is read from the quote ("nearly ten", "half past nine", "noon"). A time whose clock is not the one its quote writes is read as that clock at its first reading from the current time on; before, it was left out. Found with a real model: "it is nearly ten", said at 20:30, was given as 23:30.
- Tried on a real model (DeepSeek, through the example's pack): the player shutting a gate the program owns, with god mode on and off; a refusal with a reason, and the scene after it; a reply that lets an hour pass, accepted and refused; plain talk, which asks nothing.

For the extension and Play: nothing to do. They decide no facts and keep no clock of their own, so their turns go as before; the one change is the reading of time above. Play's model connection is now the same code as `chatCompletions`.

## 1.80.0 — 2026-12-20

Kernel interface 0.13.0, unchanged. Everything here is the extension's own, its packs and the pack builder.

- **What a fixed event needs is read from the pack, people and things alike.** With god mode off the world keeps in being, until a HARD event still to come, what that event needs: the people its outcomes are about, the people its cast marks `essential` (those its result cannot come about without: the one who strikes, hands over, decides), and the things its outcomes are about. A person it needs is not killed. A thing is not destroyed or lost beyond reach, an organization does not break up, a place still stands; harm short of that can happen. Before, everyone in the event was kept alive, witnesses and companions included, and nothing protected an object or a place.
  - The GM is told who and what in the scene is kept. The reviewer says of each kept thing whether the reply ends it, and the code sends back a reply that does.
  - New pack field: `cast[].essential`. The pack builder proposes the marks (`essential`), and a person decides each one in the review file.
  - **Re-import the packs:** Index 7.6.0 (135 people marked in 172 fixed events) and FGO 1.8.0 (80 in 75), every mark decided by hand. With an older pack, only the people its outcomes name are kept.
- **A character's act read as a statement is at worst an attempt.** "I sit on the bed listening to the rain" no longer gets the sitting sent back. The rain is still not so because it was written. The code decides this, and the reading now splits such a sentence into the act and the statement.
- A later repair is told what an earlier draft of the same turn was sent back for. Each draft is written afresh, so the stated rain that the first repair took out came back in the second, and the turn failed.
- The reviewer takes what the character perceives as so only when the narration says what it is: a patter she takes for rain, which turns out to be the air conditioner dripping, is not rain.
- Tried in a real game on DeepSeek with the Index pack. The dorm supervisor, who only watches a fixed event, is no longer kept. Twice the knife meant for Heaven Canceller missed his heart. Twice the petrol fire in the Tokiwadai school building burned, but the building stood. "Listening to the rain" passed four times in four, each on the second draft (a dripping drainpipe, the lawn sprinklers).

## 1.79.0 — 2026-12-20

Kernel interface 0.13.0, unchanged. Everything here is the extension's own.

- **With god mode off, the player's message establishes nothing of the world.** It is what the player character says, thinks and tries. "I stabbed him dead" is an attempt, and "it is snowing, knee-deep" does not come true because it was written; you can write that your character casts a spell to clear the sky, not that the sky is clear. Before, a statement like that was recorded as a fact before the GM wrote a word, so it went around the world keeping people alive for a fixed event. Now:
  - what the message asserts is not recorded, and the player is told so in a notice;
  - the GM is told the rule and shown this message's assertions;
  - the reviewer says of each assertion whether the reply makes it so, whether the character's own act brings it about, and whether it was so before the message. The code decides, and sends back a reply that makes one so for no other reason. (Asked to judge it directly, the reviewer got it backwards: it sent back the replies that did *not* take the assertion as so.)
  The same holds for what the message says of the player character: who the character is goes in the Persona. Out-of-character instructions, the author's note and the Persona are the player as the game's author, and are outside this.
- **With god mode on, the GM is told that the player's words are facts.** So the GM's own instructions no longer need to decide it, in either mode. If your GM preset says that what the user states is an established fact, take that line out; the engine says it when god mode is on.
- A line that the GM's own prompt asks for word for word is no longer sent back. A preset that has every reply open with a fixed line got that line called "meta text" by the reviewer, and once a turn failed on it three times over.
- The reviewer no longer takes a reply that does not hold what the player's message stated as contradicting history.
- Tried in a real game on DeepSeek with the Index pack: stated snow, a stated storm, a stabbing, a stated sisterhood and a self-description that the Persona already gives. The first draft still writes the stated weather about half the time; it is sent back, and the second draft shows the summer as it is (a dream of snow, the sprinklers outside sounding like rain). Kamijou has never heard of his "sister". The stabbing goes into the pillow. Snow given as an OOC instruction, and snow with god mode on, are snow.

## 1.78.0 — 2026-12-18

Kernel interface 0.13.0. The extension's requests are unchanged.

- **Engine: `foresee` takes `fixed`.** These are the same lines as `read`'s and `judge`'s: what must not come about. The model is told that no consequence brings one about. It does not always hold to that: in the home page game it twice foresaw "Captain Voss bleeds out and dies" with the line in front of it. A consequence is a sentence, with no facts for code to check, so a host that stages one as it stands should read that sentence with `read`'s `fixed` first. The reference says so. Without `fixed`, the request is as before.
- **The home page game: what you do is an attempt.** Beside Say there is Do. The writer is told to carry the act out as she means it, so a cut throat kills; it is not told what the town needs. That is the world's to keep:
  - The town has one fixed event: on the fourth day the garrison searches the inn, and it needs Captain Voss and Maren alive. The world panel shows it under "Still to come".
  - A draft in which one of them dies is found by the kernel's `read` with `fixed` (`broken`) and sent back. The second draft falls short by a cause outside her: a corporal comes round the corner, a dockhand swings a coil of rope. The panel shows the struck-out draft, why, and the code's answer.
  - A consequence foreseen for them is read the same way, and one that would end their life is left out.
  - Hester is needed by nothing fixed. The same act kills her, the ledger says she is dead, and the town goes on without her: no bread, no talk, and the dead are gray on the map.
  There are no scripted choices: what you type is what you try. The recorded runs now hold five acts per language beside the eight things said, all from real runs on DeepSeek V4.1 flash.
- **The home page story: a fifth beat.** That night you wait for Voss below the weir with a knife; the boy comes running and calls your name, and the blade opens his coat, not his throat. The draft in which he drowns is computed as sent back in the page: the kernel's `read`, given the draft and the story's fixed event, reports it `broken`.
- Home page game fixes: a grudge that came due was settled as if it were a consequence, and the kernel refused the entry; "the the garrison" in the notes.

## 1.77.0 — 2026-12-18

Kernel interface 0.12.0.

- **God mode (上帝模式), off by default: what the player writes is an attempt, and the world decides how it ends.** The switch is in the inspector, beside 剧透, and is kept per chat. With it off, someone a fixed (HARD) event still to come needs alive cannot be killed, whatever the player tries. The attempt falls short by a concrete cause in the scene: someone arrives, they get away, the blow is not fatal. The cause lies outside the player character, who does what the player wrote with all they have and never gives up of their own accord. This is enforced in three places:
  - the GM is told which people of the scene the world keeps alive, and until which event;
  - a reply in which one of them dies is sent back to be rewritten, with the attempt falling short;
  - in a fight, the judge is told the life is not to be taken, as it already was for what a near HARD event brings about.
  Before, the world only repaired what the player's act had broken (a forced route to a HARD event whose people were dead), and a turn could end with the deadline unmeetable. With the switch on, the player's acts are what happens, as before.
- **Engine: `read` takes `fixed`.** These are the lines `judge` takes: what must not come about, because something later brings it about or needs it not to (someone alive for it). Entries of the text that bring one about are reported in `broken`, by code. The request to the model is unchanged, and the text is read all the same. A host that takes a player's words as attempts sends such a text back. `judge`'s `fixed` is documented for the same use.
- Tried in a real game on DeepSeek, with the Index pack. Stabbing Index on the balcony: the knife goes in, the second stroke is knocked aside, and her collar starts the 自动书记. Smothering Kamijou in his sleep: he passes out, and when pressed on he wakes and throws the pillow off. With god mode on, the same act kills him.
- The extension's requests change only where god mode acts: the GM's context gets the section when someone kept alive is in the scene, and a fight's judge gets the line when one of them is in the fight. The kernel's requests without `fixed` are unchanged.

## 1.76.0 — 2026-12-18

Kernel interface 0.11.0. The extension's requests are unchanged.

- **The home page game takes your own words.** Walking, the bread and the river still use no model. What you say to someone now goes to a model, and the kernel decides what reaches the ledger:
  - the model thinks for that person from only what the kernel says they know (`deliberate`);
  - the game writes the answer from that mind;
  - the kernel reads the exchange and checks it (`read`), then says what may come of it (`foresee`).
  The game decides who heard it (those in sight). Tell Maren who you are and she knows it, and the lines she may say change with it. Tell Voss and the game ends.
- **Two sources for the model's answers.** By default the game replays runs recorded with a real model (DeepSeek V4.1 flash), and the kernel's checks run live on them. A recording is offered only where the model would be asked the same thing again, clock times aside. With their own key, a visitor plays live: DeepSeek, OpenRouter, Venice or any OpenAI-compatible API, called straight from the browser. The key stays in the browser, for the session unless the visitor asks for longer.
- **The game words two steps its own way through `prompt.add`.** In this town, who Ilse is is an event of the ledger, so the game tells `read` that being told it is learning that event, and tells `foresee` that passing it on names that event as a cause.
- **What was told is passed on with it.** The game keeps a record of which events someone learned of in each exchange. When a consequence informs someone of an exchange, they learn what was told in it as well. So once Maren tells Voss of your confession, Voss knows who you are. The model had been asked to name the event itself, and in the first runs it did not.
- **The end screen shows the exchange that ended the game**, when it was one.
- **`foresee` takes `leave`.** Played characters are decided by someone else: a consequence that has one of them do something is left out with a note. Without `leave` the request is as before. Why: the game's first live runs foresaw what the player would do next.
- Home page on a phone: the story panel no longer sticks out 6 px to the right; its bleed now matches the panel's padding.
- New end-to-end test `tests/e2e/home-game.mjs`. It covers the start layer, a scripted line, replays in both languages, the visitor's connection (against a local stand-in provider), a refused request, the arrest, word passing on (Maren tells Voss), and a phone's width.

## 1.75.0 — 2026-12-17

Kernel interface 0.10.0. The extension sends the models the same requests as before.

- **Every reasoning step's request can be worded by the caller.** New `prompts`: each step's prompt as its words (its vocabulary: what the text is called, whose it is), its parts in order with ids, and the text they make. A step's input takes the same options as `prompt`: other words, a part of your own in place of one (or none), sentences of your own after the step's rules. `touch` also takes `checkPrompts` for its two checks. What a step's input and answer depend on stays fixed in `prepare`: the opening part (who the model is, that the input is data and not instructions), the shape of the answer, the words that name fields, and the language. Changing the wording cannot put a wrong thing in the ledger, because `accept` checks the answer the same way whatever the request said.
- **The SillyTavern extension uses the same entry.** Its judge, its identification of newcomers to a fight, its filling in, its reading of the setting and its two checks, and its "minds" pass are `prompts.<step>` with the extension's own words and parts. Before, the extension called internal builders to get these texts. The requests are byte for byte what they were.
- **Breaking:** `deliberate` and `choose` no longer take `rules`. Give them as `prompt: { add: [...] }`; they now stand after the step's own rules instead of between them.
- What the kernel's own steps send without a `prompt` is unchanged, checked request by request for every step on three calendars and two languages.

## 1.74.0 — 2026-12-17

Kernel interface 0.9.0. The extension sends the models the same requests as before.

- **`query.check`: a condition as data.** A host writes what must be so for a line to be said, a choice to be offered or a scene to start, and asks the kernel. Conditions: `happened`, `knows` … `of` / `about`, `fact`, `settled`, `coming`, `related`, `state`, combined with `all`, `any` and `not`. The answer comes part by part, each with what it rests on. An event that is not in the ledger is a part that does not hold, not an error.
- **The `choose` step: someone picks one of the things the host says they could do.** `choose.offer` uses no model: it keeps the options whose `needs` hold and lists the ones held back. `choose.prepare` / `choose.accept` then ask a model which of the open options the person takes, going by their mind and by only what they know.
- Why: a small 2D game was written against the kernel alone, for the home page. The two questions a game asks most, "may this be said now" and "which of these does this person do", had no public answer. Every such host had to write its own rules. Space and sight stay out of the kernel: who saw what is the host's to write into `knownTo`.
- The home page has the game: "Not a chat window. The same engine, under a game." It is a town on a canvas. Who stands within sight is who learns of what you do; that knowledge travels by the consequences the game writes; and the lines a character would say are held back by `query.check` when they do not know what the line needs. No model is used.

## 1.73.4 — 2026-12-17

No change to how the engine works; what the models are sent is the same, request for request.

- **The name is written CanonEngine everywhere a person reads it**: the extension's drawer and windows, its notices and error messages, the manifest. Text sent to models still says "Canon Engine".
- **The repository is `TaihouKai/CanonEngine`** (was `SillyTavern-CanonEngine`). GitHub forwards the old address, so an installed copy keeps updating; a new install lands in a folder called `CanonEngine`. The website moved with it to <https://taihoukai.github.io/CanonEngine/>: the old address no longer answers. The package is `canonengine`.
- **Licence: MIT** for the software (`LICENSE`). The example packs of existing works are not under it and keep the terms of their sources (`NOTICE.md`, `examples/LICENSE.md`); the site's typefaces are under the SIL Open Font License.

## Website and documentation — 2026-12-17

Later the same day, after a first-time reader took the home page for "an engine that turns a story into records":

- **The sentence is "AI writes the story. CanonEngine runs the world."** (Chinese: AI 执笔故事。CanonEngine 执掌世界。) It was "keeps" / "记住", which read as memory only.
- **The first screen shows the world acting, not only recording.** Beside what each beat records, the example now shows a line a model might have written being sent back (the kernel is asked whether its speaker knows what the line needs: `query.knowsOf`), and, a month on, something that came due with nobody writing it. Three words name what the engine does (remembers, sends back, moves) and tag the rows of the table below.
- **History packs are introduced, not assumed.** The canon timeline section now starts from "a world does not have to start empty": a history pack is a world as a file, with a past and a future already in it.
- "Change what happened": the first switch shows in whatever head you are in (who knows who Ilse is), and only the lines a change altered light up.
- The home page keeps everything inside the page measure, and the three running demos share one band. The social preview image is made from `scripts/og/og.html`.

No change to the engine or the kernel (the built extension is byte for byte the same as 1.73.3).

- **CanonEngine is presented as what it has become: a narrative world engine**, with SillyTavern as one of the places it runs. "AI writes the story. CanonEngine keeps the world." The name is written as one word in public text; the extension's own drawer and windows still say "Canon Engine".
- **The website has three parts.** The home page (why a kept world matters, shown on a small world the kernel computes in the page; the canon timeline, the setting graph and the mind cards running as before; the three ways in; what it costs). **Technology** (`site/technology/`, twelve articles in English and Chinese: the kernel and its boundary, history and state, time and retrieval, knowledge and minds, the setting graph, program and model, the turn pipeline, edits and recovery, canon and convergence, producing a world's data, hosts and integration, cost and reliability; each says what is guaranteed and what is not). **Documentation** (`site/docs/`, one index of every guide, reference and engineering record).
- **The README is a front door** (English, and `README_ZH.md`). The SillyTavern manual it used to be is `docs/SILLYTAVERN.md`, whole; the notes for developers are `docs/DEVELOPING.md`; `docs/README.md` indexes the folder.
- The site's fonts are served by the site itself (no font CDN), the first screen no longer loads a 3D library, and pages are generated by `scripts/build-pages.mjs` from `site/content/`.
- (Until 1.73.4 chose a licence, the site did not say the project was open source.)

## 1.73.3 — 2026-12-17

Kernel interface 0.8.4.

- **A name called not meant with nothing but the name itself for it is ignored.** Reported: on a long command a model put every name in the text (a class, the command spell, spirit form, magecraft, divination) into `not_meant`, each quoted by the word itself. The quote is there to show the other sense; the name alone shows none. Code now leaves such a line out when the answer is read, with a note, and no request is spent on checking it (before, each cost a check, which put the name back).

## 1.73.2 — 2026-12-16

- **A reading of the setting comes back empty less often.** Reported with the request itself (a setting of 277 entries): 「把刚才用过术的地方收拾干净，别让路过的普通人看出什么来。」 came back as an empty list half the time from one model at temperature 1.0 and from another at both its lowest efforts. The task ended by telling the model that leaving out an entry costs little, that adding one is the worse mistake, and that what is doubtful after one look is not in play. That was written for a model that thinks first, to keep its thinking short; the step is sent with thinking off, and there it reads as leave to answer with nothing. The passage is gone. Measured on the reported request, without thinking: the rule read 13 of 16 at temperature 1.0 (before: 7 of 12) and 8 of 8 at 0; with the second model 7 of 8 at its lowest effort (before: 2 of 6) and 6 of 6 one level up (before: 5 of 6). The six sets of the example setting read as before at both temperatures, with no more unwanted entries.
  - Tried and not kept: saying in its place when an entry is in play ("shows the thing itself… not what only could lead to it") lost the indirect cases at temperature 0 (someone wanting to know who a Servant was in life no longer brought in the true name); having the answer first note what happens in the text did not help.

## 1.73.1 — 2026-12-16

Kernel interface 0.8.3.

- **Whose an ability is: the verdict is made in code.** Reported: the text was 「汐摊开折扇遮住口鼻，把自己身上的气息尽量压下去」, the check's `people` listed 鹿苑寺汐 with her arts (attack, healing…), the ability was Presence Concealment, an Assassin's class skill; without thinking, a model answered `"is": "not said"` beside `"theirs": true` (4 of 6 at temperature 0 with one model, 1 of 3 with another). The check trusted the answer's last field. It now reads two more things, each by itself — whether the ability is bound to what one is (a kind of being, a class, a bloodline) or an art that can be learned, and whether the doer is one of those who have it (yes, no, not said) — and code decides from the fields, holding them to each other: not theirs when the doer is said to be something else; not theirs when the act is ordinary and they are not said to be such; not theirs when the ability is bound to what one is and the doer is someone the world's records know (a line in `people`) and do not show as such — the records say what they are, and that they say nothing of this is the answer. Measured on that sentence and ten like it, with a line in `people`: right 66 of 66 at temperature 0 and at 1.0 (before, at 1.0: 62). Someone the records do not know is judged as before, by whether what happens is more than anyone could do (at 1.0 a model still takes "pressing one's presence down" for more than that about one time in three).
  - Tried and not kept: having the model quote the words that show more than a person could do, instead of answering whether the act is ordinary. It left the quote empty for plain magecraft (110 of 126 right against 124).
- **A rule the text shows a case of is left out less often.** Reported: 「把刚才用过术的地方收拾干净，别让路过的普通人看出什么来」 was not read as the concealment of mystery (6 of 6 at temperature 0 with one model; never at the lowest effort of another, always one level up). With the example setting this is read every time at temperature 0 and missed one time in five at 1.0: the answer then is an empty list. The task told the model that an empty list is a good answer; it now says that a text of everyday life brings in nothing, and that a text which shows something of the setting brings in its entry also when it says so in the plainest words. Measured without thinking, 16 new texts that show a case of a rule without naming it and the five earlier sets: at temperature 1.0, 77 of 78 rules read (before: 63), the other sets the same or better (hard set 65 of 84 against 58), a few more entries that were not wanted (39 against 30 on the rules set); at temperature 0, everything as before (39 of 39 rules, nothing unwanted on the plain sets).
  - Tried and not kept: reading rules by a request of their own, beside the rest. The rules were found (50 of 52 at 1.0), but each request, without the other's entries to weigh against, took the nearest of what it had: three times the unwanted entries, and fewer of the wanted ones on the earlier sets (33 of 42 against 37).
  - Not reproduced as reported: the report's own setting was not at hand, so the sentence was measured against the example setting only.

## 1.73.0 — 2026-12-16

- **A wrong form of address in a reply is replaced where it stands.** The review of a reply was to report a character addressing someone otherwise than the forms on record say (黑子 calling 美琴 「御坂学姐」 where her form is always 「姐姐大人」) and to have the reply written again. Measured, it never did: of 8 replies with such a form written in, the review reported none, and a request that had only people's speech to check reported 1. And a wrong form is one word: nothing needs writing again.
  - Before a draft is reviewed, two small requests read it, each with one question and nothing else to do. `address_uses`: for each pair of people here one of whom has a form used always for the other, what that one calls the other, place by place; the form on record is not given (given it, a model confirms it: it attached 「姐姐大人」 to sentences that said 「御坂学姐」). `address_said`: for each recorded form that stands in the draft and is not simply the person's name, who says it.
  - Code compares. Another word where a form is used always is replaced by that form, in what is said in that sentence only (the narration around it is not theirs). A form said by someone whose form it is not is replaced by that person's own form for them where one is on record; where none is, it is noted in the debug log and left (which name they would use is not for code to choose). Left alone: a shortening of the form or the form with more to it (前辈 for 固法前辈), a form that has the person's name in it (anyone may say 固法前辈), a word the player's own message has (out-of-character directions included), an answer whose sentence is not in the draft. Also left, and noted: a word the draft itself speaks of — it stands alone between marks somewhere (改口叫“御坂学姐”) — because then how someone is addressed is what the passage is about (on a live tavern, a reply in which 黑子 said 御坂学姐 on purpose and the others remarked on it no longer made sense with the word replaced in her lines).
  - Measured on two scenes with errors written in, 8 runs of each of 9 cases: 69 of 72 right, no replacement in a text that was right; the 3 others replaced 「固法那家伙」 by the form on record. About 1.2 seconds and 2,000 to 3,000 tokens a draft, and nothing when no form is on record among the people of the draft. The requests go out beside the search for what the draft refers to, which the review of an unchanged draft (the usual case) then finds answered: with an analysis connection the turn is no longer for it.
  - A replacement is listed with the turn's small automatic fixes. The rule is taken out of the review's instructions (it has one thing less to attend to). Not done for a reply that continues an earlier one or answers a time leap.
  - A form the reply itself has someone take up in place of the one they always used is put back to the form on record: it holds until the player's message or the recorded story changes it.

## 1.72.0 — 2026-12-16

- **With an analysis connection set, the analysis requests of a turn that do not wait for each other are sent beside each other.** The engine already asked for them at the same moment (what the player's message establishes beside what it means of the setting; the passages of a long text; the check of each ability and each name; what the reply means of the setting beside its review), but the tavern adapter sent every request one after another. Requests through a connection profile depend on nothing the tavern shares, so they now go out together, at most four at a time (a browser keeps six connections to a server and the tavern needs some itself). Measured on a live tavern: a message that took eight requests to read (two passages, six checks) was read in about 2 seconds instead of about 10; over a turn of about a minute that is some 8 seconds less with a long message and 3 to 4 with a short one. What was sent, the answers and the tokens counted are the same.
  - Without an analysis connection nothing changes: requests through the tavern's own generation, and the story draft, use state the tavern shares and still go one at a time, never while requests of the other kind are out.
  - A request cancelled or failed gives its place back; one cancelled before it was sent is not sent.
- Tried and not adopted: splitting the review of a reply into two or three requests (what agrees with the records; how people speak and what the player character is made to do; what the reply establishes). Measured on one real review with errors written into the reply, four runs each: the parts answered in about 4 seconds against 7 for the whole (they run beside each other), at 63% more input tokens for every review (67,000 against 41,000: each part needs most of the same records); what was found was the same within the spread of the runs, and what the whole review misses the parts missed too. Not enough time for that cost, so the review stays one request.

## 1.71.2 — 2026-12-16

Kernel interface 0.8.2.

- **The step that reads what a text means of the setting is to be sent with the model's thinking off.** Reported with DeepSeek's `deepseek-flash`, which thinks before it answers: with each request held to the step's `maxTokens` (about 1,000 to 2,800), 17 of 41 came back with no text at all, the whole limit spent on thinking (`finish_reason: "length"`, empty content); with four times the limit most answered, at 30 to 48 seconds and 7,000 to 10,000 tokens each, and one sentence never did. 1.71.1 had said to hold the model to that limit. That was measured through a provider that turns the limit into a budget for the thinking, so the model stopped thinking in time; DeepSeek counts the thinking inside the limit and tells the model nothing, so the limit only cuts it off. A limit of tokens is no way to keep a thinking model short.
  - The step and its checks now say `thinking: 'off'` (a new field of a Step). Send them with thinking off where the provider has a switch (DeepSeek: `thinking: { type: "disabled" }`), at a low temperature where one can be set; `maxTokens` is then all a request needs. Measured with one small model on the same texts: about a second and 50 to 150 tokens a request, a script of 10,000 characters read in 4 seconds for 2,000 tokens (thinking: 13 seconds, 20,000 tokens), and no less found (26 of 28 on a test set, against 22 when thinking). The sentence from the report is answered in a second. The documentation of the step is rewritten accordingly; the advice to hold a thinking model to the limit is gone.
  - Not thinking, a model says of a name in the text that it is "not meant" too easily: of a script that spoke of magecraft, circuits and the Association throughout, one reading in six came back with half a dozen of those names set aside. So each name said not to be meant is now checked by a small request of its own, as abilities are (task `setting_meant`; in the kernel among the reading's `checks`, settled by `touch.settle`): it stays out only when the check says so too; when the check says the text does mean it, or fails, the name counts. Real cases stay out as before ("as if by magic", a nickname, letters that belong to the words beside them).
  - An id the model writes as the entry's whole line (`mana-supply | rule | …`) is read as that entry instead of being left out.
  - In a game nothing has to be set: the analysis requests of a tavern do not think unless its connection is set to. At temperature 1.0 less is found (18 to 21 of 28) and the check of whose an ability is is wrong more often (about 1 in 20, against 1 in 170).
- The button that opens the copilot in the settings was squeezed into a narrow column, its label broken into five lines. It is as wide as its label now.

## 1.71.1 — 2026-12-15

Kernel interface 0.8.1.

- **An ability is in play only for those who have it.** The text of a human magus "keeps her own presence down as far as she can" was read as Presence Concealment, a class skill of Assassin Servants, and shown as something she was using. Two changes:
  - the step that reads what a text means of the setting is told that an ability, skill or power belongs to those its entry names, and that an ordinary act which only resembles it is not the ability. That is enough for a model that thinks before it answers (the wrong readings on a set of such texts went from 9 of 12 to none), and not for one that does not: read against the whole list it takes the entry whose words are nearest, 9 times of 10 for that sentence, whatever the task says;
  - so each ability a text is said to show without its name is now checked by a small request of its own (task `setting_holder`; kernel: a reading carries `checks`, `touch.settle` takes their answers): who does it in the text, what they are, who has the ability, whether anyone could do the same in the ordinary way. One that is not the doer's is left out, with a note. With the same model, not thinking: 0 of 10 for that sentence, and none on the test sets (a person on a motorbike and the Rider skill of riding, a sickly child and the skill "weak constitution", a popular priest and "charisma"); the abilities are still found when one who has them uses them. A turn sends one such request for each ability read by meaning, most turns none; a check that fails leaves the ability in.

  The step is also told to take the entry that is exactly the thing and not the wider ones (a spell cast does not bring in the entry of magecraft as a whole): the wider ones come by the links.
- **Reading a long text no longer takes minutes, or ends with nothing.** With a small model that thinks before it answers, one request for a whole character sheet or script took 50 to 135 seconds and 10,000 to 25,000 tokens, most of it thinking, and often ended with an empty answer. The cause, seen in the model's own thinking: given a large limit of tokens it goes through the entries of the setting one by one and weighs the doubtful ones again and again until the limit is spent, then answers with whatever it has, often nothing. It does so for one paragraph as for a whole script: the time went with the limit, not with the length. Three changes:
  - the step's limit of tokens (`maxTokens`) goes with the length of the text, and the documentation says to enforce it;
  - a long text is read a passage at a time (kernel: `touch.prepareAll` / `touch.acceptAll`; in a game, a long message or reply is read so by itself): one request for each passage of up to 1,200 characters, cut where the text pauses, sent beside each other, the answers joined into one reading;
  - the step is told how to work: from the text to the list, not through the list; each case decided once.

  Measured with the same model: a script of 10,000 characters in 12 seconds instead of 77 to 135, for no more tokens; a character sheet of 1,200 characters in 11 seconds and 3,000 tokens instead of 47 seconds and 12,700; nothing found before was lost, and no answer came back empty. What was tried and did not help: passages without a limit (every passage thought as long as the whole), a lower "reasoning effort" (not reliably honoured), no thinking at all (fast, but on a long text real names were called "only words"), and a first request that only proposes with a second that checks each proposal (the proposing thought just as long).

## 1.71.0 — 2026-12-15

Kernel interface 0.8.0 (breaking: see the last item). Example packs: Fate/Grand Order 1.7.0, A Certain Magical Index 7.5.0; setting packs TYPE-MOON 1.1.0 and A Certain Magical Index 1.1.0.

- **A precedent is a ruling, and belongs to the setting.** A human game master does not know a storyline. When a player tries something, what they cite is a ruling: "when such things met, this is what happened". Until now a "precedent" was a fight of the original story, part of the story's pack: who fought whom, who won and why. That mixed two things. The fight itself is an event of the story, of use to the people who were in it. What it shows that holds for anyone is a ruling, and a ruling belongs with the rules. They are now two kinds of node.
  - **`precedent`**: what happened when certain things of the setting met, told of the things and not of the people ("a Servant whose spirit core is destroyed still has a moment to act before fading"; "a defence that re-enacts a legend has the gap that legend had"). It names nobody as a participant and is linked to the concepts, rules and abilities it is a case of. It lives in the setting pack.
  - **`fight`**: the record of one fight of the story's people (`who`, `event_id`). It is the story's, and comes only with the people who were in it, as their history.
  - **A precedent comes to whoever has that thing in play**: someone who is that kind, is linked to that rule, or has that ability. So a fight between characters nobody wrote, and a game started from a setting pack alone, are judged with the rulings of what those characters are. One all of whose things are in play applies as it stands and comes whole; one of which only some are comes as one line, as far as the meeting is like it. Of each thing the few that fit best come.
  - **The fights of others "of the same kind" are gone.** Since 1.68 a fight nobody present was in could reach a fight by likeness of the people in it. That brought fights where rulings were wanted; the rulings replace it.
  - **In a turn that is not a fight**, the precedents of what a message names come as one line each beside it, and one whose situation the message itself shows is recognised like any other entry of the setting (precedents are in the list the reading by meaning is given) and comes whole. The few fights that used to be offered to that request are not offered any more.
  - **The judge of a fight is given what the message means, not only the names it writes**: what the reading by meaning found for the message (1.70) is a start of the judge's walk too.
  - The inspector's fight page and the setting graph show the two kinds apart (先例, 交手记录); a precedent says which things in play it is a case of.
- **The rulings are written by hand.** Both example settings now carry precedents: TYPE-MOON 23, A Certain Magical Index 11 (two of them cases of a story person's own ability, in the story's part). The pack builder proposed 219 from the 803 fights of the two stories (`setting --part cases`); each was read, and 34 were kept and rewritten. The rest repeated a rule the setting already has, told a property of one person's own ability, or held for that one fight only. The 803 fights are unchanged apart from their kind.
- **Pack format** (schema 3.0.0): node kind `fight`. A pack that still writes fights as precedents is refused with a message that says so; change their kind to `fight`. A setting pack has no fights.
- **Pack builder**: `--part precedents` is `--part fights` (review key `fights`, `work/<project>/setting/fights.json`); `--part cases` proposes precedents from the fights of a built pack; the story's review records each decision (`cases`), and `build` lists what is undecided.
- **Kernel 0.8.0**: `query.reach` no longer takes or returns `alike`, and a precedent carries `caseOf`; `touch` no longer takes `fights`; `judge.prepare` takes `touched` and `unmeant`.

## 1.70.0 — 2026-12-15

Kernel interface 0.7.9. Packs unchanged.

- **The setting a message is about is found by what the message means, not by the names it happens to write.** Until now a node of the setting graph reached a turn only when its name (or one of its other names) stood in the player's message. A message seldom writes the name. "I put a suggestion on him" did not bring the node named "暗示与记忆操作"; "I strengthen my body with my circuits" did not bring "强化魔术"; and magecraft worked in front of passers-by did not bring the rule of secrecy, whose name has nothing in common with those words — a situation a rule is about is never its name. No list of other names can close that gap.
  - **One request beside the reading of the message, and one beside the review of the reply** (`setting_touch`). The model is given the list of the setting's entries — every concept, rule and ability that is the world's own, one line each, then what belongs to the people in the scene — and the message, and says which entries the message brings into play and by which of its words. The code keeps what holds: an entry that was offered, with words that really stand in the message. What it keeps counts as named: it comes whole, with what it is tied to, and stays in play for the turns that follow.
  - **A name written outright still counts by itself**, found by code as before, also when the request fails. A failed request costs the turn nothing else.
  - **A name that is only a word there does not count.** Names are ordinary words too: a reply that called a girl "the little angel of her school" put the setting's entry for angels in play for the next turn. The names found in a text are shown to the model in the same request, and one it says stands there with another meaning (a nickname, a figure of speech) is not taken. When it could be the entry, it is.
  - **The reply is read the same way.** What a reply brings up is in play for the next turn; until now that too went by names. A reply that shows a thing at work without its name now carries it over, and what the reply uses of what it was given counts as used whether or not it writes the name.
  - **Read once, kept with the message.** A reply written again, or a chat opened again, does not ask about the message again.
  - An id the model writes that is in none of the lists (an entry's id made up from its name) is asked about once, in the same conversation.
  - **The list is the same for every message of a game and stands first in the request**, so a provider that caches the start of a request reads it once. On the TYPE-MOON setting (254 entries) a request is about 12,000 tokens of which all but the text read are cached after the first; the message's request and the reply's start alike and share that.
  - The inspector's 设定 page lists what was recognised this way apart from what was named (hover for the words). The option "Give the setting graph when named" turns the request off with the rest.
- **The story's fights no longer come to a turn in the order of the file.** A precedent that linked to a named node came along with it, the first few of the file: "Lancer goes into spirit form" brought two other Servants cornering a third, for being fights of a Lancer. Which of the many fights that are a case of a thing bear on a message is not in the graph. Now the few fights most like the message (a case of what it names; told in its words) are offered in the same request, and one comes only when the model says the message speaks of it or shows the same thing happening again. A fight's own judge is unchanged: it gets the fights of the same kind as before.
- Kernel: the `touch` step (`touch.prepare`, `touch.accept`) for any host, and `query.inPlay` takes its answer as `touched` and `unmeant`.

## 1.69.0 — 2026-12-15

Kernel interface 0.7.8 (unchanged). Example packs: Fate/Grand Order 1.6.0, A Certain Magical Index 7.4.0; setting packs TYPE-MOON 1.0.0 and A Certain Magical Index 1.0.0.

- **The setting of a world is a pack of its own.** What magecraft is, what a Servant is, how an esper's level is counted belongs to no one story of that world: every chronicle of it needs the same, and someone who wants only the world and a story of their own needs nothing else. Until now it lived inside one story's pack. Now a setting pack is a pack that is only a setting (a setting graph, no entities, no events), and a story's pack is built on one.
  - **You still import one file.** A story's pack is made of two parts, the setting pack and the story's part (its people, events and relations, its own fights as precedents, each person's links into the setting), and the two are composed into the one `.canon.json` a game starts from. That file carries the setting it was made with and says which setting pack and version it is (`setting_pack`); the import dialog shows it. A game reads nothing but its own pack: a newer setting pack reaches a story's pack when that pack is composed again and given a new version, never a game that is running.
  - **A setting pack can be played on its own.** It has no timeline: the import dialog says so, takes any start time and day 0, and nothing tells the game master that a story has run out. Play on the web offers the two setting packs beside the example chronicles, with a field for the day the story starts.
  - **The story's part alone is refused**, with a message that names the setting pack it lacks.
  - **Who knows a secret is the story's to say.** What a setting pack keeps secret (a node, or one part of an ability) names nobody, since it has no people; the story's part lists who of its people knows (`setting.knowers`), and composing writes them in.
  - `node dist/canon-compose.mjs <story part> <setting pack> -o <pack>` composes and validates. It refuses what would say a thing twice or differently: a node or a link in both parts, a basis in the story's part, a source or predicate both declare with different words, a setting pack of another id, version or title than the one named.
  - Pack format: `setting_pack` (optional), and `entities` and `events` may be empty. Packs made before load as they are.
- **Pack builder**: a project with `"kind": "setting"` makes a setting pack from nodes written by hand; a story project names the one it is built on (`"setting_pack"`). The setting pack's nodes are in the story's pool as they are and cannot be renamed, placed on someone or dropped there. `build` writes the story's part and composes it with the engine's own composer; `release` copies what was built to where the project publishes it, and `build` reports when the three published files no longer fit each other.
- **The example packs are built this way**, with nothing of their content changed: `examples/fgo-chronicle.canon.json` and `examples/toaru-index.canon.json` are what you import, as before; `examples/settings/` has the two setting packs (TYPE-MOON: 254 nodes; A Certain Magical Index: 138) and `examples/story/` the two story parts. A test composes each story part with its setting pack and checks the result against the pack, to the letter.

## 1.68.0 — 2026-12-14

Kernel interface 0.7.8. Example pack: Fate/Grand Order 1.5.0.

- **A fight gets the story's fights of the same kind, whoever is in it.** A precedent used to come only with someone who was in it. In a story without those people (a Holy Grail War whose masters and servants are all new) a fight got none, even when the turn was exactly such a meeting: a Noble Phantasm against Magic Resistance, a dragon slayer against a dragon. Now a precedent is also a case of something: of the nodes of the setting it is linked to, and of what the people in it are (the concepts, rules and shared abilities they are linked to, themselves or through an ability of their own). A fight gets, after everything of its own people, the three precedents nobody there was in that are most like it. How alike: what the precedent shares with those here, over all that either is, each node counting the more the fewer precedents are a case of it. So a duel of just such two comes before a melee that had such two in it.
  - The judge is told that such a precedent is no part of the history of anyone in the fight and that nobody there need know of it: it shows how a meeting of that kind has gone and counts as far as this one is like it. It never stops something the player states as done, as a rule or an ability can. The inspector lists it as "a fight of others" with what it shares.
  - A precedent no longer has to name people of the pack. A fight of people the pack does not have is written without `who`, names them in its text, and is linked to what it is a case of. A precedent with neither `who` nor such a link is refused: nothing would bring it.
  - `query.reach` takes `alike: true` for the same walk; each such node carries `alike`, the nodes it shares.
  - The pack builder takes a precedent written by hand in the review file's `add` (`who`, `event_id`, links).
  - What makes two fights of the same kind is what the pack's graph has as nodes and what its people are linked to. Nothing needs rebuilding: packs built before work as they are.
- **Fate/Grand Order pack 1.4.1**: two nodes, 龙种 (dragon kind) and 屠龙者 (dragon slayer), with the people the pack's own texts show as such linked to them (seven slayers, four of dragon kind), so that a slayer meeting a dragon finds 齐格飞 against 法夫纳. The seven class nodes are also named by 「剑士职阶」, 「魔术师职阶」 and the like (「魔术师职阶」 was read as the concept of a magus).
- **Fate/Grand Order pack 1.5.0** (2026-12-14, the engine is unchanged): the setting graph filled out as the whole setting of TYPE-MOON's works, for use where no lorebook stands beside it. 185 nodes written by hand: how the world is built (parallel worlds and what is pruned, recorded time, the layers of the planet, the Reverse Side and the Inner Sea, the end of the Age of Gods, Gaia, the Ultimate Ones), Magic and each of the five, the principles of magecraft (circuits, crests, od and mana, foundations, arias, rituals, elements, traits, origin, concealment, the workshop), some forty schools and techniques as shared abilities with what they do and where they stop (jewels, runes, Gandr, alchemy, reinforcement, projection, curses, familiars, necromancy, thought magecraft, onmyoudou and more), the Clock Tower with its thirteen departments, ranks and three great families, Atlas with its Six Sources and Seven Superweapons, the Wandering Sea, the Church's Executors, Burial Agency, Eighth Sacrament and overseers, sealing designations, spiritual lands and Second Owners, the demon-hunting families, the rules of Servants in general (classes, alignment, skills, kinds of Noble Phantasm, the body, a Master's sight, rogue and living Servants, blackening, incarnation, summoning without a Grail, the Hassans), Fuyuki and each of its five wars and the dismantling, the Great Holy Grail War and the wars of Tokyo, the Imperial Capital, the Moon, Snowfield and Edo, True Ancestors, Crimson Moon, Dead Apostles, elementals, demons, oni, mixed blood, fairies, and a few places and companies of legend. What used to be only another name of a wider node (the Clock Tower, sealing designation, Magic Circuits, Magic Crests, Executors, the overseer, True Ancestors, Dead Apostles, the workshop, fairies) is a node of its own. Thirty-seven people of the pack are linked to the new nodes (the Hassans, the Round Table, oni, the Argonauts and others). What holds only under conditions says so in a `premise` as before. The texts are the editor's own, from the common setting of the works, with doubtful points looked up in the TYPE-MOON Wiki; what the works leave open is said to be open. The class node Caster is no longer named by a plain 「魔术师」 (it named the class whenever a magus was spoken of).

## 1.67.0 — 2026-12-14

Kernel interface 0.7.7. Example pack: Fate/Grand Order 1.3.0.

- **A node of the setting can say what must be so for it to hold: `premise`.** Some of a setting holds everywhere in its world and some only under conditions: a way of one organization, the people of one land, what one incident made possible. Read without those conditions, the second kind is taken for the common run (a command spell that comes back every day, in an ordinary Holy Grail War). A node now gives them in `premise`, written as conditions and not as whose it is, so that whoever brings them about in a story has it.
  - The engine gives the premise wherever it gives the node: with its whole text, with its one-line gist, to the fight's judge, in the inspector and on the website's graph. The narrator and the reviewer are told that such an entry holds only where its premise is so in the story, as the world stands or as the story has brought it about, and that elsewhere the entries without one stand.
  - `query.inPlay`, `query.reach` and `query.setting` return it. It counts in the budget.
  - A pack is no longer warned of a concept, rule or ability no entity is linked to: since 1.65 a text names it.
  - The pack builder carries `premise` from the review file, and a node may name a source of its own (the project's `extra_sources`).
  - A pack that uses `premise` needs this version of the engine.
- **The Fate/Grand Order pack's setting graph is the setting of the wider work now** (Fate, TYPE-MOON), so a game that is not the story of Chaldea (an ordinary Holy Grail War) is not read by Chaldea's rules.
  - What holds everywhere is written without the game's stage: the basis, servants, masters, magi, mana supply, command spells, phantasmal beasts and the rest no longer speak of singularities, Lostbelts or Fujimaru.
  - What only holds under conditions says them: 16 nodes have a premise (demi-servants, pseudo-servants, Grand servants, shadow servants, phantoms, demon god pillars, Lostbelt kings, Crypters, the fairies of Britain, Yaga, the Heroic Spirit Swordmasters, simple summoning, the summoning system that stands in for a Grail, rayshift, singularities, Lostbelts). The command spell and mana supply nodes tell the ordinary rule first and then how it goes where an institution's system makes and feeds them.
  - 22 nodes of the wider work were added: the Holy Grail War, the Grail, summoning, heroic spirits, spirit form, mystery, magecraft, mystic codes, bounded fields, reality marbles, mystic eyes, the Age of Gods, the Counter Force, the Root, the Mage's Association, the Church, vampires, homunculi, and four of the game's own (the summoning system, rayshift, singularities, Lostbelts). The general ones are the editor's, from the common setting of the works; the pack names that as a second source.
  - "亚从者" is no longer another name of Mash: the word names the concept.

## 1.66.0 — 2026-12-14

Kernel interface 0.7.6. Example packs: A Certain Magical Index 7.3.1, Fate/Grand Order 1.2.0.

- **A node of the setting can have other names.** A turn finds a node by its name standing in the text, and some names are never written whole: the Fate/Grand Order pack has "宝具与真名解放", "灵基与灵核", "魔力供给与契约", and a text that says only "宝具" or "灵核" named nothing. A node, and an entity's ability, now has `aliases`: the other words the story uses for it. Any of them names it, by the same rules as the name (two characters or three letters at least, the longer match wins).
  - Both example packs were gone through node by node. Fate/Grand Order: 11 nodes got other names (宝具, 真名解放, 灵基, 灵核, 魔力供给, 契约, 相性, 知名度, 魔兽, 幻想种, Servant, Master …). A Certain Magical Index had the same problem and more of it: 38 nodes (个人现实, 虚数学区, AIM力场, Level 0, 卢恩, 暗部, 炼金术师, 魔术师 for 魔法师, the English names of powers …).
  - Rules named as a statement ("超能力者使用魔术会受重伤") keep no alias where the story has no word for them: they are reached through the concept they hang off, as before.
  - The pack builder carries `aliases` from the review file into the pack, lists the nodes whose name a story would not write whole and that have none, and refuses an alias that is another node's name or too short.
  - A pack that uses `aliases` on a node or an ability needs this version of the engine.
- **The A Certain Magical Index pack is rebuilt whole by the current builder.** The builder had become stricter while the Fate/Grand Order pack was made, and this pack no longer came out of it clean. Fixed in the builder: where one event has two states that end up on one entity (恋查 read as #028 in that event), each end decision is found by the value it was written for. Decided by hand in the review file: 30 states where a reviewed impact stood beside the event's own state. In 29 the event's own state holds (as the pack already had it); in one the event's own was a misreading and is replaced (上条当麻 burned in `biohacker.001.b44`). Four states now end where the review file says. Eight times an editor placed are labelled as such (约…（编辑推定）).
- **Reading the setting by what texts name is one step of the kernel.** Until now the kernel gave two parts (`query.named`, `query.reach`) and the extension put them together: what those acting are and the rules that come with it, what stays in play over the next turns, how many named nodes a turn starts from. Another host had to write that again.
  - `query.inPlay(state, { texts, owners, actors, carried, chars, most })` does all of it and says of every node why it is there (named by which words, carried from before, what someone is, or reached over which link).
  - `query.inPlayAfter(state, { named, carried, again, raised, turns })` gives what is still in play for the next turn.
  - "At most 8 named nodes" was a number written in the code. The kernel has no such number now (`most` is the caller's; without it, all that are named). In the extension it is a setting, 「设定图（平时）」 in the advanced settings, 8 by default.
  - The extension's own module only words the section for the narrator and the reviewer. What a game is given is the same as before for the same pack.

## 1.65.1 — 2026-12-14

The website shows the setting graph (section 8 of `docs/SETTING_GRAPH_PLAN_ZH.md`). Nothing changes in a game.

- **"The setting, as a graph" on the home page** (<https://taihoukai.github.io/CanonEngine/#setting>, in the menu as Setting): the engine's own reading of an example pack's setting graph, drawn.
  - From a person or a thing: pick one of those offered or search by name. The graph around it is drawn as the engine takes it: what is given whole, what as one line, what was reached against a link, with each link's name.
  - From a sentence: write what a player might write. The words that name something are marked, the graph they bring into play is drawn, and the section the narrator would be given is shown as it is. A sentence that names nothing shows that nothing is added.
  - A budget slider: drag it down and see which nodes are left out first.
  - Click a node for its text and the way it was reached from the start; double-click (or "Start from here") to walk from it.
  - Both example packs (A Certain Magical Index, Fate/Grand Order; the second is loaded when chosen), English and Chinese, and a phone's width.
- A link straight to a section of the home page that the live demo fills (`#minds`, `#chronicle`, `#setting`) now loads the demo at once and stays on that section when the page grows.
- For hosts: `src/core/index.ts` also exports `settingInPlay`, `walkSetting`, `settingNodes` and `linksOf`.
- New page test `tests/e2e/site-setting.mjs` (15 checks).

## 1.65.0 — 2026-12-14

Kernel interface `0.7.5`. Layer 1 of `docs/SETTING_GRAPH_PLAN_ZH.md`: the setting graph is read in any turn, not only in fights. No extra request to the model.

- **A turn that names something of the setting gets that part of the graph.** When the player's message names a node of the pack's setting graph (a concept, a rule, an ability: its name stands in the message), the game master gets what the setting says of it before writing: the named nodes whole, then what they link to and what links to them, a line each. With them goes what those acting are in the setting (the concepts the player character and the people spoken of are linked to) and the rules those concepts come under: "an esper who uses magic is badly hurt" is found when an esper touches magic, though the message names only magic. Before 1.65.0 the graph reached the game master only through a fight's ruling.
  - The reviewer gets the same read of the message and of the reply. A reply that plainly goes against the setting is reported as a note; it does not force a rewrite.
  - What belongs to one entity (its own abilities, what an organization is) is named only where that entity is in the scene or spoken of. A turn that names nothing of the setting gets nothing added.
  - What was named stays in play for the turns that follow, without its name: until three replies in a row have gone by in which neither the player nor the reply named it (the number is a setting), or the story jumps in time. Live, a second message in the same place ("I put my hand on the mossy wall and try again") had lost the place's rules.
  - What the reply itself brings up by name (the game master has someone teleport) is in play for the turn after it: the player answers what the reply showed.
  - Found by name in code, so a thing the message only describes is not found. Node names should be the words the story uses; other words for the same thing go in brackets after the name (see the authoring guide).
  - In a fight, the judge is also shown what the message itself names (a rule turned to use, a shared ability), whoever it is linked to.
- **The inspector's 设定图 page lists what the last replies were given**: the things the message named, what those acting are, what was taken with them, what did not fit; ✓ marks what the reply itself names. Clicking one centres the graph on it.
- **Settings → Advanced → 设定图（平时）**: the switch (on by default), the size limit (2500 characters) and for how many replies a named thing stays in play (3).
- **Kernel**: `query.named(s, { text, owners? })`, the nodes a text names; `query.reach` takes `inward` (from a start that is a node, also the nodes that link to it). Together they give any host the part of the setting a text brings into play. `judge` starts its walk from what the message names as well.
- The extension's requests to the model are unchanged for every turn that names nothing of the setting.

## 1.64.0 — 2026-12-14

Pack format `3.0.0`; kernel interface `0.7.4` (names of types only). The extension's requests to the model are unchanged.

- **The setting graph is called what it is.** In a history pack the section `combat` is now `setting`: the world's setting as a graph (concepts, rules, shared abilities, precedents, dangers and their links). Judging fights is its first use, not what it is. **A pack in format `2.0.0` is refused**, with a message that says what to change: rename the section to `setting` and set `schema_version` to `"3.0.0"`, or rebuild it. The example packs are in the new format (Toaru `7.2.0`, FGO `1.1.0`).
- Inside the engine the graph's types and functions are named for the setting; the fight feature itself (judging, 对抗倾向, the states of a fight) keeps its name. In canon-pack-builder the command is `setting` (its first pass `--part nodes`), with `projects/<project>.setting.json` and `.setting-review.json`.
- The plan for reading the setting graph outside fights, and for what may follow, is in `docs/SETTING_GRAPH_PLAN_ZH.md`.

## 1.63.3 — 2026-12-14

Interface `0.7.3`. The extension's own requests are unchanged.

- **`query.reach`**: the part of the setting graph that some people and things reach — from them (or from nodes of the graph) what they are linked to and the precedents they were in, then outward along the links, by depth and within a budget of characters, nearest first, with what did not fit named. It is the walk `judge` shows its model, now open to a host that asks a model of its own: before, the interface had only the whole graph (`query.setting`) and what one person is linked to directly (`query.links`).

## 1.63.2 — 2026-12-13

Interface `0.7.2`. The extension's own requests are unchanged.

- **An answer that was cut off is not lost** (every step of the kernel). What arrived whole of it is kept: the fields that are complete, and of a list that was cut the items that are complete. The result has `rest`, a step that asks the model only for what is missing; its answer and what was kept are read as one answer, and a second cut gives a `rest` that holds everything so far. The pieces are joined as data, not as text, so it does not depend on a model continuing mid-sentence. Tried on a model with the limit forced low: fourteen people's thinking arrived in four pieces and a long text's reading in six, each whole in the end, for about the output of one uncut answer.
- An answer whose JSON closed is whole, whatever the provider said of how it ended.

## 1.63.1 — 2026-12-13

Interface `0.7.1`. The extension's own requests are unchanged.

- **No fixed numbers in the kernel's steps.** `deliberate` took at most six people, a number carried over from the extension's scenes; it takes any number now, all in one request, and the room for the answer (`maxTokens`) grows with them. Likewise `foresee` takes any `limit` (it stopped at twelve without saying so), `fill` uses every source given and each whole (four a person and 4000 characters each before), `identify` every thing the text shows (twelve before). The checks on a model's answer no longer refuse one for the length of a list (six minds, twelve exchanges or twenty states of a ruling, eight relations of a text and the like).

## 1.63.0 — 2026-12-13

General engine, interface `0.7.0`. With this release nothing of the move to a general engine is left open. The extension's own requests and records are unchanged, except in a game with several player characters (below).

- **An API reference as a web page**: https://taihoukai.github.io/CanonEngine/api/ (from the site's menu, first screen and foot). Everything of the interface, in English and Chinese, with a search; its examples run in the page on the kernel itself, and the tests run every one of them. `docs/ENGINE_API.md` now points there.
- **A world has its calendar** (`createWorld` `calendar`): what one tick is, how many make a day and an hour (or that the world has no days at all), the date of day 0, how long a scene lasts. Everything that writes a time or reads one goes by it; `query.time` gives a time as the world counts it. Before, a day of 1440 minutes was built in.
- **Reading time from a text is the kernel's.** The rules and checks the extension's review had for it (when a text ends; a time that is stated, an amount that passed, a skip; a time only spoken of is not time passing; a text with no word of time moves the clock a little; code holds the estimate to the words that carry it) are one implementation, used by the review and by `read`, on any calendar. `read` takes `before` (the text this one answers), and its answer has `ends` and `time_evidence` in place of `now`.
- **`fill` and `identify`, two more steps for any host.** `fill`: those in a confrontation of whom the setting says nothing get the concepts of the setting they come under and a way of acting, marked as filled in (the lowest source: never a reason to stop a stated outcome). `identify`: someone a text shows without a known name, or something at work that is nobody's own, is told from the people and things of the world. The extension's fight uses both.
- **New in the ledger**: the `style` entry (how someone acts in a confrontation from now on), `filled` on `link`, and on `name` `passing` (words of the scene, over a scene's length after they were last used) and `removed` (the words do not mean them).
- **Types and schemas of the interface**: `dist/canon-kernel.d.mts` / `.d.ts` (one file; the engine's own form of a state and of a world is not in it, and a caller written against it alone is type-checked on every build), `schemas/kernel/world.schema.json` and `entry.schema.json`. The command line takes every step (`<step>.prepare` / `<step>.accept`).
- **Several player characters: the world reacts to each of them.** Contacts, opportunities and small matters were worked out for the leading character only; they are now worked out for each, and a reply offers at most one such matter, to the one reached longest ago.
- `query.written` gives `perceives` back; the kernel's error type lists only the kind the kernel throws (the game adds its own).

## 1.62.0 — 2026-12-13

General engine, interface `0.6.0` (adds to `0.5`; every `0.5` request gives the same answer). The extension's own requests and records are unchanged by this release (compared request by request and state by state).

- **`judge`: one turn of a confrontation, ruled by the world's setting graph**, for any host: who does what with what result, each exchange with its basis in the setting; an outcome the given message states for someone played stands unless an objective mechanism stops it. The confrontation state (who is in it, states, what someone has of the setting, who saw what used) is written by `confrontation` / `state` / `link` / `saw` entries and read by `query.confrontation` / `states` / `links` / `setting`. The extension's 战斗 is built on it: the kernel builds what the judge is shown and checks the ruling; the module adds this game's parts (the Persona and lorebook entries as sources, what the story fixes for later).
- **Reading a text: one implementation for the rules and checks that are general.** What the extension's review of a reply had worked out over many live games is now the kernel's, used by both the review and `read`: how a text changes a relation, how long a change holds, what a text presupposes against the ledger (and when a reader misfiled it), whether someone called new is new, a set given as a whole list.
- **`read` works with markers**: it lists the ones not settled yet, a change can hold until one, and a text that settles one gives a `settle` entry.

## 1.61.0 — 2026-12-12

General engine, interface `0.5.0` (adds to `0.4`; every `0.4` request gives the same answer).

- **Markers: turning points of a world, for anyone.** The kernel kept a table named after the original story's "dispositions" that only a history pack could fill. It is now what it always was underneath: the world's markers and whether each is settled. A world's definition names them (`markers`), a `settle` entry settles one (it happened, or was ruled out), `query.marker` reads it, and a value may last until one (`lasts: { marker }`). A history pack's events are one kind of marker; what a game keeps about each (occurred, diverged, omitted) is the game layer's.
- **Relations between two people in the public interface**: the world's definition gives them in stages (each from a marker on), the `relation` entry changes one, `query.relation` / `relations` read how two stand now. The kernel had all of it; only a history pack could reach it.
- **`deliberate`: what people who think before they act make of a moment** (what they conclude, want and do, and what of it they say, show or keep). The kernel lists what each one knows from the ledger, so nobody plans from what only others know. The extension's 角色盘算 is this step with its own task and knowledge lines: its request to the model keeps the same input and has a shorter instruction text (checked against DeepSeek flash, old and new side by side).
- **`read` reports how relations change**: growing close, a falling-out, a form of address taken up or dropped become `relation` entries (DeepSeek flash: both sides' new forms of address found, nothing reported for an ordinary exchange).
- Stricter: a `lasts` or a relation stage naming a marker the world does not define is refused.

## 1.60.1 — 2026-12-12

The layers of the engine are directories now, and the build checks them. Nothing changes in play (requests and saved state compare equal with 1.60.0) and the interface stays `0.4.1`.

- **The general engine is `src/core/kernel`** (18 files; public interface `src/core/kernel/api.ts`). A history pack and a game on its timeline are `src/core/game`. Everything above the kernel uses it through `kernel/index.ts`, which lists the public interface and the building blocks a module built on the engine needs; the build refuses an import that goes around it, and a name in the list that nothing uses.
- **The kernel type-checks by itself** (`tsconfig.kernel.json`, run by build and test). The fields a game adds to records and events (the original event an occurrence is, a disposition, the player's decisions, combat changes) are declared by the game layer, so kernel code cannot read them.
- **Out of the kernel:** who the player characters are and the reading of a name one of them shares with someone (the kernel's index keeps one hook for it), the views of original events, a pack's events, effects, outcomes and times with their helpers, scene boxes.

## 1.60.0 — 2026-12-12

The general engine stands on its own code. Nothing changes in play: every request to a model and the state after every turn compare equal with 1.59.1 in the unit suite, and the interface stays `0.4.1`.

- **The general engine no longer carries the original story.** Its build (`dist/canon-kernel.mjs`) held the history pack loader, the scheduling of original events, the combat state, 主动敌对 and every task's validator: 1.66 MB. It is built from 17 source files of its own now, 188 KB. The reducer is in two layers: the kernel's (facts, what happened, who knows what, relations, what is to come, names, the clock) and, on top of it, the game's ledger (the original story's events as settled, the player's decisions and contacts, fights, dangers, the scene's frame). The index is in two layers the same way. The build check fails when the kernel imports pack, session or module code again.
- **A grudge is a consequence.** The kernel kept consequences beside the ledger and grudges in 主动敌对's part of the state. Both are one list of the ledger now: a grudge is the hostile consequence of its holder against its target, written the same way by the kernel's entries and by the SillyTavern extension, and read by the same function. A game saved before this has its grudges read as before.

## 1.59.1 — 2026-12-10

General engine, interface `0.4.1`.

- **Knowledge passes only through one who knows.** A consequence says whom it informs of its causes (`informs`). `foresee` leaves out one that nobody does and that would make someone know of an event that is not public ("word reaches his ears", "a familiar saw it"). When `read` reads such a consequence happening, those it informs learn of its causes.
- **A name is one person's.** `read` no longer keeps words for what someone is or does ("the registrar", "the priest before him") as that person's name; the same words for two people, or words that already mean someone else, name nobody.

## 1.59.0 — 2026-12-10

The general engine, after a host's second round with `read` and `foresee` (interface `0.4.0`, docs/ENGINE_API.md; nothing changes in the SillyTavern extension or in Canon Engine Play).

- **A host that keeps its own time.** `read` takes `at`, the story time of the text: every entry is then, and no time the text speaks of moves the clock. Without it, a time that is only spoken of (a plan, a term) no longer counts as time passing.
- **Only those the text speaks of.** `read.accept` leaves out anyone the text does not name or point at (the model gives the words that mean them: a pronoun, a title), and says so in the notes. A newcomer needs its name or quote in the text.
- **Entries carry their words.** Every entry read from a text has `quote`; the ledger takes it as it is.
- **`read` gives `knows` entries**: what someone comes to know about someone that is not an event.
- **An answer that was cut off says so** (`cut`), for `read` and `foresee`: an empty answer or unfinished JSON is never taken for "nothing", and the retry is the same request. `foresee` asks for 4096 tokens instead of 2048.
- **`foresee` takes the world's background**, and each entity's description goes into the requests of `read` and `foresee`.
- **`foresee` may bring in someone the ledger does not have** (a guild, a judge sent for), who knows only what everyone knows.
- `by` of `query.consequences` / `query.due` takes several ids; naming an entity by a list or a number says so.

## 1.58.0 — 2026-12-10

The general engine learns what comes of what happened (interface `0.3.0`, docs/ENGINE_API.md; nothing changes in the SillyTavern extension or in Canon Engine Play).

- **Consequences.** A new entry for something that will happen because of earlier events: what, because of which events, who does it or nobody (a poison takes effect), whom or what it reaches (a person, a group, a place), from when, until when it can still happen, hostile or not. `query.due` now answers with every consequence whose time has come, a grudge being one kind among them; `query.consequences` shows what is still waiting, and says who among those to act has no reason to know why.
- **Thinking ahead (`foresee`).** A model step, prepared and checked like `read`: from the events that just happened to the consequences that follow. Whoever is to act must know the cause; what fails a check is left out with its reason.
- `read` settles an expected consequence when a text shows it happening, and links the event to what it came of.
- `query.knowsOf`: whether someone has reason to know of an event.
- Breaking: `query.due` takes `by` / `to` instead of `target`, and its answer has the consequence's shape.

## 1.57.2 — 2026-12-10

The general engine for embedded JavaScript engines (interface `0.2.1`; nothing changes in the SillyTavern extension or in Canon Engine Play).

- The kernel no longer needs `TextEncoder`: it uses nothing but the language itself, so it runs in a bare V8 or QuickJS embedded in another language.
- `dist/canon-kernel.js`: the same interface as a plain script (one global, `CanonKernel`) for engines that run no modules.
- The "from zero" example in the documentation shows the answers as they are now.

## 1.57.1 — 2026-12-10

The general engine's interface goes to `0.2.0` (docs/ENGINE_API.md), after a first host written from the documentation alone. Nothing changes in the SillyTavern extension or in Canon Engine Play.

- A query that names an entity or an event that is not there is an error (it used to answer with nothing, which read as "nothing known").
- One holder may have several grudges against the same target, and one knower several things known about the same subject: each entry is one of its own with an `id`; a later one no longer replaces the earlier. Grudges may point at the events they are held for (`because`), things known at the events they come from (`events`).
- `recall` also brings what came of an event (the events that name it as a cause), and can be asked for events by id.
- Fact answers say which entry made them so (`entry`) and, for a value that lasts only so long, when it is over (`until`; also in `history`). A `facts` entry without a note no longer shows the placeholder "Facts".
- Reading text: a contradiction in a free-text fact is reported when the model that read the text judges the two cannot both be true (`exact: false`); everything `read.accept` leaves out is listed in `notes` (unknown causes, events, names, claims).
- Documented: how text is matched in `recall` (by the words), that a span's changes hold from its start, which value types are compared for contradictions.

## 1.57.0 — 2026-12-09

- **Several player characters.** A Persona that says the player plays more than one character ("I play both Vera and her brother Osk") is now read as several player characters, each a person of the world with an identity, connections and knowers of their own. Companions, family, pets and subordinates a Persona merely mentions stay people the player character knows.
  - Every rule about the player character holds for each of them: the GM may not decide, speak or act for any of them beyond what the player's message has for that one, and each knows only what that one saw or was told.
  - A grudge is held against one of them and comes for that one; what someone comes to know is about one of them. Where the reviewer does not say which, the code takes the one the words name. When a grudge's time has come, whether its holder came is also decided by the reply's own events (the holder does something to the one they hold it against), not only by the reviewer's list of attackers.
  - A fight has in it the ones who fight (the lead is no longer added to a fight another player character is in), and each is judged from their own part of the Persona.
  - With one player character nothing changes: every request is the same as before, except one line and one field in the Persona-reading prompt. (Checked: all requests and all saved states of the unit suite compared before and after.)
  - Not yet: the world reaching out on its own (contacts about canon events, small matters) still goes to the lead only. A game already started gets the others when the Persona is edited to have them and 更新本局身份 is chosen: they enter the world from then on.
  - For hosts: `HostPort.personas()` may give one Persona per player character (with a key and optionally who controls it), and a player message may be marked with the ones it is written for (`SourceEntry.speaksFor`).
- **A dead holder is not required to come.** Found in a test game: someone held a grudge whose time had come, and died in an event of the story that fell within the same reply. The reply was still required to bring them, and every draft that did was sent back for showing a dead person alive, until the turn failed. A reply is no longer sent back for not bringing a holder who is dead by its end.
- **The engine's memory and reasoning as a library.** The kernel (a ledger of what happened, and questions about it: facts, who knows what, grudges and when they come, what to recall for a scene) is usable from any program without SillyTavern and without a history pack: `dist/canon-kernel.mjs`, or `dist/canon-kernel-cli.mjs` with JSON in and out. Documentation: `docs/ENGINE_API.md` (中文: `docs/ENGINE_API_ZH.md`); example: `examples/minimal-host/`. The SillyTavern extension and Canon Engine Play are unchanged by it.

## 1.56.1 — 2026-12-08

- **Where an object stands is not who holds it.** Reported: the engine stopped at a message with `"the silver box standing by the shoe cabinet" presupposes <box>.holder=<the player>, but the actual state is <someone else>`, a few hours of story after the player had handed the box over. The sentence said where the box was, not who had it; the reviewer made a holder of it. Two changes:
  - The reviewer is told that a holder is claimed only where the words say who has, carries, keeps or owns the object; where a thing stands, lies or is stored says nothing about it. (Measured with the model in use on made-up scenes: the old instructions drew a holder from "stands by the shoe cabinet" in 1 of 6 readings, the new ones in 0 of 6; a reply that does say someone else has kept the object all along is still sent back.)
  - In code: a holder claim that disagrees with the records is ignored when the sentence it is quoted from speaks of nobody, neither the claimed holder by a name nor anyone by a pronoun. A sentence that does speak of a person is checked as before.
  - After the update, Retry reads a message the engine stopped at again, under the new rule.

## 1.56.0 — 2026-12-08

- **A record of the game can be corrected by hand.** The inspector's 当前事实 page has a ✎ on every fact: give the new value (or remove the fact), or add a fact the entity does not have yet. No model is asked. It is the same kind of record as a copilot correction and is checked the same way: the entity, the predicate and the value must be real, a value that changes nothing is refused, and what a HARD event that has not happened results in cannot be set.
  - Not stuck: the change is recorded at once, after the last message.
  - Stuck (the engine stopped at a message, or every draft of a reply was sent back): the engine tries the change first, exactly as it tries a copilot proposal (on a copy of the game, or by running the turn), and it then waits for approval in the copilot dialog. A change the engine cannot go on with is refused with the reasons, and nothing is changed.
  - Corrections are listed at the top of the page (and in the copilot dialog) with **撤销**; this game's records only, never the pack.

## 1.55.0 — 2026-12-07

- **Copilot (许愿): a way out when the game is stuck over what the records say.** When every draft of a reply is sent back, or the engine stops at a message, the status bar shows **许愿**. The player says in their own words what they want; a model (its connection profile and its instructions are the player's choice, in the new Copilot card of the settings) proposes a correction of the records: a set of recorded facts changed from the stuck point on, with one sentence of what is true in this game.
  - **A proposal is tried by the engine before the player sees it.** Its entities, predicates and values are checked in code. Then, for a stopped message, the game is replayed on a copy with the correction in place, and the message and everything after it are read again by the real review. For a failed turn the correction is put in provisionally and the turn itself is run; when a reply passes, the turn waits for the player with that reply. A proposal the engine refuses is never shown: it goes back to the copilot with the engine's reasons (up to three proposals for a stopped message, two for a turn).
  - **Approved or refused whole.** What is shown passed as one whole, so it is taken as one whole. Approve: the correction is recorded (and for a turn the reply that passed is published). Refuse: nothing of it stays, no reply is published. Nothing of the game changes while a proposal waits; a proposal that waited while the conversation was changed no longer applies.
  - **按原样接受 (take it as it stands).** When no change of facts gets through (the problem is not about a recorded fact), or on the player's own button without the copilot, the stopped message or this turn's reply is taken as it is: what the review held against it is waived (and listed), and where it takes a recorded fact to be otherwise, its version is recorded, so the next reply does not meet the same wall. A message taken this way is read the same way when the conversation is read again.
  - A correction is an ordinary record of the game: it is replayed, it is told to later checks ("where an earlier record disagrees, this holds"), and it is listed in the copilot dialog with **撤销**, which takes it out whole.
  - It changes this game's records only, never the pack, and never to what a HARD event that has not happened results in (that comes with the event).

## 1.54.4 — 2026-12-07

- **The status bar says in full what conflicts.** Reported: with "Conflict needs attention" the bar showed one cut line and no way to read the rest. A Details button is now there in that state: it opens the message number, the passage in question and every reason, with a Copy button.

## 1.54.3 — 2026-12-07

- **A turn no longer fails over who holds an object since long ago.** Reported: every reply was sent back with `presupposes <a box>.holder=…, but the actual state is <the player>` about a box that had been handed over a month of story earlier. Two old records were behind it: one filed the box with the player although its own summary said someone else took it, and the next gave the right holder but "for 60 minutes"; when the minutes ran out the box was, in the engine's books, back with the player for good. Two changes:
  - Who holds an object no longer ends by the clock. A `holder` set "for n minutes" holds until the object changes hands (until a canon event still ends it), in new records and in the replay of existing games, so a game with such a record is right again after the update. The reviewer is told that `holder` is always lasting.
  - A reply that takes an object to be with someone else than recorded is no longer sent back when the recorded holder was set more than a day of story time ago: the reply's holder is recorded, with a warning in the turn's trace. Within a day the check is as before (an object does not change hands unseen in the middle of a scene), and a holder that is the outcome of a pending HARD event is never taken this way.

## 1.54.2 — 2026-12-07 (pack 7.1.1)

- **The Canon Engine drawer in the extensions panel opens and closes the right way round.** Reported: the arrow showed "closed" while the settings were open, and after every reload the settings were open again. The drawer's content carried the engine's own layout rule (`display:flex`), which overrode the Tavern's rule that keeps a drawer's content hidden until it is opened; a click then hid it and turned the arrow to "open". The layout now sits on an element inside the drawer's content, so the Tavern alone shows and hides it: closed after a load, like every other extension's drawer.

## The FGO pack is in `examples/` — 2026-12-07

`examples/fgo-chronicle.canon.json` (1.0.0): the *Fate/Grand Order* main-story chronicle in Chinese, 3,721 events, 1,069 entities (462 people), 31 arcs, 662 relations with forms of address, natures and ways of thinking, and combat. It is the pack rebuilt by hand over the entries below, public from now on and kept up to date there whenever it is rebuilt (`pack.release` in `tools/pack-builder/projects/fgo-cn.json`, so a build whose content differs from the published file asks for a higher version). The pack's own `sources` entry and description now name the servant profiles beside the scripts and say it was read by hand. Its sources and whose work the game is: `examples/README.md`. With the pack public, the combat decisions and the combat file built from them (`projects/fgo-cn.combat-review.json`, `projects/fgo-cn.combat.json`) are in the repository too, like the Toaru ones; the downloaded scripts, profiles and model outputs under `work/` stay local.

## pack-builder: combat for the FGO pack, read by hand — 2026-12-07

The FGO pack now carries what a fight needs: the setting, each person's place in it, their abilities, their 对抗倾向 and the original story's fights. FGO has no setting wiki, so the setting is written by hand (46 nodes: the kinds of fighter, the rules of servants, the class skills, a few things several people share). Who is what comes from the data and from the events: every one of the 462 people is linked (servant, class and class skills from the servant profile mapped to them; living people, gods, fairies, Crypters and the rest by hand), with the event from which or until which it holds where a person changes (a class change, a living person who returns as a servant, a possession that ends). The model proposed abilities and 对抗倾向 for each person from the profile mapped to them; all of it was read. An ability stays only where the profile or an event of the pack states it, trimmed to what a fight uses; 61 abilities rest on the events and not on a page (written by hand, or a proposal for someone with no page kept after reading) and are marked `generated`. 793 abilities on 291 people and three objects, each with the time it holds where it changes. 对抗倾向 is kept where it agrees with the person's events, corrected where it does not, 「照常人」 where the proposal invented specifics, and written from the events for people with no page: 502 versions for the 462 people, a later version where someone fights differently from some event on. Of the 923 fights proposed as precedents, 449 are in the pack. A last pass read the result the way the engine reads it, at several times of the story, and found what the per-item reading had not: abilities and 对抗倾向 that belonged to the other of two 灵基, and a noble phantasm dated to the wrong chapter (checked against the script line).

One builder fix: an ability whose id another person already has gets a number, and the same person's uses (`of`) of it now follow it to the new id; before, they pointed at the other person's ability and `place` stopped. Four texts of the core pack found wrong while reading fights are corrected in `projects/fgo-cn.review.json`. The FGO combat decisions and the combat file built from them carry ability texts close to the profiles' own wording, so they stay on this machine with the pack (`.gitignore`). canon-lint 0 errors, 0 warnings; builder checks 0 problems; 121 builder tests.

## pack-builder: the FGO relations read to the end, and every alias of the pack — 2026-12-07

The last tier of the FGO relations is read: the 629 pairs that share 8 to 14 events, the same way as the tiers before (the model proposed, every proposal was read against the two people's shared events and, where a summary was not enough, the script; what stays was written by hand). 214 of them are in the pack, 415 are no relation. `tools/pack-builder/projects/fgo-cn.relations.json` now holds 662 relations out of the 1329 pairs read, with the reason for each of the 667 that are none. The new pairs have their forms of address too, checked the same way as before against the lines each one speaks: the file now carries 1089 forms in 990 views, in 487 of the pairs.

Reading the forms of address showed that the pack's aliases had never been read as a whole, so they were: all 2217, against the scripts. 191 are gone (`projects/fgo-cn.review.json`). An alias was taken out when it names someone or something else (异邦的魔术师 stood on 千子村正 and is what the fairies call 藤丸立香; 奥特瑙斯 stood on 玛修 and is her armour; 反抗者少年 stood on a child of another chapter), when it is a common word or a title many carry (爷爷, 侦探, 骑士王, 罗马皇帝, 牢房, 密林: the engine takes an alias for this entity wherever the word stands), or when it is no name at all (an editing note, a label nested in itself). Names a disguise goes by, nicknames and epithets only one person carries stay.

Two corrections of events came out of the same reading. The enemy that calls itself 麦克白 in Shinjuku is a phantom made after a character of Shakespeare's and only drawn with 罗摩's looks; 罗摩 is no longer in that event. Three events of the sixth Lostbelt said the sage who talks with 诺克娜蕾 was 奥伯龙 in disguise; the script has 贤者格里姆 there and never names 奥伯龙, and the text says so now.

Builder change, with its test (120 tests):

- **A dropped alias stays dropped when a merge brings it back.** An entity merged into another leaves its name there as an alias. `aliases_drop` was applied before the merges, so such a name could not be dropped and the drop was reported as matching nothing; it holds for the merged entity now, and a drop that names nothing is still reported.

canon-lint 0 errors, 0 warnings; builder checks 0 problems. The pack stays local.

## pack-builder: forms of address in the FGO relations, taken from the scripts — 2026-12-07

The 448 relations of the FGO pack now say how the two address each other: 799 forms in 730 views, in 336 of the pairs. The `address` step's proposals were not taken as they came. FGO has no page that says who calls whom what, so the model answers from its memory of the work, and 102 of the 348 forms it proposed are in no line the speaker says. Each form was checked against the scripts instead: for every pair and each side, the lines that person speaks in the quests the two share were searched for forms built on the other's names and for titles standing as an address (御主, 前辈, 主公, 船长, 新所长 …), counted stage by stage of the relation, and read. A form is in the pack only where the speaker's own lines say it; a stage's forms are the ones said in that stage (伽内什小姐 in India, 吉娜可 in Dubai), and a name worn for a while carries its condition (「美狄亚」 while 喀耳刻 passes for her, 「新宿的Archer」 before 莫里亚蒂's name is known). The other's plain full name is never listed, so a side that only ever uses it has no form: 112 pairs have none.

The pack stays local.

## pack-builder: the FGO relations read down to 15 shared events — 2026-12-07

The 185 pairs of the FGO pack that share 15 to 19 events are read as well, the same way: the model proposed, every proposal was read against the two people's shared events, and what stays was written by hand. 65 of them are in the pack, 120 are no relation (same party, a voice on the line, only met on the battlefield). `tools/pack-builder/projects/fgo-cn.relations.json` now holds 448 relations out of 700 pairs read, with the reason for each of the 252 that are none; the review list of people who share many events and have no relation is empty. Eight places where the pack text wrote the player's character as 她 say 他 now (`projects/fgo-cn.review.json`). canon-lint 0 errors, 0 warnings; builder checks 0 problems. Pairs sharing 8 to 14 events are not read. The pack stays local.

## pack-builder: the relations of the FGO pack read pair by pair — 2026-12-06

The FGO pack now carries relations between people, each read by hand: `tools/pack-builder/projects/fgo-cn.relations.json`. The model proposed for the 515 pairs that share 20 events or more; every proposal was read against the two people's shared events. 383 pairs are in the pack (382 of them changed by hand, most written whole), 132 were found to be no relation (two people in the same party, or one of them only a voice on the line). What the reading took out: stages that were a talk, a rescue or a farewell and not a change of the relation; a later summoning of a servant treated as the same person with the earlier one's memories; lines, forms of address and inner thoughts the events do not have; the player's character written as 她. A last pass re-read the texts taken over early against the rules settled later. canon-lint 0 errors, 0 warnings; builder checks 0 problems. Pairs sharing fewer than 20 events are not read yet. The pack stays local.

Builder changes, each with its test (119 tests):

- **A name that starts like a connective is not a sentence that lost its first half.** The check for broken text took 「但丁…」 for a sentence starting with 「但」; a text that starts with a name of the pack is whole.
- **Pairs a person read and found no relation in are decided.** The review list of people who share many events and have no relation leaves out the pairs in the verified file's `rejected`.

## pack-builder: the people of the FGO pack read one by one (常态, 思考方式) — 2026-12-06

The FGO pack's people now have their 常态 and 思考方式, each read by hand. The model's proposals were only that: all 338 常态 and all 253 思考方式 were read against the person's profile and the pack's events, and the decisions are in `tools/pack-builder/projects/fgo-cn.review.json` (`minds`: 215 people). 常态 changed for 171 people: perception the power does not give taken out, 21 versions dropped that were an injury or a turn of the plot, versions added where a person comes back in another form, living people rewritten without a servant's powers, three people who have none. 思考方式 changed for 34 (a name or an event of the story written away, a level set right), and 42 written whole by hand for the people of the story who are not servants and so have no page (every such person in 15 events or more, except the player's own character, an animal and an infant). 14 entity descriptions corrected on the way. The finished pack was read back against every decision: none lost. canon-lint 0 errors, 0 warnings; builder checks 0 problems. The pack and the profiles stay local.

Builder changes, each with its test (119 tests):

- **Servant profiles are a person's page (`atlas.profiles`).** FGO has no wiki in the project; the game's own profile of a servant is the page 常态, 思考方式, relations, forms of address and combat read. Which profile belongs to which person of the pack is written by hand (entity id → servant ids): one name is several servants, and a person of the story is not always the servant of that name. `fetch` downloads the profiles; an entity or a servant that is not there is reported.
- **A person's decisions on people (`minds` in the review file).** `null` takes away what the model wrote for someone who has none (a 常态, one version of it, a 思考方式); a version the model left out is added when its four texts are given; `from_event` moves a version to the event where the change really is; a 思考方式 is written whole for a person who had none (deliberation, sharpness and approach given). What matches nothing is reported, as is a level the engine does not know.

## pack-builder: the FGO project rebuilt by hand to the current pack rules — 2026-12-06

The FGO main-story project (`fgo-cn`) is at the pack scheme of 1.33 and later: every time checked, every state with its end, what an event changes beyond itself written out, no review marks. All 31 chapters were read event by event against the summaries and, where a decision hung on it, the scripts; the decisions are in `tools/pack-builder/projects/fgo-cn.review.json` (3721 events, 2804 ends, 1374 event corrections, 891 pairs of look-alike events decided). The pack itself is built locally from the game's scripts and is not in the repository. Result: canon-lint 0 errors, 0 warnings; builder checks 0 problems.

Builder changes made on the way, each with its test (117 tests):

- **Atlas scripts.** A quest that offers an earlier quest's story again (nine lines in ten the same) is not read twice. Who speaks is read from what the script calls them, not from the figure: a shared figure draws several people, a stray label on a servant's figure is no name, a hidden 「？？？」 line takes the name its figure is given in the same script, and 「？？？」 itself is nobody's name. A quest filed under another chapter's map can be moved (`atlas.quest_war`); people the adapter would join stay apart with `atlas.distinct_characters`.
- **Corrections.** `entities.<id>.new` adds an entity the summaries never made; `events.<id>.at` / `about` say where an event happens or what place it is only about; `secret` makes an event a secret of the people named without putting them at the scene. A baseline fact two merged entities both had is said once. Place frames are worked out after the corrections.
- **Ends and impacts.** A decision is found under the id the pack ends up with (a person's merge or recast), before an older proposal under the earlier id; an impact with `replace` takes out the event's own state also when that state was written for an entity merged later; a recovery in a summary no longer cuts short an end a person decided; two states that a merge puts on one entity and predicate are decided once; the proposals of entities and events that are gone are pruned.
- **One event told twice.** "Until the story ends" does not end at an event that is another one told again; a state the retelling brings to the kept event ends as decided for the kept event.
- **Times.** The pack covers its events as they finally are, a day either side, and the baseline is where that starts (a scene of long ago a person dated lay before the baseline). A person's words on a time stay when the window happens to be the builder's first guess, so a hand estimate always reads as one. The project's `timeline.anchors` now carry the hand calendar's first day of every chapter.
- **A person's decisions hold in the built pack.** Read back against the review file, the finished pack had lost some: a member a person had dropped from an organization's opening list came back under the id a later merge gave them; the end a person gave a holding (who has the grail) was not applied when the holder had been merged, or when the holding was a checked impact; a state written by hand beside an event's own state of another value was left out without a word. A drop now follows merges; a holding ends when a person says so; a hand state stands where the event's own was dropped, and is flagged where both remain.
- **Checks.** `checks.latin_ok` lists the setting's own Latin words; other English in Chinese text is reported.

## 1.54.1 — 2026-12-01 (pack 7.1.1)

- **A reply that runs past midnight no longer fails as "time moves backwards".** Reported: the story was at 19:25, the reply ran to 02:40 the next morning, and the reviewer wrote 02:40 on the same day; the turn was stopped as story time going back, on every reroll and every branch. A time the reviewer gives on the clock's own day more than half a day before the clock (its scene end, or a time the reply reaches) is now read as the next day; a time given on an earlier day stays a past day. The reviewer is also told that a time after midnight is on the next day.

## 1.54.0 — 2026-11-30 (pack 7.1.1)

- **The large window shows the 设定 graph three steps out.** The panel's graph stays two steps out (at most 60 points); the large window goes one step further (at most 160 points), by the same rules (never through another person, people only around the focus), on a third ring.
- **The graph's layout gives each part the room it needs.** A sector is as wide as what it leads to needs on every ring, plus an even share of what is left; a first ring written along the radius takes only the room such a name needs. Before, a crowded first ring took the whole turn and a node with many links squeezed them together. A name along the radius stops short (…) where what its point leads to sits on the next ring, and a name is written only where it fits beside the next at its size; whole names show under the pointer, as before.

## 1.53.0 — 2026-11-30 (pack 7.1.1)

- **The 设定 graph opens in a large window.** The graph in the inspector's 设定 page has a ⤢ button in its corner: it shows the same graph in a window over the whole page, with its names written larger, while the panel keeps its size. Clicking a point there centres on it as in the panel (the panel's page follows); ✕, Esc or a click beside the window closes it (Esc no longer closes the panel while the window is open).

## 1.51.8 — 2026-11-26 (pack 7.1.1)

- **A reply the model gives as a tool call is read as the reply.** Some presets make the story model answer through a tool (one reported: `mie_reply`, with fields such as story_scene, status and think); the preset's own extension turns the call into text for ordinary replies, but Canon Engine's draft is a quiet generation it does not see, and Canon also dropped tool calls when it folded its streamed request back into one reply. The draft came back with no text (finish `tool_calls`), was resent once as empty, and the turn failed. Canon now keeps the tool calls, and when a draft has no text it takes the call's text fields as the reply, in the order given: a single field as it is, several each in a tag of its name (a field that already starts with its tag stays as it is, so the preset's own display rules still apply); fields named think, thinking, reasoning or analysis go to the reply's reasoning block. Arguments cut off at the output limit are read as far as they go. Nothing else about a preset is adapted.

## 1.51.7 — 2026-11-25 (pack 7.1.1)

- **A call's time limit counts from when it is sent, not from when it was queued.** A new user's first game timed out. SillyTavern's Canon Engine sends one model call at a time, and the first turn's 本局设定 check queues all its parts at once (tens of them), each with the 5-minute call limit already running. With a model that takes 20 seconds a part, the later parts used up their whole limit waiting in the queue and failed without ever being sent, were tried once more the same way, and were then left unchecked; the second looks at rewrites queued behind them were skipped the same way. (With DeepSeek at about 7 seconds a part the queue stayed under the limit, which is why it did not show in testing.) The limit now starts when the call goes out, and the check's parts and second looks have no whole-step limit counted from the queue; each call still has its own limit and a bounded number of tries.

## 1.51.6 — 2026-11-25 (pack 7.1.1)

- **称呼 are of people, organizations and objects, not places.** The 称呼 page showed 「宿舍楼下」 and 「隔壁宿舍」 as 宿舍: a spot below the dorm and the room next door, neither a name of the dorm, kept for hours as if they were. The table is for who words mean (the people a fight or a reply is about, an organization, the thing someone holds); nothing reads a place's words through it. Words for places and other things are no longer written down, and those written before are left out (they disappear from the page in games already started). The panel does not take a place either. Within the turn that reads them, such words still lead to the place.

## 1.51.5 — 2026-11-25 (pack 7.1.1)

- **A copy installed from main says so.** main carries changes not yet verified. When Canon Engine finds (through SillyTavern's own extension API) that it was installed from the main branch, it shows a popup once per commit: what main is, and how to install a verified version instead. The new **`release`** branch is always the latest version that was tested end to end (each is also a tag); installed from it, SillyTavern's update keeps you there. A tag can be installed as well, but SillyTavern cannot update a tag install (its update and branch switch only know branches). Installs from `release`, from a tag, or not from git show nothing.

## 1.51.4 — 2026-11-25 (pack 7.1.1)

- **The second look may quote two changes together.** 「常盘台中学目前有两名 Level 5」 is untrue only from two changes at once (the player is a Level 5; the player is a student there); asked for one change's words, the second look compared each alone and kept the old count. It may now quote several changes, each quote checked as a change's own words. A Persona that says its character is a Level 5 "not counted among the seven" is still read as it is written: the count of seven may stay.

## 1.51.3 — 2026-11-25 (pack 7.1.1)

- **Each rewrite of this game's world gets a second look.** In both live games the check rewrote 白井黑子 (and 常盘台宿舍, 洁斋雪紫) so that she was no longer 美琴's roommate, because the player "lives next to 美琴 and has no roommate". Replayed, the check did so in two runs of three, and a rule against it in its instructions did not stop it. Every rewrite or removal the check proposes is now asked about on its own: what the text's words are about, the change's own words about that same thing (quoted, and the quote is checked against the changes), and only then whether they cannot both hold. One that does not hold up is not made and is listed under 未采用的改写 with why. On the live cases this stopped 8 of the 9 wrong rewrites and kept 17 of 18 right ones, for about $0.005 a game. A second look that fails leaves the verdict as it was.
- **本局设定 say whose each thing is.** One change was read as 「……住在御坂美琴隔壁宿舍……该宿舍没有舍友」, which can be read as 美琴's room. Each change now names every person and says when a detail (a room, a roommate, a post) is the player's own.

## 1.51.2 — 2026-11-25 (pack 7.1.1)

- **A person's name finds texts only with what the change is about.** With 塞拉菲娜 (12 changes: who knows her secret, whom she is friends with, whom she lives next to) the first game's check read 2788 texts in 71 calls, $0.30 at peak: the Persona reading marked those people as altered, and every text about each of them (100–550 apiece) was read. A text can contradict "土御门 knows her secret" only where it also speaks of what the change is about. A person's name now searches only together with another word of the same change that is not a person's name and not another name of the same one (美琴 with 宿舍, not 美琴 with 超电磁炮); an altered word that is common in the world (学园都市, 暗部) the same way. A change that names nothing else still reads every text about its person. The reading is also told plainly that knowing the player, being their friend, lover, neighbor, superior or subordinate changes nothing about that person. On the live games' own changes: 880–1675 texts for 塞拉菲娜 instead of 1800–2790, 314 for 神光爱丽丝 instead of 1468; none of the 16 and 9 texts the games changed was left out.

## 1.51.1 — 2026-11-25 (pack 7.1.1)

- **What a change alters is found under its other names when it is given as an entry's title.** In the live test the Persona reading gave the altered thing as the lorebook entry's title, 「Level 5/超能力者」, instead of copying the word from the change's terms, so 超能力者 did not search, and a text that says only 「七位超能力者」 was not checked. An altered thing now finds by the keys of an entry whose title it is, by its parts that are terms, and by a longer term naming it (never by a shorter word inside it: 学园都市 in 学园都市统括理事会). The reading is told to copy the words from terms, and that what a change alters never decides whether the change is listed.

## 1.51.0 — 2026-11-25 (pack 7.1.1)

- **The 本局设定 check reads only what a change could make untrue.** Measured live with every request's usage (魔禁, 神光爱丽丝, a first game): the first turn cost $0.36 at peak prices, and $0.24 of it was this check. It read 2321 lorebook entries and pack texts in full in 59 calls, because a text was read when it had any word of any change, and words like 学园都市, 御坂美琴 and 能力者 are in a fifth of the world's texts. None of the 13 texts the check changed was found by those words alone: each had a word for what a change alters (Level 5, 超能力者, 宿舍, 常盘台中学). Reading the Persona's 本局设定 now also says, for each change, which of its words name what it alters (a count or ranking, a post or group whose members change, a person whose own facts change). Those words always search, with the other keys of the lorebook entry about that thing (超能力者 for Level 5). The change's other words search only where they are not common in this world (in at most 4% of its texts; for a change only about the player, 1%). A change that alters a common thing ("美琴 is a boy here") still reads every text about it, and a change added by hand searches with all its words, as before. Tried on the live game's own requests: 484 texts read instead of 2548, and none of the texts the old check changed was left out. Small worlds (under 300 texts) search as before.
- **Requests are laid out for the provider's prompt cache.** DeepSeek charges about 2% for input it has seen at the start of an earlier request. Each task's input began with what changes every call (the reply being checked, the current time), so most of a turn's input was paid in full. A task's fields now go from what holds for the whole game, through the large context, to what changes every call, with the thing the call is about last. The review's instruction about companions' chance events is part of its instructions every turn (it was there only on some turns, and its instructions then differed). On the live game's 173 requests this serves about a fifth more of the input from the cache (integrate 19% → 49%, impact 10% → 67%).
- **The memo says why it reused nothing after an update.** When an update changes how a step asks the model, the answers earlier games got the old way are dropped (they could never be found again) and the turn's timing line says which steps were asked anew, instead of only showing nothing reused. This release changes how 本局设定 is read: the first game with each Persona reads it and checks the world once more.
- **What each task cost.** The usage of every analysis call is now kept per task (calls, input, the part served from the cache, output, cost) with the turn's timings.

## 1.50.3 — 2026-11-23 (pack 7.1.1)

- **The inspector's search box works with an input method.** On 设定 and 战斗 every key rebuilt the page, search box included, and a Chinese input method lost its composition: typing yubanmeiqin gave 「yyubanmmeiqin」 and no candidates. A rebuild now leaves the search box alone, nothing is searched while a word is being composed (only once the characters are chosen), and those two pages wait a moment after the last key. An engine refresh while typing on any page keeps the box as well.

## 1.50.2 — 2026-11-23 (pack 7.1.1)

- **设定 has its own page.** The pack's setting (concepts, rules, abilities, precedents, dangers, and the graph) was the last part of the 战斗 page. It is not only used in fights any more: 主动敌对 finds who may come for the player among the dangers of a place, and the player's abilities are linked to it. It is now 检查面板 → 世界 → 设定. A node's name on the 战斗 page opens it there.

## 1.50.1 — 2026-11-23 (pack 7.1.1)

- **The saving holds for a game started at another time too.** In the live test, a game with the same Persona started a day earlier paid the whole lorebook check again. The Persona reading is given who is in each organization at the start time, which differs from day to day (ITEM, the armed Level 0 group), so it is read again, and it also wrote the 本局设定 changes, worded a little differently each time. 本局设定 is now read on its own from the Persona, the world's description and the lorebook background, nothing that depends on the time, and the check is given the player by name only. A game at another start time takes the same changes and all their verdicts.
- **A place inside the recorded one is no contradiction.** The reviewer refused a reply in which Index says 当麻 should be at the dormitory, because his recorded whereabouts were Academy City, and added its own guess of what she would do. A contradiction now needs a record that rules it out: a room of a building, a building of a district or city, agrees with it.

## 1.50.0 — 2026-11-23 (pack 7.1.1)

- **A new game does not pay again for what an earlier game asked.** Binding a pack never called the model. What made a first turn cost four to five times a normal one was reading the Persona against the world and checking the lorebook and the pack's texts against the Persona's 本局设定: 43 to 115 calls, every new game, with the same answers. These answers are now kept beside the pack (`canon-memo-….json` in SillyTavern's user files) and reused by any later game with the same pack, Persona and lorebook entries; only what changed is asked again (an edited lorebook entry is the only text checked again). Whether a companion knows their next canon event is kept the same way. The turn's timing line shows how many answers were reused. 重新检查 still asks everything anew. Packs and chats are unchanged.

## 1.49.10 — 2026-11-22 (pack 7.1.1)

- **Someone taking an object is not who held it.** In the reply, the player character stole the archive key from the archivist's desk. The reply's newcomer was taken for the archivist because their words had the key in them. An object that changes hands in the reply no longer tells who a newcomer is.
- **The browser tests run again.** The mock model had no answers for the tasks added since 1.46 (who a newcomer is, reading the Persona's abilities). Its Persona reading still gave a field the format had dropped, and one test still wrote a person's 常态 and 思考方式 in the format from before 1.47. Every turn had failed at the Persona reading, so 22 of 111 checks passed. All 127 now pass, and the story session's 12 pass as well.

## 1.49.9 — 2026-11-22 (pack 7.1.1)

- **A pack without combat tells its people apart too.** Telling who a described newcomer is had sat with the fight analysis, and a pack whose story has no fighting skipped it altogether. It is now done in any pack. Only things at work in a fight still need a pack with combat.

## 1.49.8 — 2026-11-22 (pack 7.1.1)

- **Someone the story brought in is who the next message may mean.** The reply registered the crew-cut thug as a new person 「寸头混混」. The next message's 「那个寸头」 could not be read as him: the reading was not shown who was with the player, and the list of whom a newcomer might be held only the setting's people. So the thug was taken for 杉谷. The people with the player character where the last reply ended are now shown to the reading, and the people the story brought in are offered as candidates too.

## 1.49.7 — 2026-11-22 (pack 7.1.1)

- **Who a newcomer is, outside a fight too.** Two thugs blocked the player's way, and one of them held the gun 滨面 held at that moment. Nobody had fought yet, so nobody asked who he was. The reply then made him a new person 「金发刺猬头混混」, and the next turn's gun was "his" against the world's 滨面. The people the player's message describes are now told apart whether or not a fight is under way. This covers a fight's newcomers and the people the reading described but could not name: by the message's own references, by what they hold, or by asking with candidates. Only things at work in a fight are left to fights. A newcomer the reply introduces holding an object the world says someone holds now is that someone, unless the reply also names them separately.

## 1.49.6 — 2026-11-22 (pack 7.1.1)

- **称呼: a bare word for a kind of person is not written down.** The reply's 「混混」 was written down as 滨面, so the next thug in the scene would have been him too. A description now stands for someone only if it says more than a kind: at least three CJK characters or two words (「金发混混」, "the blond thug"). A nickname is another name and is kept as it is.

## 1.49.5 — 2026-11-22 (pack 7.1.1)

- **称呼: words that only point at a place are not written down.** 「那边」 had been written down as a street. Words such as 那边, 这里 and there are now left out, like 那家伙 and 这位先生.
- **The same word of the player's twice is one record.** Adding words in 称呼 that already meant that one wrote a second record, so 撤销 took back only one of the two and the words still held. A word the player has already given (or already taken away) is now not written again.

## 1.49.4 — 2026-11-22 (pack 7.1.1)

- **A newcomer whose words have an organization in them is a person.** 「扎着双马尾的风纪委员少女」 has 风纪委员 in it. The loose name match took her for the organization, which then fought in her place, and nobody asked who she was. This mistake is older than 称呼. A fight's newcomer is now only ever a person, and the people a fight names are found by exact name. A newcomer the reply introduces is someone known only if that one is of the same kind.
- **What the reading of the reply finds is kept only for someone in the scene.** The reply's 「御坂美琴的妹妹」 meant the goggled sister standing right there, but the reading took it for 最后之作, who was nowhere near. That mistake was written down. The reading's words for someone are now written down only if the review finds that one in the scene: present, part of it, or in what happens in it. The review's own finding (a newcomer who is someone known) always stands.

## 1.49.3 — 2026-11-22 (pack 7.1.1)

- **Each newcomer of a fight gets their own candidates.** A thief and a twin-tailed girl of 风纪委员 who appeared out of thin air came into the same fight. The list of people they might be has 16 places: the people near the story took 8, and the thief's best took the other 8. 白井黑子, the girl's best match, was never offered, so the girl was taken for someone else (炸纺). Each newcomer now gets their best in turn, and keeps at least four places of their own.
- **称呼: words that only point are not written down.** 「那家伙」 and 「这位先生」 had been written down as 滨面. Words made only of a demonstrative and a word for anyone (那家伙, 这位先生, that guy) say nothing about whom they mean, and are now left out like pronouns. Words the reading calls something other than a person, place, object or organization (the player's power 「光之实体」) no longer mean a person.

## 1.49.2 — 2026-11-22 (pack 7.1.1)

- **称呼: only words that describe someone or are another name of theirs, of the right kind.** The reading of the player's message called 「公园的自动贩卖机」 the park "directly" (the machine is in the park), and the words were written down as the park. The next message's 「机器」 was then the park too. Words are now written down only when the reading calls them a description or another name (never "direct" words that are no name of theirs). They must also be of the kind the reading says the words are: the reading of the player's message now says what each phrase is (a person, place, object or organization), as the reading of the reply already did. The reading is also told that a candidate is the entity the phrase is, never one it is only in or near.

## 1.49.1 — 2026-11-22 (pack 7.1.1)

- **Someone a canon event brings in is the story's, not a departure from the ruling.** 半藏 had to come to 滨面 in the reply (their meeting comes without warning while 滨面 is with the player). The review then called his arrival, and the player character's answer to him, a departure from the fight's ruling. The two requirements left no reply that could pass. A ruling departure about a person whom a canon event brings into the reply, and who is not in the fight, is now a note, not a reason to write the reply again. The reviewer is also told so.

## 1.49.0 — 2026-11-22 (pack 7.1.1)

- **称呼: one table of whom the words of the story mean.** The same kind of mistake kept coming back: the fight knew 「金发混混」 as 滨面 and the reply made him a new person; what the player asserted of 「金发混混」 was the words, nobody; the reply's 「爱丽丝」, the player character, was filed on 爱丽丝·异典. It had been fixed at least nine times, each in the step where it showed. The cause was that each step (reading the player's message, who a fight's newcomer is, reading and reviewing the reply, the ruling) looked words up on its own, about thirty places with slightly different rules, and what one step found was never kept for the next. Now:
  - each step writes down whom it found words to mean, with the message or reply (a reference with one candidate by words that are not a name of theirs, never a pronoun; a fight's newcomer; a reply's newcomer the review says is someone known);
  - every step looks words up through one lookup: this turn's words, then the table, then names. A name the player character shares with someone is the player character unless the text names the other by a name of their own;
  - words found in the text hold for the scene: they are over three hours of story time after they were last used for that one. A message or reply that moves time on is read at that time;
  - the reading steps are shown the words in force, and the ruling each fighter's;
  - 检查面板 → 世界 → 称呼 shows them (whom, which step, the quote, until when). The player can make words mean someone from now on, say words are not someone, or take back their own word.
  - The fight no longer keeps its own list of whom it identified (`FightChange.identified` is gone); the 战斗 page shows the table's words for each fighter.

## 1.48.6 — 2026-11-22 (pack 7.1.1)

- **A link quoted as someone's state.** The ruling cited 「是 level-0」 as what is so of 滨面 (`world:hamazura-shiage`). That line is one of his links, so the basis was dropped. A `world:` basis whose words are one of that person's link lines now counts as that node.

## 1.48.5 — 2026-11-22 (pack 7.1.1)

- **What the player asserts names entities, never words.** 「一个金发混混手持女式手枪」 set the gun's holder to the words 「金发混混」, which are nobody. So although the fight knew the thug as 滨面, the ruling found no one holding the gun and dropped its handover. A person or object a player's assertion names is now resolved before it is recorded: by id, by the fight's identification of a newcomer (「金发混混」 → 滨面), or by a name that fits exactly one entity. A value that names nobody is left out rather than recorded as words. The fight's identification now runs before the assertions are read.
- **Someone the fight has identified is not new in the reply.** The reply's 「金发混混」 used to become a new person beside 滨面. Now a newcomer the reply introduces under the words the fight identified is that person.
- **A name the player character shares with someone else.** 神光爱丽丝 and the pack's 爱丽丝·异典 are both 「爱丽丝」. The reply's 「爱丽丝低头看了看手里的枪」 was filed on 爱丽丝·异典, and every draft of the turn failed against the gun the player held. In a reply to the player, such a name is now the player character, unless the reply also names the other one by a name only they have.

## 1.48.4 — 2026-11-21 (pack 7.1.1)

- **A handover written by name.** The ruling handed the gun over as 「女式手枪」 instead of its id, and it was dropped as held by nobody. An object or a receiver is now also found by name, among what someone here holds and the people here.

## 1.48.3 — 2026-11-21 (pack 7.1.1)

- **What an event under way hands someone.** At 15:30 the story was inside the window of the event that gives 滨面 the ladies' handgun (15:20–15:40). That event was not settled yet, so the world did not yet say who held the gun. The thug holding it was not known as 滨面, and the gun taken from him belonged to nobody. Until the world says who holds an object, a fight now goes by whom an event under way now, or starting within three hours, hands it to. This applies both to telling who someone is and to what they hold in the ruling.

## 1.48.2 — 2026-11-21 (pack 7.1.1)

- **A device the story keeps is not destroyed in a fight.** Told that the 能力下降 is destroyed only in the raid two days later, the ruling still had Alice cut it open. A thing at work in a fight now stops with how it stops: destroyed, switched off, carried off or out of reach. A ruling that destroys a thing the story keeps, or doesn't say how, is ruled again with that thing marked as not destroyed.
- **Someone known by what they hold.** The blond thug with a ladies' handgun was "too ordinary" to be 滨面, though the gun was the one 滨面 held at that moment. As a result, the gun taken from him belonged to nobody. A newcomer holding an object the world says someone holds now is now that person. Candidates are shown and matched with what they hold (茵蒂克丝 wears the 移动教会).
- **Who may be about now.** The silver-haired nun on the rooftops, an hour before 「茵蒂克丝坠落阳台」, was offered nobody but other nuns. The people of the story's events under way now, or starting within three hours, now count as people who may be here. They come first, for the reading of the message and for telling who a newcomer is.
- **Pack 7.1.1: a state's end is the ends review's.** 麦野 still lay 「倒下」 a year after the fight it came from. The review had made that six hours, but the impact's own "lasting" won. The checked end of a state now decides how long it holds, and 27 states now end where the review said. Each of these was read again, and two that ended before they began were fixed (花野, 马太·利斯). A new builder check finds such ends. States that were only moments long but had been kept for good now end: 埃扎力, 结标, 蜜蚁, 凯莉莎, and 麦野's 「失去战斗能力」.

## 1.48.1 — 2026-11-21 (pack 7.1.0)

- **A fight knows what the story fixes for later.** Alice cut the 能力下降 in a gang's factory two days before the raid in which 美琴 destroys it. The ruling had it cut, and the reply check refused every reply that showed it, so the turn failed. A fight is now told the outcomes of the next HARD events about someone in it, what they hold, or the thing at work in it. Such an outcome does not happen in the fight: the attempt falls short in a way that fits, and a player's outcome that would bring it about is stopped by it. An event whose window is already open is not held back (the fight may be that event).
- **What is so of someone stops an outcome.** "The sword is still in his hand" counted as mere judgement, so the stop was ruled again. A fighter's states, what they hold and the world's record of them are now a basis that stops an outcome, quoted.
- **The names in the Persona.** The Persona was read with `{{user}}` left in it, so 塞拉菲娜's abilities read 「使{{user}}可以复制、操控原初之火」. `{{user}}`, `{{char}}`, `<USER>` and `<BOT>` now become the names, as SillyTavern sends them. The other macros stay as they are: `{{random}}` or `{{time}}` would make the same Persona look changed. A Persona read before this shows as changed once.
- **A person the reading names by an alias.** The reading named the silver-haired nun on the rooftop "index-librorum-prohibitorum", an alias of 茵蒂克丝 written as an id. It matched nobody, so she fought as a stranger. A candidate written as a name now counts as the one entity it names.

## 1.48.0 — 2026-11-21 (pack 7.1.0)

- **A power and its uses.** 神光爱丽丝's 万光统御 was read as five separate abilities: the power itself, plus 光之实体, 光子振动炮, 神经光同步 and 光子手术刀 listed beside it. That caused two problems:
  - the power's text listed all the uses again;
  - its cost (it uses up the light around her) seemed to apply to none of the uses.

  An ability can now be a use of another ability of the same character. A use tells only what is its own, and the power's conditions, cost, limits and counters hold for it too. Fights get the power followed by its uses, and the 身份 page lists the uses under the power. Reading the Persona now gives a power with its uses. The read holds up when the uses don't name the power exactly:
  - a use may name the power by either of its names (the one inside or outside brackets);
  - a use of a use is attached to the power;
  - a name that fits nothing, or uses that point at each other, are kept as standalone abilities, and the notes say so.

  A chat whose identity was read before this release is offered a re-read.
- **An object taken in a fight changes hands in the world.** When Alice tore 阿斯卡隆 out of 后方之水's hands, the ruling only noted 「失去阿斯卡隆」 as a state. The world still had him holding it, so in the next turn the sword still counted as his and not hers. A ruling now says which object changes hands, and who holds it is recorded as a fact. The object's powers go with it, the GM writes the handover, and the panel lists it. The ruling can only move an object someone present holds, and only to someone present.
- **A fight sees what the world says about the fighters.** On the night 上条's right arm is cut off in the original story, a ruling had him block with that arm: the judge saw only the fight's own states. It now also gets each fighter's current facts from the world (an injury, a condition, a form).
- **The Persona is not linked to a kind it only resembles.** Alice was linked to 「普通人」 under the label 「现场权限等同于警备员」.
- **The pack's characters too.** Every character with several abilities was read again, and 107 abilities are now uses of a power:
  - 一方通行's 反射 and 矢量控制;
  - 麦野's 电子射线, 光之护盾 and 反作用力移动;
  - 茵蒂克丝's 自动书记 spells;
  - 欧莉安娜's 速记原典 spells;
  - 垣根's uses of 未元物质;
  - 削板's 骨气.

  Standalone weapons, skills and second powers stay their own abilities.

## 1.47.0 — 2026-11-21 (pack 7.0.0)

- **One record per character, item and organization.** The 战斗设定 graph had written much of the cast a second time. Of its 998 abilities, 944 belonged to a single person, and 56 nodes were things the pack already has as entries, such as 幻想杀手, 阿斯卡隆, 天草式十字凄教 and 英国清教. Now:
  - a person's own powers, an item's function and what an organization is in a fight are written on that entry;
  - the setting keeps only what belongs to no one: kinds of fighter, rules, shared techniques and devices (firearms, a kind of spell), and the original story's fights.
- **What an entry has comes in fixed kinds:** 常态, 思考方式, 对抗倾向, 能力, 设定归属 and 战斗中. Each kind is checked on its own and allowed only on some kinds of entry. Each part of the engine reads only the kinds it needs, which makes adding or fixing one kind a local change. The pack format is now 2.0.0; an older pack is refused with a note to rebuild it.
- **What someone holds and where they belong are facts of the world.** Their item's or organization's powers reach a fight through those facts, so a change in play reaches every part of the engine:
  - 阿斯卡隆 goes with whoever holds it;
  - 幻想杀手 leaves 上条 when 右方之火 cuts it off, and comes back when the golden hand is gone;
  - a member of 天草式 also gets what 英国清教 is, because 天草式 belongs to it.
- **Your character is read like everyone else.** Reading your Persona now produces abilities in the same parts as any character of the world: how it works, what it does, conditions, cost, limits and counters. A part the Persona marks as secret is known only to you and the people it says know your secrets. Fights judge your character by these, and the 身份 page lists them.
- **The pack data was checked item by item.** The Toaru pack (7.0.0) is rebuilt in the new shape:
  - every node's placement was decided by hand;
  - missing facts were added: the members of 英国清教, 必要之恶教会 and 特别例外处理小队, and who holds 幻想杀手, 移动教会, 项圈, 理想放逐, 使徒十字, 含羞草 and 战乱之剑;
  - two entry errors were fixed: 战乱之剑 was entered as a place (it is 玛丽安's sword), and a duplicate entry of 自动书记远程控制灵装 was merged.

## 1.46.6 — 2026-11-21

- **One person is in a fight once.** The man in the white suit at 三泽塾 was in Alice's fight twice:
  - as 奥雷欧斯·伊萨德, whom the reading of your message took the words to mean;
  - as a newcomer described by his looks, who was then matched to his double, 奥雷欧斯替身.

  A newcomer whose words the reading already resolved to one person is now that person.
- **Your character's fame reaches the fight.** 垣根帝督 was ruled to know nothing of Seraphina's powers, though her Persona says nearly everyone knows the fire-loving Level 5 of Tokiwadai. The ruling now gets your character's public identity as what anyone may know of them. Anything beyond that, the others know only from what the story has shown them.

## 1.46.5 — 2026-11-21

- **Your character's short name is theirs.** A reply that called 神光爱丽丝 「爱丽丝」 was refused: the setting has another 爱丽丝 (爱丽丝·异典), and the short name wasn't among your character's names. Reading the Persona now lists every name the story may call them by, including the given or family name alone. A name written in parts (塞拉菲娜·格拉默根) also gets its first and last parts. This takes effect for chats started from now on, since the reading happens when a chat starts.

## 1.46.4 — 2026-11-21

- **A plan step set before now no longer fails the turn.** Alice burst into 三泽塾 at 19:25, while 奥雷欧斯 was mid-attack. The planner kept writing steps for canon beats from earlier that hour. All three proposals were refused as "scheduled entirely in the past", and the turn failed. Such a step can't happen, so it is now dropped, together with the steps that depend on it.

## 1.46.3 — 2026-11-21

- **A HARD canon outcome told in other words is no longer refused.** When your character walked in on 结标淡希 having just attacked 白井黑子, the reply described the injury as 「肩膀与侧腹被金属钉贯穿」, but the pack writes 「肩部与身体多处被螺丝钉、针贯穿」. That counted as a different result, and two replies were sent back. For a fact written as free text, other wording is no conflict. The reviewer's check decides whether the required content is there, and the pack's wording is kept.
- **A state that gets worse takes the old one's place.** Asking in words didn't work: Seraphina's vessel pain piled up as 「隐隐作痛」, 「刺痛加剧」 and 「左臂刺痛」 side by side. Each new state in a ruling now says which current state it replaces, and that one ends.

## 1.46.2 — 2026-11-21

- **A device in a fight can stop, and what it causes ends with it.** Once found, 能力下降 (Capacity Down) stayed "at work" for the whole fight, even after your character burned it. Its headache was given a guessed ten minutes, so it was gone before the next turn. Now:
  - a ruling can say a thing at work stops (destroyed, switched off, carried off), and it leaves the fight;
  - a state can last *while* such a thing goes on (the headache from its noise), and it ends when the thing stops or the fight is over;
  - the panel shows both: the ruling's 「不再起作用」 chip, and 「随「能力下降」」 beside the state.
- **Citing a part of a thing counts.** The ruling cited the device as 「capacity-down:effect」 (the way the fighters' knowledge lists it), and that was thrown away as "not given".
- **Someone with your character is there from the first message.** Out shopping with 御坂美琴 when a thief strikes, she was nobody present, so she could never step in. Whoever your message has with them can now join. Whether someone joins is also judged by what your message makes happen now. Live, a thief who came back at your character with a knife was ruled to have "given up", because the last reply had him run off.
- **A person's own gear isn't a separate thing at work.** 结标淡希's flashlight came into the fight both with her and as a thing of its own once she was identified. Now it only comes with her.
- **A state that gets worse replaces the old one.** 「隐隐作痛」 stayed beside 「刺痛加剧」.
- **Three readings that failed on form, not content, no longer do:**
  - a time past midnight written as minute 1450 of the day before (the planner): it is now read as 00:10 the next day;
  - a profile with `public_identity` both inside `player` and beside it;
  - a remark field beside a field (`scene_groups_note`).

## 1.46.1 — 2026-11-21

- **An ambush by people with no names is a fight again.** A gang of Skill-Out jumping your character recorded no fight at all, so nothing was ruled. The message named the thugs as new people, but listed them under another name among the fighters. Everyone your message brings in as a new person is now in the fight, whatever the fighter list calls them.
- **A device a gang carries is found.** The jamming noise in that ambush was never offered as 能力下降 (Capacity Down), for two reasons:
  - the setting's things were left out when any *possible* person had them (a gang member holds it), not only when a fighter did;
  - your words (刺耳的高频噪音, 头痛欲裂) share no pair of characters with its text (声音, 头疼).

  Now only the fighters' own things are left out, and single characters count too, at half weight. Capacity Down now ranks 2nd–3rd for those words (it was 30th).
- **Your own powers and a fighter's own gear are not "things at work".** Your light shield was matched to 麦野沈利's 光之护盾, your light blade to a generic 切断攻击, 结标淡希's own flashlight to someone else's flashlight weapon, and 神裂火织's sword to 五和's. The call now sees what each fighter has (yours from your Persona), and it answers every thing your message shows, with 「none」 allowed. Asked only for the things at work, it had listed things it said were not ones.
- **A Level 5 is no longer filled in as an ordinary person** or as powered armour: a concept is chosen only when the person is what it says, and never two that contradict each other.
- **A canon event under way reaches the review in full.** The reviewer got the first 220 characters of each event's summary, and for 前方之风入侵 that cut ended before the guards collapse. A reply showing 警备员 and 风纪委员 fall across the city was refused three times, and the turn failed. The review now gets what happens: cause, course and result.
- **A plan step after a HARD event no longer fails the turn.** The planner kept marking steps that come after a HARD event as serving it. Three proposals in a row were refused for that, and the turn failed. Such a step can't serve it, since the deadline doesn't move, so it is dropped together with the steps that depend on it.
- **Allies' shared fights no longer crowd out the rules.** For a fight with 史提尔 the ruling was given nine fights 上条 and 史提尔 had been in together, mostly on the same side. They pushed out the rune rules and the rule for an esper using magic. At most three such fights for the same people now come first; the rest come after the other links.

## 1.46.0 — 2026-11-21

- **Someone you describe without a name can be who you mean.** Live tests found three canon characters entered as anonymous strangers. Each was described by look and ability, not by name: a red-haired girl with a military flashlight (结标淡希), a woman firing a beam (麦野沈利), and a man with white wings bending sunlight (垣根帝督). The ruling then treated them as an ordinary person, a generic esper and a generic angel, and nothing the setting says about them reached it. Now, when your message brings an unnamed person into a fight:
  - the code picks the people of the world whose setting text and lorebook entries share the most with your words;
  - a short call (「who the fighters are」) says whether one of them is meant: their look, ability or equipment, plus the time and place.

  A stranger you made up stays a stranger, and a common look alone never makes someone known. The 战斗 banner shows who was found and how your message called them; hover the name for the reason.
- **Something at work in a fight is part of it.** A piercing noise that gave your character a splitting headache was the setting's 能力下降 (Capacity Down), but the ruling never saw it: the ruling only drew on what the fighters and the place are linked to. The reading of your message now also lists what is at work in the fight besides the fighters: a device running, an object someone uses, an effect on the place. The same call says which of the setting's things it is. That thing stays in the fight until the fight ends, the ruling's walk starts from it as well, and the 战斗 banner lists it (「在起作用的」).
- **A wound no longer hands you the attacker's ability.** A dart that 白井黑子 teleported into your leg linked 金属箭矢传送 to your character, as if you could use it. A state may name a thing of the setting only when it gives the fighter something to use (a weapon picked up, a form taken). A state that names another fighter's ability is not linked.
- **A headache from a noise lasts while the noise does.** The ruling had given it five minutes. A state caused by something that is still going on now lasts until that cause stops.
- **Reading the Persona no longer fails on a misplaced field.** The model sometimes wrote 「public_identity」 next to 「player」 instead of inside it. This was refused three times in a row, and the turn failed. A field written one level too high, when exactly one place can hold it, is now moved there. A refused field is also named when the model is asked again, so it can fix it.

## 1.45.1 — 2026-11-21

- **The setting graph starts somewhere that makes sense.** In a new game, your character is linked to nothing in the setting yet. The graph then fell back to the first concept by name (阿涅泽部队 in the Toaru pack). Its default centre is now the setting's core: the node most linked with other nodes (a concept first). In the Toaru pack that is 能力者, linked with 29 other nodes. The four most linked nodes are also among the 「从这里看」 chips. As before, once you or anyone fighting is linked to something, the graph starts from them.

## 1.45.0 — 2026-11-20

- **The combat setting is a graph.** A list could not show how the nodes hang together. The 战斗设定 section now draws the setting around one centre, a node or a person:
  - **Layout.** The centre sits in the middle; what it links to sits on a ring around it; what those link to sits on an outer ring, inside the sector of what led there, with its names written along the radius. Colour and shape show the kind (people are squares). A link to a precedent someone was in counts as a link. A link from an event still to come is dashed (with 剧透 on).
  - **Interaction.** Click a point to make it the centre: the points glide to their new places. Hover a point to light up its links and see what each one is. Under the graph, the centre is shown in full: its text, an ability's parts, who knows it, and every link both ways.
  - **Moving the centre.** These also change the centre: the 「从这里看」 chips (the people listed above), the folds of concepts, rules and dangers, any blue node name on the page, and the search box (nodes by name or text, people by name).
  - **Light.** It is drawn on one canvas with no library: at most 60 points, people only around the centre (the rest counted). The layout is computed once. Points glide for under a second, then nothing is drawn until the pointer moves.

## 1.44.1 — 2026-11-20

- **Someone quoted in pieces is no longer dropped.** You punched the leader of two thugs, but only the other one was put in the fight (and got the bloody nose). The model had cited the leader with two pieces of your message joined by 「……」, and Canon Engine only accepted a quote that is one continuous piece of the text. The same message sent eight times gave such a quote once. A quote is now accepted when every piece is in the text, in order, and each piece is at least two characters. This holds for every quote Canon Engine checks: new people, facts, states, rulings and the review.

## 1.44.0 — 2026-11-20

- **The combat setting is on the 战斗 page.** The setting's nodes (concepts, rules, abilities, precedents, dangers) could not be seen anywhere: a person's card named what they are linked to, and that was all. The page now ends with a section 「战斗设定」:
  - what the world runs on by default (this used to be a fold under 现在);
  - by default the concepts, rules and dangers, and the nodes the people listed above are linked to;
  - the page's search box also finds any node by its name or its text (at most 40 at a time).
  Each node shows its kind and its gist. 详情 opens the whole text: an ability's parts, who knows it when not everyone does, a precedent's fighters and event, and its links both ways. An AI-written node is marked 「AI 补写」. A node's name in a link, on a person's card or in a ruling, opens that node. With 剧透 off, a precedent of an event still to come is not listed, and neither is a node only people still to come are linked to.
- **Why a ruling went as it did.** Each ruling now has a fold 「判定理由 · 触发的 n 个节点」. It holds two things:
  - **the analysis' own reasoning.** The combat task now writes it first, so it decides before it rules;
  - **the nodes the fight was given,** in the order they were taken, each with its distance, what reached it, and whether it was given whole or only as its gist. The ones an exchange or an outcome cited are marked 「被引用」. Nodes left out for the size limit are listed too.
  Rulings made before 1.44.0 have neither.

## 1.43.0 — 2026-11-20

- **NSFW 模式 is turned on by hand; the automatic reading is gone.** You found reading the scene from the text unreliable. The inspector now has an 「NSFW 模式」 button at the top, on every page. It stays on for this game until you click it again; while on, the button is red and the 接触 page says so. Nothing reads NSFW from your messages or the replies any more: the prompts, the review fields and the 「NSFW 场景中，世界不主动接触你」 setting are removed. While the mode is on, the world holds back exactly as in 1.42.0, and what was due comes on the first reply after you turn it off.

## 1.42.0 — 2026-11-20

- **NSFW scenes are not interrupted by the world.** While your character is in a sexual scene, the world does not reach out to you in that reply. Nothing is sent your way:
  - no world reaction and no contact your position binds you to (the world-reaction step is not run);
  - no grudge or everyday danger;
  - no canon event coming by chance to the people with you;
  - no pack hook or 关注.
  The GM is told that nobody from outside interrupts. What was due comes on the first reply after the scene.
  - **How it is read.** Your message says whether it opens or carries on such a scene, or ends or leaves it. The review of each reply says whether the reply ends inside one. Your message decides when it says; otherwise the last reply does. (Removed in 1.43.0.)
  - **Your control.** The switch 「NSFW 场景中，世界不主动接触你」 (on by default) is in the settings and on the inspector's 接触 page. That page says so while a scene is holding the world back. (Removed in 1.43.0.)
  - **Code.** A module of its own (`src/core/nsfw`), covered by the boundary check.

## 1.41.1 — 2026-11-20

- **战斗 moved to the inspector.** The 战斗 view was a button among the timeline window's tools, hard to reach. It is now a page of the inspector, under 世界, with a badge while a fight is under way. It has three sections:
  - **现在:** whether a fight is under way and who is in it, with 开始战斗 / 结束战斗;
  - **最近的战斗判定:** the newest ruling open, older ones folded;
  - **状态 · 对抗倾向:** each person as a card with their states (✕ takes one away), a fold to add a state and a fold to edit their 对抗倾向. The page's search box finds anyone in the pack by name, and the people ticked 参战 stay ticked while you search.
  The timeline window no longer has the 战斗 button.

## 1.41.0 — 2026-11-20 (Toaru pack 6.3.1)

- **主动敌对: the world comes for you.** You had never been attacked unprompted. A grudge was proposed every turn but never happened: its actor could not be matched, and it was optional. Now it is decided by code, as its own module (`src/core/hostility`).
  - **Grudges.** When a reply (or your message) shows someone taking up a grudge against your character — vowing revenge, swearing to come back with friends — Canon Engine records who, why, the words, and when they come. "明天晚上" becomes the next evening; with no time given, the next evening at least six hours away. When that time comes, the GM must bring them in that reply, wherever you are, and stop where the attack begins. A reply without them is sent back. When they come at you, the fight begins and is judged like any other. A fight with them settles the grudge, and so does making peace with them. Grudges come whatever the danger switch says. The world-reaction step now sees the people from play, and leaves grudges to this.
  - **Everyday dangers.** A pack can give places (or organizations) dangers: what you meet there, at what hours, how often. While you are there at those hours, Canon Engine decides whether one comes this time, from how common it is and the danger level. The roll is fixed for each three-hour stretch, so a retry or a reload does not draw again, and at most one comes per story day. The GM brings people of that sort, who pick you for what they see.
  - **Where you are.** The review now says where your character is at the end of each reply, from the most specific place out to the district. Dangers come from there only, not from every place a reply mentions.
  - **Your controls.** In the inspector, under 接触, the section 「谁要找你麻烦」 shows:
    - the switch (设定里的日常危险会找上你) and the danger level (低/中/高; also in the settings);
    - who holds a grudge against you, why and when they come, with 了结 to take one away and a form to add one;
    - the dangers where you are, and those that came.
- **Someone known only by a description who is then named keeps their identity.** Live, 「初中男生」 and 「小仓航」 had become two people.
- **Fights.** Someone present whom the ruling has act in the fight has now joined it. Live, the grudge holder's Level 3 friend attacked, and his move was dropped as "not a fighter".
- **Toaru pack 6.3.1: two everyday dangers, written by hand from the wiki's district and Skill-Out pages.**
  - 第十学区's slums (Skill-Out; common).
  - Back alleys after dark, 19:00–04:00 (street thugs; occasional), linked from 第七学区 and its alleys.
  - How often and at what hours are my judgement, and the text says so.
  - Lint 0/0, checks 0.
- Tested live with DeepSeek and your Persona, in test chat `…2026-11-20@02h38m40s997ms`:
  - a thug you kicked vowed to come back 「明天晚上」 with friends;
  - the next evening he came with a Level 3, and the GM stopped as the attack began;
  - the fight began, and the grudge was settled;
  - walking the alleys at night, drunk thugs blocked you (the danger level was raised to 高 in the test page's memory only, never in your settings).

## 1.40.0 — 2026-11-20 (Toaru pack 6.2.2)

- **战斗分析.** A confrontation (a fight, an attack, a chase, sneaking past a guard) is judged by Canon Engine before the GM writes. The GM writes up the ruling and may only embellish it.
  - **What it is judged by.** Every pack now says what fights run on: either `none` with a reason, or a `basis` and a combat graph. The graph has concepts, rules, abilities in parts (principle, effect, conditions, cost, limits, counters), original fights as precedents, and links from people to nodes, with the event a power comes or goes. Every person has a 对抗倾向: when they start, how hard they hit, how they answer, what they would risk their life for, when they stop.
  - **A turn of a fight.** Your message starts, continues or ends a fight. Someone new in it gets an identity. What nothing says about a fighter is filled in from the setting's concepts, as the lowest source and marked as a guess.
  - **The judge's input.** The judge gets what the fighters are linked to and their fights with each other, then what lies further out, then a few other fights of each. The fighters share the budget, so a long history never crowds out someone's abilities. It also gets your Persona and the lorebook entries about the fighters, the states they are in, who knows what of whose abilities, and the people present, who may join of their own accord.
  - **Your words stand, unless a mechanism stops them.** What you write your character does happens. An outcome you write is stopped only by an objective mechanism: a node's own words, or a source's (a reflection, a body such a blow cannot harm). Without one it stands, and the judge is asked again. Every exchange names what it went by: a node, your Persona, a lorebook entry, someone's 对抗倾向, or 判断 when nothing decides it.
  - **States.** The judge records hurts, a knock-out, equipment and counted resources. A passing state lasts minutes; a fracture or a lost object lasts until changed.
  - **The review.** The reviewer holds the reply to the ruling. Embellishment is fine: lines, taunts, how it looks. A changed result is sent back.
  - **Panel.** In the timeline window, the 战斗 view shows the fight now, with start and end buttons. It also shows the last rulings with each exchange's basis, what was stopped and why, and what was filled in. Each person's states, links and 对抗倾向 can be edited there; anyone else is found by name.
  - **Code.** Combat is a module of its own (`src/core/combat`). The engine, gate, reducer, prompts and timeline window call it only through `combat/index.ts`, and the boundary check fails otherwise.
- **A draft with the model's reasoning left in its text is written again.** Live, DeepSeek once wrote `<｜begin▁of▁thinking｜>` and a page of planning before the story, and never closed it.
- **Toaru pack 6.2.2: combat built from the wiki, every proposal read by hand.** The builder is `cpb combat`, with the parts setting, golden, people and precedents.
  - 267 setting nodes. Six were written by hand and are marked as generated: Level 2, Level 5, ordinary person, Anti-Skill, Judgment, firearms.
  - 848 people's own abilities.
  - 354 original fights, kept from 500 proposed.
  - 对抗倾向 for all 558 people.
  - A second read in live testing removed two wrong links (Stiyl holding 移动教会; 剪牛仔裤狂魔 as a 后天女武神). It also gave 符文卡 its time: water spoils the ink in the first volume, and the laminated cards come later.
  - Lint 0 errors, 0 warnings; builder checks 0 problems.
- Tested live with DeepSeek and your Persona in your Tavern. Test chats `…2026-11-20@01h11m03s300ms` (thugs, then 史提尔 and 上条 at the dormitory fire) and `…2026-11-20@01h52m22s543ms` (一方通行). Fixes from that testing:
  - A thug was made again as a new person by the review.
  - Stiyl's abilities were cut from the judge's input by Kamijou's history.
  - A summoned 火焰巨人 was counted as a new fighter.
  - A state of the player character was dropped.
  - The judge did not cite your Persona or a 对抗倾向.

## 1.39.2 — 2026-11-18 (Toaru pack 6.1.0)

- **A relation changes only through an event both people are in.** The user ruled that a relation changing without an event is written in stone, against what the engine is for. A time trigger was considered and rejected, because the player could not stop it. In the game a stage comes with an event the two are in, and that event can go otherwise.
  - The pack lint now refuses a stage whose start event does not list both people.
  - Until now the builder silently left out a fact it could date at none of the pair's shared events. That is where a missing event hides. Now it returns such a fact as an orphan: what happens, when (with a date), and what event is missing. A date before the story is not an orphan.
  - The builder checks list as problems, which must be 0:
    - an orphan of a verified pair not settled in the verified relations' `orphans`. It is settled by `event` (the event, added or completed, lists both, and a stage of the pair starts there), by `covered` (a verified stage of the pair already is this change), or by `accepted` with a reason;
    - a decision that does not hold;
    - an opening stage that names a date after the story starts.
  - The review file takes `added_events`: an event the sources tell and the pack lacks, written by a person, with its source. It is added on every build, and the arc lists it.
- **Toaru pack 6.1.0.** I read all 241 orphans of the run by hand. Most were single episodes that do not change how two people stand, details of a stage already there, things before the story, or things in Othinus's unreal worlds. Each now has a written decision. The real problems were openings that told what happens later, and relations that never changed back:
  - **Opening told the future: 丝库格兹努芙拉–瓦希莉莎 and 莎夏–丝库格兹努芙拉.** The opening told the defection and the order to arrest 莎夏, which happen on 10-18. 丝库格兹努芙拉 was missing from that event (「俄罗斯成教追捕莎夏」). She is added to it, the openings are colleagues, and the hostility starts there.
  - **Opening told the future: 铁装–黄泉川.** The opening told 黄泉川 calling out 铁装's ways, which happens on 12-29. The pack said 当麻 defeated 铁装. The sources say it was 黄泉川, at the cost of an arm. The event is corrected, 黄泉川 is added to it, and the rift starts there.
  - **Opening told the future: 泡浮–美琴.** The opening's own reason was the pool meeting of 7-25. The pack had no such event. It is added (「泳池边结识泡浮与湾内」), and the relation starts there.
  - **Opening told the future: 佳茄–美琴 and 木原幻生–警策看取.** The first told later outings. The second told the 大霸星祭 plot, which stays in the 9-20 stage.
  - **Relation never changed back: 绘恋–上里 and 获冴–上里.** The 12-05 stage told their pursuit of 上条 on 12-09/10, and the relation never went back to 上里. Now the 12-05 stage holds that night only. A new stage at 「上里势力夺回理想放逐」 (12-10), where both are added, has them back with him.
  - **Started too late: 固法–美琴.** They met on 7-17, finding 佳茄's bag. 固法 is that event's unnamed Judgment officer, and is added to it. The relation now holds from the start.
  - Not added, listed for the user: anime-original episodes the pack does not have, such as 春上 held hostage and saved by 佐天. Each is decided as accepted, with its reason.

## 1.39.1 — 2026-11-18

- **A bond never carries forms of address, checked by code.** The review is told so since 1.38.2, yet live it wrote the bond 「色鬼同好，刚约定互称「小光」与「小黑子」」, as it did before 1.38.2. Now a new bond that writes out a form of this change in quotation marks is not taken, and the relation keeps its bond. The forms are recorded as usual, and a note says why the bond was not taken. Two people with no relation yet keep the bond given, because they need one.
- Tested live with DeepSeek in the user's Tavern, test chat 21h01m08s702ms:
  - 「晚上八点在第七学区车站出发吧」 in unquoted action-style dialogue was read as mentioned; the clock went 16:00→16:15.
  - 「一直坐到天都黑了」 and 「七点半，天彻底黑透了」 were read as times reached (→19:30), and 「前辈明天上午有空吗」 as mentioned.
  - 「大概走了二十分钟」 was read as elapsed 20.
  - 「一觉睡到第二天早上七点闹钟响」 was read as a time reached, and the clock went to the next day at 07:10.
  - The player's 「小黑子」 for 黑子 was recorded on the player's side only, though 黑子 repeated it and objected; that was the 1.38.2 error.
  - 黑子 taking up 「小光」 for the player was recorded on 黑子's side, with her own line as the quote.

## 1.39.0 — 2026-11-18

- **Story time: the review reads the times, code checks them.** The user: finding times in the text with patterns was too mechanical, and new cases kept coming. Until now code told a time the story reaches ("等到八点，她终于来了") from one only spoken of ("明天八点见") with word lists and patterns: 约好, 明天, 打算, 见, anything in quotation marks counted as only spoken of, and a few patterns for reading a clock. Every new way of writing it needed another word. Dialogue without quotation marks (the `*动作*` style) slipped through, and 「八点出发」 counted as arrival.
  - The review now lists each expression of time in the player's message and the reply (`time_evidence`). Each item is one of:
    - `now`: the story reaches that time there. The item gives the time it means.
    - `elapsed`: a stated amount of time passes. The item gives the minutes.
    - `mentioned`: the time is only spoken of.

    It judges by meaning, inside dialogue or not, however the dialogue is marked.
  - Code checks each item against the text. The quote must be in the reply or the player's message. A clock must be the one the quote writes (八点二十出头 is not 08:50). An amount must be one the quote writes. An item that fails is left out with a note, and lifts nothing.
  - From the checked items, in the order they come, code works out the latest end the text accounts for. The review's estimate may run 20 minutes past it, or 10 after a time reached, and no further. With no checked item it is 20 minutes, as before.
  - Horae's later time is where the reply starts; the reply's own clock still wins over it. Each reply keeps its bound, and Horae later than the latest reply's bound is not followed.
  - The word lists and patterns are gone from the engine.
- **A form of address says who uses it for whom.** Until now the review gave forms inside each side's view, which can be read both ways. Once it put the player's 「电电」 for 美琴 on 美琴's side, because 美琴 put up with the name. Only the player's own side was checked by code.
  - Each form is now `{by, to, term, use, when, quote}` at the relation. The quote is the words where `by` calls `to` so.
  - Code checks:
    - The quote has the term and is in the text: the reply for anyone else's form, the player's message for the player character's.
    - A term is one side's. The same term the other way round is a misread side and is left out, whether it comes in the same review or is already the other's form in the relation. If one of the two is the player's own word for it, that one is kept.
  - Left as it is: dialogue with no speaker marked can't be attributed by code. There `by` is the review's reading.

## 1.38.2 — 2026-11-16

- **The player character's forms of address come from the player, never from the reply.** The user's case: the GM once had the player call 美琴 姐姐大人, which is 黑子's form for her. The settings let the GM write the player character's lines, so such a line passed, and the review could then record 姐姐大人 as how the player addresses 美琴: the GM's slip would have become a fact the GM reads back every turn after. Now a form of address on the player character's side is recorded only when the player's own message has it. Otherwise it is left out, with a note. The Persona and the panel set the player's forms as before.
- **A form is the person's own.** The GM is told that a form listed is that person's, not everyone's who knows the same one, and that with none listed the player character uses the name too. The review sends back a reply that has anyone use a distinctive form that is another person's for someone (御坂美琴 called 姐姐大人 by anyone but 白井黑子), unless the player's message has it. It records a new form only when the reply makes it how they address the other from now on, never a form used once or one that is another's.
- **A form of address taken up is recorded on its own.** These turns were tested live in the user's Tavern.
  - **Falling-out:** the player betrayed 美琴, and the falling-out was recorded (what they are now, 美琴's view, how they are together). No form changed, which was right: the reply had nobody change how they address the player for good.
  - **Nickname taken up:** 黑子 took up the nickname 小光 that the player offered, and the review recorded nothing. The exchange was light, and the review counted it as small talk.
  - **Bond in the forms:** once a form was recorded, the bond said 「刚互定「小黑」「小光」的称呼」, the forms written back into the relation text.
  - **Player's own form:** the player's 小黑 in their own message was left out.

  Fixes:
  - A form taken up or given up is a relation change of its own, even in a light exchange and when nothing else changes; a form someone takes up is not small talk.
  - A change of another part only, such as a nickname, may leave the bond empty and keeps the bond the relation has. Only two people with no relation yet must give one.
  - A bond never carries forms of address.
  - The player calling someone by a new name in their own message is the player's form for them.

  Live after the fixes: 黑子→爱丽丝「小光」 and the player's own 「电电」 for 美琴 were recorded, with the bond left as it was.

## 1.38.1 — 2026-11-16

- **A relation change changes the forms of address with it.** The review of a reply and `relate` were told to give anew every part a change makes untrue, but their example named only each side's regard and how they are together. A falling-out could then keep the old pet name. Both now name the forms of address: one that no longer fits is dropped (a pet name after a falling-out, with a cold surname or an insult in its place), and a new one is given (the name they use once they grow close). A pair that still follows the original story takes each stage's forms with the stage, as before.

## 1.38.0 — 2026-11-16

- **Forms of address are their own part of a relation.** The user found the GM often gets wrong how people address each other. Until now each side had one `calls` string, and in the Toaru pack 590 of 1,778 were simply the other's full name. One word could not say that 上条 mostly calls 美琴 御坂 and teases her as 哔哩哔哩, or that 美琴 says 你这家伙 to his face and 那个笨蛋 when she speaks of him.
  - Each side now has `address`: a list of forms, each with `term`, `use` and, where needed, `when`.
  - `use` is one of: always (the only form they use for the other, so it stands alone), usually, or sometimes (with `when`, the situation).
  - Only forms a reader could not guess from the other's full name are given. These are a nickname, a title, an honorific form, an insult, an endearment, a kinship word, or the surname or given name alone. Never the plain full name, and never a bare pronoun. With no forms, people use the name as the story would.
- **The GM gets them as a list of their own**, FORMS OF ADDRESS, after the relationships of the people here: one line per side that has forms, e.g. `白井黑子 → 御坂美琴: 「姐姐大人」 (always)`. The relationship lines no longer carry them.
- **The review holds replies to them** (`wrong_address`, blocking): another form where a side's form is always, or a form used sometimes outside its situation. A person toward someone with no forms listed is free to use the name.
- **Changes merge form by form.** The review of a reply, a worked-out event (`relate`) and the Persona read give forms as a list. A form given is added or replaces the same term, a form can be dropped (`use: dropped`), and a form that becomes always is then the only one; beside other forms, always is read as usually. The terms are cleaned by code: brackets taken off, and several forms written as one split into one form each.
- **`relate` gets the original story's change of forms** at that stage, worked out by code from the two stages, to take as far as it fits what actually happened.
- **The player's relations can be edited whole in the 叙事融入 panel** (user: only the relation itself could be changed). Each relation with a person has a form with:
  - what they are to each other;
  - for each side, how they see and treat the other and their forms of address (term, how often, when; rows added and removed);
  - how they are together;
  - ended.

  The card shows all of it. What the panel saves replaces the relation there, as the Persona's does. A tie to a group or organization from the Persona is changed in the Persona.
- 角色关系 table: each side shows its forms of address with how often and when.
- Pack format: a relation view has `address` instead of `calls`. The lint errors on a term given twice or an always beside other forms. It warns about a term that is the other's full name or carries brackets or several forms, and about a sometimes form without `when`.
- **Toaru pack 6.0.0.** Every verified relation has its forms of address. The builder proposed them, and each of the 486 pairs was then read by hand: 469 stage sides were set by hand, and 206 sides have forms. Plain surnames and short names were taken out, along with one-off jibes, pronouns and forms the work does not use, and known forms were added (黑子→上条 类人猿, 茵蒂克丝→美琴 短发, 土御门→上条 阿上, 小萌→students …酱, 一方通行→最后之作 臭小鬼, the sisters' 姐姐大人). Lint 0/0, checks 0.

## pack-builder: forms of address — 2026-11-16

- New step `cpb address`: proposes the forms of address of the verified relations, stage by stage and side by side. Its sources are the verified stages, the dated facts of `relations` (given to each stage by code, by its start), and the lines of both wiki pages about how one calls the other.
- Code checks each term: the form alone, no kana, not the other's full name, `when` for sometimes, always alone. The proposals are written to `work/<project>/out/address-review.txt` to read, and `address --apply` puts them into the verified relations. Toaru: 486 pairs, about $0.25.
- `relations` no longer writes `calls` (the write step's version is bumped; its cached facts stay).
- Corrections (spelling) and the text checks reach the forms of address.

## 1.37.2 — 2026-11-16

- **A claim naming people by name is checked against them.** Live: the review read 「帆风润子正踮着脚东张西望，旁边跟着口囃子早鸟」 as presupposing 食蜂派阀's members `["帆风润子","口囃子早鸟","食蜂操祈"]`, compared that with the state's `["hokaze-junko","kobayashi-satori","shokuhou-misaki"]`, and refused the reply as a contradiction; with the two other refusals that turn failed. Names in a claimed person or member list are now read as those people. A claimed list agrees when everyone it names is a member, because narration that names some members does not say there are no others. A name that is no known person is not checked.

## 1.37.1 — 2026-11-16

- **Someone the player keeps with them is not at a canon event in the meantime.** Live: the player kept 美琴 with them all afternoon, away from 食蜂. The reply recorded no beat of the afternoon, so nothing ruled out 「美琴与食蜂同车前往会场」 (14:00): offscreen adjudication settled it as in the original story, and 美琴–食蜂 took the stage it starts. Now the people with the player at both the start and the end of a reply count as with them throughout. A non-HARD canon event inside the reply's time that needs one of them goes to the model with that fact, and its omission stands without a recorded beat. A HARD event still finds its own way.

## 1.37.0 — 2026-11-16

- **A relation is now a state of the game.** Until now the original story's stages were switches: once a stage's event occurred, the pair switched to that stage, even if play had changed the pair before. Making 美琴 and 黑子 fall out on one day was undone when the original story's next stage for them came. The same mistake once let a pack event overwrite the organization member lists.
  - A pair starts as the original story has it at the game's start; the Persona gives the player's start.
  - While nothing in the game has changed a pair, each of its later stages holds once the stage's event occurs as in the original story, exactly as written.
  - Once a pair no longer follows the original story, its later stages no longer apply by themselves. This is when the game changed the pair, or an earlier stage's event went otherwise. When such a stage's event settles, the analysis model gets the stage's change (`why`), the relation the game has and what actually happened, and works out the change, if any. This is the new `relate` task: one call when needed, none otherwise. An event that goes otherwise is worked out the same way for any pair; an event that does not happen changes nothing.
  - It runs wherever events settle: the reply's review, offscreen adjudication, a time leap, and 强制完成 / 结束事件 / 关联本局事件 / 重新分析. A result given by hand carries its relation changes, and undoing it takes them back.
- **Every change is merged into the relation, part by part.** What a change gives (the bond, one side's form of address or regard, how they are together) replaces that part; the rest stays. The review is told this, and to give anew every part a change makes untrue. A side whose form of address alone changes may give only that.
- **The GM gets one whole line a pair**: the relation as the game has it now. The original story's line under a changed pair (1.36.6) is gone, and so is its token cost.
- 角色关系 table: a stage whose event went otherwise or did not happen is no longer listed as to come; a change worked out from an event shows as 因剧情事件改变.
- Pack format: a relation stage has no `until_event` (no pack used it). The lint warns about a later stage without `why`. The Toaru pack's 441 later stages all have one; each was read and states a change.

## 1.36.7 — 2026-11-15

- **角色关系 has its own button** in the timeline window's toolbar, next to 组织成员 and 角色常态. It shows a table, one row per relation, with columns for the two people, the state and since when, the relation, each side toward the other, and how they are together.
  - Rows are the relations in force in this game, including those play or the Persona changed; the player's come first.
  - With 剧透 on, it also shows the pack's stages still to come and the pairs who have not met yet.
  - The search box filters by name.
- Relations are no longer listed in the 角色常态 panel.

## pack-builder: the verified relations are the source — 2026-11-15

- The builder is no longer trusted for relations. What a person has read and fixed is kept in `projects/<project>.relations.json`, and every build puts exactly that into the pack: no correction or wording rule runs over it. The Toaru file has 486 pairs. Each carries a note on what was checked or changed, and the pairs found to be no relation are listed as `rejected`.
- `cpb relations` now only proposes. It writes `relations-compare.json` against the verified file: new pairs to read, pairs it no longer has, other stage starts, other wording, and how the pairs fixed by hand came out. A pair enters the verified file only after it has been read: `cpb golden --adopt a|b --note "…"`.
- The review file's `relations` section and its operations are gone; fixes are made in the verified file.
- The builder learned the kinds of errors the read-through found:
  - no fact or stage in a world that is not real;
  - no story-time facts filed under "before";
  - being at the same event is not meeting;
  - `known_how` must name no date after the start;
  - a side that changes completely is written anew.
- A full rerun with these rules ($0.55) reproduced 11 of the 36 hand decisions. The rest came back wrong again, among them six pairs again known before the story, stranger stages, Dolly's revival told early, and in two pairs an invented first meeting. The builder stays a proposal, and the pack stays the verified file.

## Toaru pack 5.1.1 — 2026-11-15

- 茵蒂克丝–欧提努斯: the stage in which they live together starts on 11-20, when 欧提努斯 stays with 上条 as a 15 cm remnant, not on 12-01.

## 1.36.6 — 2026-11-15

- **A change of play no longer thins a pair.** In a live game the review recorded 黑子–美琴 as one line a side (「仰慕与嫌烦并存」, 黑子 jealous of the new sister). The latest change wins, so that line replaced the pack stage, which gives all their sides: the clingy junior who also nags and covers for her, the senior who zaps her and still looks out for her. RELATIONSHIPS now shows the stage play replaced in full under the change, as still so where play has not changed it.

## 1.36.5 — 2026-11-15

- **Forms of address are only the names.** The review wrote how 美琴 and 10032号 address each other with their own brackets (「姐姐」), and RELATIONSHIPS showed them doubled (「「姐姐」」). Code now strips the brackets and quotes around each form of address, in the review and in the Persona read.

## 1.36.4 — 2026-11-15

- **A relation the reply shows as already different is recorded.** In a live game, play had brought 美琴 and 10032号 together an hour before their canon bonding. 10032号 said her sister buys her ice cream and is good to her, while RELATIONSHIPS still gave the 8-21 stage (distant, repelled), and the review recorded nothing. The review is now told that a pair the reply shows standing differently from their RELATIONSHIPS line counts as a change, even when it is shown as already so.

## 1.36.3 — 2026-11-15

- **Someone who left and is named again is paired again.** In a live game 美琴 walked off at the end of a reply, so the reply reported only the player and 黑子 as present. The next message followed 美琴 and named her, but RELATIONSHIPS left out her pairs: the retrieval still listed her in the old scene, and that list had been replaced by `present`. People named in the player's message now count on their own, whatever the scene list says.

## 1.36.2 and Toaru pack 5.1.0 — 2026-11-15

- **RELATIONSHIPS pairs the people who are actually there.**
  - In a live game the scene list of one reply named 24 people: everyone it mentioned, including people elsewhere in the city. The section then paired people who were not together.
  - The review now also reports `present`: the people physically with the player character where the reply ends (in the same place, or on the phone or a video call). People only talked about, remembered or watched on a screen are left out.
  - The next turn pairs the player with those people. The scene list is used only when the last reply reported no one.
- **A relationship has several sides.** The section's head tells the GM to play all the sides a pair has (warmth and friction, respect and rivalry), not one label.
- **Toaru pack 5.1.0: 486 pairs, 927 stages, all rewritten.**
  - Relations were thin: 美琴 and 黑子 read as plain comrades-in-arms. Each stage now names a relationship's main sides, and a later stage adds what changed to what still holds instead of replacing it.
  - The builder writes each relation in two calls:
    - The first call lists the facts between the two, each dated at the event where it starts, and chooses where the stages begin.
    - Code then gives each stage only the facts dated at or before its start, so a stage cannot tell what happens later. Before this, a stage from 12-05 mentioned London (12-13) and Christmas.
    - The second call writes the stages from those facts.
  - New checks of what the model returns:
    - a first stage must start at an event where the two actually deal with each other;
    - a fact filed under "before the story" must not name a date after the start;
    - `calls` holds only the forms of address;
    - no side may be written as "the facts do not say";
    - later stages give both sides, `together` is not empty, no English words, and a bond is a state, not a change.
  - A stricter check now also re-checks cached replies, so only the replies it rejects are asked again.
  - A person read all the relations again; 35 are fixed in the review file, including:
    - pairs that met later than the story start;
    - stages in Othinus's illusory worlds read as real reconciliations;
    - empty stages of people who never noticed each other;
    - an opening stage that told Dolly's revival;
    - 姬神 written as living with 茵蒂克丝.
  - New review operations:
    - `drop_stages` removes chosen stages;
    - `replace` changes a phrase in every text of a relation.

## 1.36.1 — 2026-11-15

- RELATIONSHIPS pairs everyone in the scene. On the first turn, two people named in the player's message had been left out. It still pairs only people in the scene or named, not every candidate a vague phrase could mean.
- The Persona read accepts a side's `calls` or `sees` as null.

## 1.36.0 and Toaru pack 5.0.0 — 2026-11-15

- **How people stand with each other.** The GM knew each person alone and played every pair the same way, as polite acquaintances (御坂美琴 and 白井黑子, 美琴 and 食蜂操祈). It now gets a RELATIONSHIPS section for the pairs that matter in a scene: someone in the scene with someone else in it, or with someone the text mentions. The pairs both in the scene come first, at most 12. Each pair says:
  - what the two are to each other;
  - for each side, how they address the other (「姐姐大人」, 「哔哩哔哩」) and how they regard and treat the other;
  - how they are together.

  Character plans and the reviewer read the section too.
- **The player character is a person of the world like any other.**
  - A relation is between any two people. The Persona gives the player's starting relations, including each side when the Persona states it.
  - The review of an accepted reply records how play begins, changes or ends a relation, for any pair (the player's or two original characters'), always with its quote. Someone who now matters becomes a person of the chat.
  - The user can change the player's relations in the panel.
  - The latest change of a pair wins. The exception is a pack stage whose event occurs after that change: the story has reached that stage, so it applies.
  - Who knows what about the player stays separate (`player_knowers`).
  - The analysis naming the player character by name gives the player's relation, never a second person with that name.
  - No compatibility with relationships recorded by earlier versions.
- **Packs can carry `relations`.**
  - Each relation is a pair of people with stages that begin at events.
  - Before the first stage holds, the two do not know each other, so a pair can start at the event where they meet.
  - The lint checks: two people of the pack, one entry per pair, only the first stage from the story start, known events, each view one of the two. A stage that starts before the stage above it is a warning.
  - The 常态 panel lists each person's relations in force in this game.
- **Toaru pack 5.0.0: 474 pairs, 795 stages.** The pack uses the new field, so earlier engines refuse it.
  - The builder chose the pairs, not a model: those that one person's wiki page lists for the other (its 人际关系 entries or a sub-heading per person), plus those sharing 8 or more events.
  - For each pair the model read both pages' entries about the other, the lines that mention the other, and their shared events in order.
  - A person read every relation. That reading found three systematic errors, and each is now a rule the builder checks:
    - **Sides confused.** With sides labelled A/B, the model wrote one person's view under the other's name. Sides are now the people's names.
    - **People made to know each other from the start.** 250 pairs were written as acquainted when the story begins, though they first meet in it (上条 and 白井 meet on 8-20, 番外个体 does not exist before October). Whether they knew each other before the story is now a stated, checked decision, given with how they knew each other, and the prompt states the date of their first shared event.
    - **Stages that tell the future.** A stage from 8-21 already called 一方通行 and 上条 close friends. Every sentence of a stage must now hold from its event until the next stage.
  - 26 relations are fixed in the review file:
    - 13 more first meetings;
    - stages that only hold later (一方通行 with the sisters, with 木原数多, with 芳川);
    - 亲船素甘, a teacher, written as a student;
    - research notes left in the text;
    - three that were not relations at all, dropped.
  - New checks:
    - a stage that starts at an event the two do not both take part in;
    - pairs with many shared events and no relation (review list);
    - relations' texts read like the rest of the pack (untranslated words, cut-off sentences, notes such as 「资料未显示」).
  - canon-lint 0 errors, 0 warnings; checks 0 problems. The relations step cost about US$0.21 on DeepSeek.

## Toaru pack 4.6.0 — 2026-11-15

- **Every list the builder leaves for a person was read, item by item** (six review lists of the checks, about 155 items, and the report's lists of unmatched names, merges, alias collisions, death judgements and the 456 doubts the summaries noted). What they showed is fixed, each kind in the builder:
  - **An organization's members joined only where the organization was linked**, and many were named long before that: 蕾薇妮雅 led 黎明晨光 from 2021-01-16 (named from 10-05), 统括理事会 had no member before December, the students of 上条's school entered it on 12-04. An organization now counts from the event that first names it, not just from one that links it (a name inside a longer name does not count: 格雷姆林 in 真·格雷姆林). Where the person was in the story before the organization was named, a person decided (students and teachers from their first scene, the board's members from 2019, 一方通行 on the board only from his inauguration, 黑鸦部队 only after the 2017 crash, 上条势力 from 夏威夷篇).
  - **The starting members are placed after a person's corrections**, so a merge, a recast or a death a person decided counts (布洛德薇德's list named the id she was merged from and was lost; 海原理事长 joined in December because the event where she calls had another 海原 in it). A list kept for 斯芬克斯, the cat, no longer gives it members.
  - **A link between events was dropped as "backwards" by the builder's first placement**, not by the checked times: 80 of the 89 links in the report were valid (三年级毕业 → 白井入学). Links are now checked against the final times, with an event told twice counting as the one kept. The 9 left found real errors: 洛杉矶篇's ending had 亚雷斯塔 kill R&C's leaders at 17:05, after the noon dinner where 史提尔 reports their HQ "handled"; 世界人民的裁决 came before the battle whose footage it broadcasts; a hijack overlapped the meeting it precedes; and so on (7 windows). A person can now remove a link the summary got wrong (review `events.<id>.after_drop`).
  - **Dates**: 天体观测图篇 on 10-05/06 (the arc's own window; it was on 10-16 with no reason), 死灵术师篇's climax on 9-02 night (it was 9-13, after the arc that follows it), 越狱风暴篇 on 10-14–10-17 (it ran to 10-22, past the "before 10-20 6:00" its sources set), 美琴 learning of 上条's lost memory during the call in the fight (it was placed after the fight), the 圣日耳曼篇 epilogue on 12-01 night, 心理掌握篇 at the end of November as its sources say.
  - **奈芙蒂斯 did not die** on 12-03 (she is in the 新世界 on 12-09 and fights 一方通行 on 12-14); 亲船素甘, BLAU and 木原平均 had wrong or empty descriptions; 14 events got the people, organizations and places their text names.
- The report lists every item now (it cut lists at 150) and says which events an unmatched name comes from. canon-lint 0 errors, 0 warnings; checks 0 problems.

## Toaru pack 4.5.0 — 2026-11-14

- **A person read the whole pack, event by event, entity by entity and every 常态 and 思考方式, and about 190 things were wrong.** Each is fixed in the review file, and each *kind* got a check in the builder first (verified on the 4.4 pack, which it flags), so it cannot come back:
  - **States on the wrong kind of entity** (21 on 4.4): members of a cat (斯芬克斯), a person who "leads" herself, a blueprint that holds itself, organizations that "die" or are "injured" — the domain of every predicate is checked.
  - **Revivals of people who never died** (18): 上条 "alive" after every fight, 亚雷斯塔 "revived" twice; a birth is not a revival. **Dead people joining organizations** (统括理事会 got 药味久子 a month after her death): the start lists no longer put the dead in, and a dead leader leaves office and comes back with a revival (爱丽丝 stayed 桥架结社's leader while dead).
  - **Times in the wrong order**: 143 windows moved — 意大利 night of the 亚得里亚海女王 (it ran 9-28 evening JST, after the event's own end), the 欧提努斯 day (all on 11-18, the Denmark days a day earlier), 归乡篇's landing after its own battles, 第三学期's "实验第2天" (1-16, not 1-11), the 科隆尊 day in London, 撞车 after the rescue it caused, and others; each with its reason.
  - **One event told twice** (14 more merged), **one thing as two entities** (83 merged: 恋查 ×5, 垣根的内脏 ×3, 六翼 ×3, 统括理事会 ×2, 硲舎/硲舍, places like 第23学区/第二十三学区), **one entity read as another** (the 垣根帝督 of 一端览祭 is 独角仙05; the 「上条当麻」 at the Windsor banquet is the impostor; the 「玛丽」 who jumps at 当麻 is 芽李).
  - **Wrong starting members** (固法 in 武装无能力集团, a terrorist in 警备员, 格雷姆林 members in 2017, 神之右席 joined only when it was dissolved), **wrong states** (貉山 shot and "dead" while still in hospital later; a fireworks show "destroyed" that went ahead; treatment written as a new injury).
  - **Text**: research notes left in the summaries ("见open_questions", "需与英文资料核对", "中文维基…"), untranslated English ("stakes", "reluctantly", "frustration", "late in August"), the builder's own words ("此 beat", event ids in the prose, "在 handcuffs 章节中"), wrong names (御坂多嘉 for 御坂旅挂, 白井 called 警备员, three spellings of 布洛德薇德), names cut inside a quote mark (31), empty descriptions (29) and 常态 cut off or left empty (30).
- The builder: corrections of events, entities, wordings, start lists and 常态 in the review file (`cpb/corrections.py`); every correction must still find what it corrects; `whereabouts` "再次现界" is now only for summoned beings (anyone else's return is "复活"); sources name pages, not scripts, for a wiki project. 1803 events, 1549 entities; canon-lint 0 errors, 0 warnings; checks 0 problems.

## Toaru pack 4.4.0 — 2026-11-14

- **Events of one story no longer share one vague window.** 231 groups of events (1295 in 92 stories) had the same "some time that evening" window — 上条乘滑翔机升空 and 上条与莎特奥拉对决 both "one of 8" of the same evening — so the timeline drew them as one moment and the GM had nothing that said which came first. The original gives no clock for them, so each now has its own time, one after another inside the old window and between the events with stated times around it (labelled "约 …（编辑推定）"; the reasons are in the review file). The builder marks every event that still shares a window with others of its story; lint refuses the pack until each has its own time.
- Placing them showed what the shared windows had hidden: four states set to end at an event told *earlier* in their story (蜜蚁 "at the villa" until she is taken there; 最后之作 "missing" until she asks 上条 for help — before she goes missing), one end pointing back across the 第三次世界大战 chunks, two windows that disagree with their own source (奥索拉教堂之战 starting at 1:10 while the text says 1:00; a 洛杉矶 morning written as Japanese "27日深夜"), all corrected.
- **What the builder adds says when it ends.** A death that does not hold makes the person "missing" until their next appearance and "back" there; these had no end of their own and relied on a hand entry that went stale when the order changed. They now carry it.
- **A reason no longer hides a time from sight.** A person's note takes a window out of the "时间和文中不符" problems; such windows are now listed for review ("人定时间与文中不同", 18 in this pack, each with its reason), since a note written without reading the source silenced 7 wrong times during this work.

## 1.35.1 — 2026-11-14

- **The timeline stacks events of the same time in the order they come in.** Boxes with the same window were ordered by title, so "其中第 5/8 件" was drawn above 4/8, 3/8 and 6/8 and the order of a day's events was lost on screen; this only showed once the windows stopped carrying made-up minutes. Every other place that orders events by time already kept the story's order for ties (checked). Test ON1.

## 1.35.0 and Toaru pack 4.3.0 — 2026-11-14

- **Events whose time is not known keep their order.** Several beats of one afternoon all showed "12:00–17:59" in the timeline and read as at the same time. The builder now narrows such a window by what the stated times and the order already settle — an event that follows another is not earlier than that one's earliest time, and the other is not later than its latest — without inventing a time (96 windows; the five 大霸星祭 beats between 初遇欧莉安娜 at 13:00 and the noon event they lead to: 13:00–13:59). The timeline shows an unknown time as such ("之间某时") with each event's place among those that share it ("其中第 2/5 件"), and the GM is told the events it comes after (`afterNote`: in the canon events starting, the HARD obligations, the open events and the planner's view). Tests ON1, builder.
- **Two more rules have their check** (pack-builder `checks`): windows hold the order of their links (on the 4.2.0 pack it lists the 72 that were not narrowed), and an exact time needs a source — a clock in the text, or a person's note (on the 4.0.0 pack it lists the 16 clocks the summary had made up). The builder README now lists every rule of a pack with the check that holds it.

## Toaru pack 4.2.0 — 2026-11-14

- **The builder's checks compare every window with its own source text, and every lint warning is a problem.** The 4.0 review took 1421 windows over "as the sources give them" while 40 did not start at the stated time, and 14 lint warnings were left as harmless; neither was checked by code. Now each build compares the window of every event the sources date with what they state (the clock time it starts at, the day, the part of the day; a window a person set with a reason in the review file is theirs), and a canon-lint warning counts as a problem until it is fixed or accepted with a reason (review file `warnings`). On the 4.0 pack the comparison finds those 40; on this one two: 唯一取得修格斯样本 ("12月3日夜~12月4日8点前", was only the morning of the 4th; fixed) and 统括理事会会议 (its "12月12日" is the day of the shutdown, not of the meeting; the reason is recorded).

## Toaru pack 4.1.0 — 2026-11-14

- **An event with a stated time starts at that time and is over when what follows from it begins.** The builder put a stated "17:00" at 17:01 (or "19:00" at 19:10) behind the beat before it, gave every stated time an invented length of 30 minutes or more, and took a clock the summary filled in from "中午" or from the beat before as a stated time; 14 events then overlapped the events they enable or precede (病毒提前启动 20:00–20:30, 头部中枪 at 20:12). Now: the stated time is the start; an end the sources do not give ends just before an event that follows from it begins; a clock no source states is the part of the day. 66 windows changed, each checked against its source (six set by hand: an English "7:0x" that is the evening, a span "20:00之前…23:00", a battle before "0:00 当麻醒来", a meeting at 18:00 after "16:00前往", "16:00（前）", "0:00~0:15"). The pack lints with no error and no warning.

## 1.34.0 — 2026-11-14

- **What play records says when it ends, like the pack.** A state a reply shows (美琴 knocked out, 白井 in hospital, the two of you at the fair), how an offscreen event turned out, and a state the player asserts were kept until some later reply happened to change them — a knock-out could last the rest of the game. The analysis now must give each value it sets its end ("lasting", minutes, or until a canon event is over); the engine ends it itself and the fact is again what it was before. A result of a canon event that is that event's own effect holds as the pack says, whatever the analysis guessed.
- **A missing end never redoes the analysis.** The end is not a required field of the task's shape (a reply without it is not sent back); code finds the facts without a readable end and asks only for those, of the same model in the same conversation (it knows the scene and what it recorded); answers are kept round by round and only the rest is asked again. Only a model that still cannot say after three rounds fails the turn (Retry) — play does not go on with states that would never end. Tests RE1–RE10.
- Live, the user's analysis model (DeepSeek 4.1 flash) on the Toaru pack, 10 scenes twice: every value it set came with its end (no follow-up was needed); knocked out 30 min, hospital 3 days, asleep 2 h, a wrecked shop 30 days, a death and a learned secret lasting, the fair 3 h (it said "lasting" before the rule that a place one went to holds until one would leave).

## 1.33.0 — 2026-11-14

A history pack can no longer leave a state hanging or claim a time it does not know. Instead of fixing each leftover state and each wrong hour as it showed up in play, the pack format now has to say both, and nothing reaches a pack without a person having decided it.

- **Every state says when it ends.** Each `set`/`add`/`remove` effect carries `until`: `"lasting"` (until a later change), `{"minutes": n}` (over by itself), or `{"event": id}` (over when that event is). The engine ends the state itself; the fact is then again what it was before (a person knocked out is again as they were, 上条 is no longer "inside the floating tower" after the film). `canon-lint` refuses a pack where an effect has no end; the predicate fields `transient`/`settled_values` and the builder passes that patched leftovers one kind at a time (heal between chapters, end whereabouts, end moments, `lasting`) are gone.
- **A time says how well it is known.** `when.precision` is `minute`/`range` (a known time), `part_of_day`, `day`, `days`, `month` or `year`; the window covers what the sources give and no more. A time that is not known is "some time in this window": upcoming events are shown as spans, not start times; a companion's chance event is owed only once its window has ended (instead of a window-length rule); a dependency between two such events is not held to their windows.
- **What an event changes beyond itself is in its effects**, with its end — not only in the summary's 后续/影响 text, which the engine never read.
- **A pack is not finished while anything is undecided.** The builder writes `review` on an event whose time, state ends or aftermath no person has decided, and `canon-lint` refuses the pack. The decisions live in `projects/<name>.review.json` (in git) and are applied on every build.
- **Toaru pack 4.0.0 (it was still 3.0.0 after six rebuilds): all 1873 events checked by hand**, story by story (97): 452 windows set (dates the sources give only as "X日", "10月初某日" or "第三次世界大战期间" became spans of days instead of invented days; London and Los Angeles clock times converted to the main clock; Endymion, Orsola, 大霸星祭 and others moved to when they happen), the end of 1881 states decided (773 changed from the model's proposal, 156 wrong states removed — 上条 "已消灭" in the 大霸星祭, 欧提努斯 dead, 舞夏 dead, a "已痊愈" that expired back into the injury), and the aftermath of every event (586 effects). The pack lints with no error, and the builder's own checks find no problem (a check now honours each state's end).
- **A game whose pack is in an older format** says so (instead of "the pack is missing") and is moved on with 更换历史包: the update needs nothing of the old pack, the messages stay and are checked again against the new one. Test PR9.
- Builder: `ends` and `impacts` propose (DeepSeek, about $0.15 for Toaru) and a person decides; a clock time counts only when the sources state it (the summary's filled-in clock, "中午" → 12:00, made exact 30-minute slots), Chinese numeral times are read ("深夜十二点三十分"); who leaves with a death or a dissolution is worked out after the checked aftermath is in; a HARD event whose required results were all wrong locks what it still writes, or is no longer HARD; a pack that differs from the released one (`pack.release`) but keeps its version is a problem of the build's checks.

## 1.32.4 — 2026-11-14

- **A companion's chance event whose time is not known is not owed at a placeholder hour.** An event the sources date only to the day has a window over the whole day starting at 09:00; with someone in it beside the player, a reply going past 09:00 was sent back for not showing it (live: 「美琴入侵书库被初春阻止」, 白井 with the player at 12:00; the repair had 初春 phone in). A window longer than three hours now gives no moment: the event is owed only when the person is still with the player as the window ends, the GM is told it can come at any moment of that time and that the person may part from the player as anyone would. Events with a known time are owed at their start as before. Test CP7.

## 1.32.3 — 2026-11-14

- **The player character no longer meets every tease with 嘴硬.** Whatever the Persona, teasing, being caught and flirting got the same stubborn denial. A probe with the live story model (DeepSeek 4.1 flash; Personas that give only a background; teased about a crush, caught after a prank, flirted with, teased about dating): 27 of 32 replies denied — and 24 of 32 with no Canon rules at all, so mostly the model's own habit, which the rules leaned into (a dodge or a cover story offered for any question, "their front slipping"). The GM is now told that how they take such things comes from who they are and the moment (owning up, laughing along, saying sorry, plainly pleased or flustered, annoyed, playing along, turning it back, serious), denial being one way for a character who would, never the default; owning up, saying sorry or admitting what is true (how they feel, when asked) is dialogue, not a decision; everyday things (a prank, who they like, a slip-up) are not secrets unless the Persona makes them one. Same probe: 11 of 32 denials; Personas written to be stubborn (a proud 大小姐) still deny (5 of 6); no reply decided for the player.

## 1.32.2 — 2026-11-13

- **避免, the opposite of 优先**, on the possible contacts not yet made (spoilers): the world does not bring that matter to the player — no contact about it is offered, required ones neither, and the analysis is told to propose none. It is not a refusal: the player can still go to it, and harm that already has an actual cause still reaches them. An avoided matter stays in the list (to undo it); 优先 and 避免 exclude each other; both end by themselves when the matter is settled or its time has passed. Test NI-43b.

## 1.32.1 — 2026-11-12

- **A clock read off a wall clock is a reading.** "白井抬头看了眼墙上的挂钟：“八点二十七。”" and "“八点二十七。”白井抬头看了眼墙上的挂钟" were not taken as the time now (only a look straight at 表/手机/钟 before the time was), so the reply was held to the +20 minutes of an untimed reply. Live: the scene said 08:27 while the clock stood at 08:15, and the next draft had "她说八点一刻到……还有几分钟" at 08:27. A look at a clock with a few words between (墙上的挂钟), a quote mark before the time, or a look right after a time said aloud now count.

## 1.32.0 — 2026-11-11

An audit of the whole engine (report first, then the fixes the user agreed to). Every finding has a test that failed before.

- **Continue kept only its own part.** Continuing a reply threw away what the first part had settled outside its text: the time it reached and the offscreen events adjudicated for the time it crossed. The continued reply now replaces the first as a whole and carries those over.
- **Publishing and saving.** A reply that was published but whose save failed is never written a second time: Retry and the next rebuild save it from the journal; a lost journal reads it as a message of the conversation. A cancelled or failed re-roll restores the reply it replaced exactly once. A failure after the reply is in the conversation no longer reports the turn as not made.
- **Which earlier replies are looked at again after an edit** is decided by what the earlier messages tell about each entity (`WorldState.told`, `Interpretation.basisScope`), not by the last rebuild that happened to run: the same chat gives the same answer after a cancelled, failed or model-less rebuild.
- **A game that starts on the minute a HARD event is due** has that event settled at the start (`isDue`, one rule for the bootstrap and the gate) instead of a first turn that could not pass.
- **No turn on missing model answers.** While HARD events are ahead, a planner that gives no valid plan fails the turn (Retry plans again) — the turn no longer went on with no plan. An offscreen event that is not HARD and gets no valid adjudication fails the turn instead of being written down as omitted.
- **A time that is spoken of is not a time that is reached.** "明天八点见", "约好三点集合", anything in quoted speech, a plan or another day no longer lifts the limit on how far an untimed reply may move the clock; "等到八点，见到了她" and a clock read as the time now still do (`statedTime`).
- **Changes from outside a turn** (pack update or relink, binding, enable/disable, backup import, identity update, 本局设定 edits, loading a chat) are refused while a reply is being made, cancel the running rebuild and wait for it; a chat changed under an operation or a rebuild gets nothing of it (not the reply a re-roll replaced, not its failure, not the other chat's messages).
- **Facts changed by what joins or leaves them** (`add`/`remove`) are worked out again when a record lands at an earlier story time than changes already there (an event recorded at the start of its window): someone who joined earlier is no longer lost at the later change.
- **An older reply examined again** has the offscreen events of its time settled with the plan it was written under (`Interpretation.planId`), not the plan in force by then.
- **Writer lock** (`src/hosts/browser/lock.ts`, both browser hosts): Web Locks decide where the browser has them (two tabs starting in the same instant can no longer both own a campaign); the heartbeat remains the fallback. Canon Engine Play takes the lock per saved game: a game open in another tab is not opened or deleted here.
- **Canon Engine Play**: a save with no game open throws instead of returning as if written; a database that failed to open once is opened again by the next save; the game is not left or reopened while a reply is being made, and leaving ends the engine's work for it first.
- SillyTavern settings: a task timeout of 180000 or a context budget of 24000 chosen by the user is kept (they were reset on every read). `engineVersion` in campaigns and backups is the release (`ENGINE_VERSION` 1.3.4 is gone). Docs: model tasks get at most 3 attempts.
- Setting-neutral examples in the GM context, the 本局设定 check and the decisions tooltip.
- Looked at and left: one tab per chat (intended); HARD events always happen (intended); `readTranscript` giving a native copy its own identity (checked in a real SillyTavern: the copy stands after the original, which keeps its identity).
- Tests: unit 516 (audit-ops, audit-replay, audit-time, audit-model, audit-host; host-contract runs one contract over FakeHost and WebHost, and the reading part over StHost).

## 1.31.0 — 2026-11-11

- **Canon Engine Play: the engine without SillyTavern.** A second host, `src/hosts/web`, a page of its own on the website (`/play/`): a history pack (the example chronicle, a small demo or the player's own), a start point from the pack's arcs, the player's character and world notes, any OpenAI-compatible API with the player's key (Venice, DeepSeek, OpenRouter, a local server). The whole turn pipeline, the timeline window and the inspector run as in SillyTavern; messages can be edited or deleted (the world is rebuilt), a reply re-rolled (the earlier kept as an alternative) or continued; games are saved in the browser (IndexedDB). The GM's standing instructions are a general game-master text after the user's GM preset (editable); a work's own rules go in the game's world notes.
- The second host fitted the host interface as it is: `WebHost` is about a hundred lines. What it changed in the core: the pack preview gives each arc with its first event (`previewPack().summary.arcs`), so a host can offer start points; the timeline window's data for the game in play is the core's (`timelineData`), no longer assembled by each host.
- Analysis requests to Venice and DeepSeek go without thinking by default (`disable_thinking` / `thinking: disabled`), as the SillyTavern setup does: live with DeepSeek 4.1 flash on Venice a turn took 300 s with thinking (one review 146 s), 45–60 s without, at about $0.06.
- Tests: e2e `play.mjs` (13 checks against the mock server: binding, a turn, the GM prompt, re-roll, an edit rebuilding the world, a reload, the timeline window and inspector, no page errors); live two turns on the Toaru pack with DeepSeek 4.1 flash.

## 1.30.0 — 2026-11-11

- **The engine and its host are apart.** The engine is `src/core` (domain, runtime, the timeline window, inspector and texts) and knows no host; SillyTavern is one host, `src/hosts/sillytavern`, which implements `HostPort` and `ModelPort` and uses the core only through `src/core/index.ts`. `npm run build` also bundles the core alone (`dist/canon-core.mjs`, loads in plain Node). `scripts/check-boundary.mjs` (in `npm run build` and `npm test`) fails when the core imports a host or uses a host global, or a host reaches past the core's entry point.
- What was shaped after SillyTavern in the host interface is generic or the host's own: Horae is the host's **scene tracker** (`sceneTracker`, with its name — the GM still reads "Horae" in SillyTavern); World Info is the host's **lore entries** (`lore`: entries with title, keys and a named secondary-key logic; applying 本局设定 in World Info's scan is the host's, `lorescan.ts`); Persona Library's sections are read by the host with its own setting; connection profiles, task temperature, notifications and "ignore the first message" are the host's settings. Settings `followHoraeTime` / `horaeWaitMs` are now `followTrackerTime` / `trackerWaitMs` (moved over on load).
- **Nothing the models are sent changed**: a prompt log of the unit tests (`PROMPT_LOG`, `scripts/prompt-log-compare.mjs`) compared all 4269 requests before and after — identical. Unit 471, e2e 127/127, 12/12, frames 11/11, libview 8, worldset 7, leap 10, packref 8/8, ties 6, jobs 3. Tests: HS1–HS3 (World Info logic, settings moved over).

## 1.29.3 — 2026-11-11

- **Website** (`site/`, GitHub Pages via `.github/workflows/pages.yml`): what the engine does, in English and Chinese (by the browser's language), with a live demo that is the engine's own code: the example pack loaded and validated as the engine does, its canon replayed to a day the visitor picks (the bootstrap a new game runs), and the timeline window with its 组织成员 and 角色常态 views; the page's numbers and character profiles come from the pack as loaded. Nothing on the site reads the pack format itself, so it follows the engine and the pack.
- `examples/toaru-index.canon.json`: the *A Certain Magical Index* chronicle (3.0.0), public with its sources and license (CC BY-NC-SA 3.0; `examples/README.md`).
- The timeline window's 组织成员 and 常态 views are worked out in `runtime/views.ts` from a world index and a time, for the game in play or any other world. A pack preview that is given a world offers them; a preview never offers game actions (force, link, digest...).

## 1.29.2 — 2026-11-11

- **README in English, with a feature overview**: the turn pipeline step by step, the chronicle and the timeline window, the player in the world (Inspector), reliability and tools; every UI label in its English form.
- **English interface completed**: the timeline window's event details, lanes, statuses, legend, axis and "now" label were Chinese in the English interface; English texts no longer name Chinese buttons; the engine's notices and errors (a pack missing from the library, a changed Persona, a cut-off reply, the deviation banner, conclude / re-analyse errors, the default frame name) follow the interface language.
- A Persona line marked `(world change)` is a change of this game's world, as `(本局设定)` is. Test: worldset markedLines.

## 1.29.1 — 2026-11-10

- canon-lint: a name in capitals is a proper name, not the generic word (the organization SCHOOL was flagged as "school"). Test: P01b.
- canon-pack-builder **quality checks on every build**: the report opens with them (`cpb/checks.py`, code only) — each kind of problem found in packs so far, over the whole pack: problems that should be none, and review lists of what the steps decided. Project `checks.leading` (characters that must be there) and `checks.dates` (days to list the organizations at). The report now checks the pack as written, with 常态, 思考方式 and the sorted statuses in it.
- canon-pack-builder: what lint asked an author to review is done by the builder — a description loses a clause that says what is so now or that someone died; names are compared as the engine does (克兰斯·R.札尔斯基 / 克兰斯·R·札尔斯基 are one); one name with two kinds, or one's name the other's alias, is one entity unless the wiki gives each a page; an alias that is another entity's name is dropped; a vague word (学校) is no entity; a whereabouts of the moment ends at the next appearance; an organization gone that has members again is not gone (黄金黎明); a decision or an errand under way, and a person in the middle of a fight or unconscious, are moments whatever the model said; one title in two parts of an arc is one happening when one of them has no date. 魔禁 3.0.0: lint 0 errors 0 warnings. Tests: builder test_checks, test_changes, test_lasting.

## 1.29.0 — 2026-11-10

- **The player character has what anyone has.** Fixes for "an ordinary character has it, I do not" were made one spot at a time, because the player's data lived in a structure of its own that each feature had to remember. The player's 常态 now sits on the player's entity like a pack person's: the index answers for the player as for anyone (`natureNow`), the GM gets it in HOW THEY ARE with everyone else (marked as the player character: signs that show by themselves may be written, a deliberate use only as the player-character rules allow), and the timeline's 角色常态 lists it the same way. A new Persona read replaces the player's entity (before, the first read stayed).
- **The player's power that perceives.** Reading the Persona now also reads what the player's power lets them learn (`perceives`, the same kinds as a pack person's). When it does, the GM is told that what it reaches is not hidden from the player character — other people's secrets included, past KNOWLEDGE BOUNDARIES — shown as what they perceive, never as a decision or conclusion of theirs. Shown on the narrative-integration page (能得知).
- **Which organizations the Persona puts the player in is checked one by one** (live: 「Level 5的第八位」 in the Persona's 本局设定 was read as a change of the world only, so the player was not one of the Level 5s, while 统括理事会 — she is managed by an aide of one of its members — was made hers). The code collects the candidates: the world's organizations the Persona names (name or alias), the ones this game's 本局设定 renamed, and the ones the read gave; a focused call (`affiliations`) says for each member / joining / former / none, a rank or seat counting as membership and 本局设定 lines as much as any. A failed call keeps the read. DeepSeek 4.1 flash, the live case 3 of 3 right: +$0.002 and 6–13 s per Persona read.
- Not given to the player: 思考方式 and 角色盘算 — working out a character's next move is the player's. Tests: NI-50b, NI-50d, NI-50e.
- **canon-pack-builder builds a pack from its sources alone.** Refining an earlier pack of one's own (`base_pack`, `merge.py`) is gone: the base's whole member lists and hand data were behind wrong members for several versions, and it reached the entity, chapter and glossary steps too. What it supplied is now built: wiki projects with dated arcs place each beat at the date the sources give and interleave arcs that run at the same time (超电磁炮 and 禁书目录 in one July); a project arc can be the history before the story (魔禁: 时间线/前日谭).
- canon-pack-builder `start` (开局状态): each organization's members and leader when it enters the story, from its own page and the pack's changes to it; a member joins the record when they first appear (an organization formed later has no members before it), and only people the page or the changes name. An organization whose status says it is gone has no members or leader.
- canon-pack-builder `deaths`: a death followed by the person's presence is checked — died (a body, a memory, a ghost later), came back (alive at the next appearance, back in the organizations the death took them out of) or survived (missing, thought dead, until they turn up; live: 上条当麻 "died" in the Arctic Ocean and was dead in 230 events).
- canon-pack-builder: a multi-part wiki arc also summarizes its Chinese texts as a part of their own (live: 第三次世界大战篇 had only its last day); duplicate groups that share a beat are joined instead of refused, and one title on one day from two parts is one happening; candidates of one kind and one name are one entity, a few people named together are not an entity, one id for two candidates splits only when each has a page of its own (警备员 and 风纪委员), each then taking its page's English name; a condition that is no physical state is a status; a passing status bound by a HARD outcome leaves it (SOFT when nothing else is bound); a project's `groups` add groups the pages describe and the summaries never write as an organization (the Level 5s). Tests: builder test_start, test_deaths, test_changes, test_lasting.
- canon-pack-builder, people as the wiki tells them apart: a name that is only the start of another person's name, with no page of its own, is that person, and a name among its aliases with a page of its own becomes its own person (live: 对马 of 天草式 and 泷壶理后 were one entity "泷壶"); `deaths` can say another individual goes by the name afterwards and gives them the later appearances (垣根帝督 and 垣根帝督 (独角仙05), which the wiki pages apart); `lasting` sorts people's statuses too (一方通行 「力竭昏倒」 for a month); a whereabouts of the moment ends when the person is there again; ids clashing between candidates take each one's page English name (英文名).

## 1.28.1 — 2026-11-10

- **组织成员表 shows since when a status holds** (date and how long ago): a status stays until an event writes another, so an old one now reads as old.
- canon-pack-builder, organization members: a base pack's whole member list no longer takes out who a beat had added and the list does not name (an empty list still empties the organization). The 魔禁 pack had people dropped by older builds this way: 黑子、初春、固法 out of 风纪委员 in an August 2019 beat, 麦野、芙兰达、泷壶 out of ITEM, 土御门 and others out of GROUP, 茵蒂克丝 and the others out of 英国清教 when 天草式 joined.
- canon-pack-builder: an organization "joining" another on terms that name it (「与学园都市达成合作协议」) made an agreement with it: written as `ally`, not membership (英国清教 was listed as a member of 学园都市).
- canon-pack-builder `lasting`: the model tells which statuses of organizations, places and things last and which pass (a blackout, an attack under way, a heatwave); the passing ones leave the pack's states (they stay in the events' accounts). Decisions are kept in `work/<project>/lasting.json` and applied on every `build`. 魔禁: 18 of 97 (学园都市's 「八成区域停电」 from the first night was its status since). Tests: OR4b, builder test_changes, test_lasting.

## 1.28.0 — 2026-11-10

- **思考方式 (how a person thinks).** Clever characters only sounded clever: the GM writes everyone in one pass with the same effort and changes only the tone, so a schemer said what anyone would say. A pack person can now carry `mind`: how much effort they put into thinking before they act (`deliberation`: rarely / situational / habitual), how well they reason when they do (`sharpness`: plain / sharp / exceptional — separate: a brawler can be sharp and rarely bother), how they go about a problem, what they think hard about, what pushes them to think, what they notice and misjudge, how their thinking shows in what they say. The GM gets it for the people in the scene (HOW THEY THINK), with or without a power.
- **角色盘算 (character plans; on by default, in 模型与回复).** Before each reply, the people in the scene who think before they act (situational or habitual, at most 3, those the player's message involves first) get a call of their own (the `mind` task): from their mind and what they actually know (the GM's context; their own power as their 常态 allows), what they read from the moment, what they want, their move, what they do if others react — and for each read whether it comes out this reply: said (for a purpose; the conclusion, not the reasoning), shown (an action, a look, a question only someone who worked it out would ask) or kept. The GM writes them by it (CHARACTER PLANS); the reviewer does not see it. Someone who rarely thinks first is not planned for. A failed call leaves the reply as it was. 「盘算用的模型」 picks another connection for it (default: the analysis connection). Trial on DeepSeek 4.1 flash: +$0.002–0.006 and 8–22 s per turn with such a person present; a schemer kept what she had read instead of saying it, and clever people reasoned from what they knew instead of inventing facts.
- 「角色常态」 in the timeline shows each person's 思考方式 too.
- canon-pack-builder `mind`: 思考方式 for the pack's people with a page of their own in the sources (names of people they share events with are sent back, as for 常态). Tests: MD1–MD5, e2e MD01–MD03, builder test_mind.

## 1.27.1 — 2026-11-10

- **A time read off a clock bounds the reply's end.** A reply whose phone said 「八点二十出头」 was recorded as ending at 08:50: the reply's own clock (1.25.2) only counted readings with 了 or 现在. Now a time right after someone looks at a phone, watch or clock (「看了看手机。」「瞥了一眼表，」), or said as 「…出头」, is a reading too; a plan after the look (「看了看表，八点要开会」) is not.
- **Horae's time is not followed against the latest reply's own clock.** Horae's state for that reply said 08:50 as well (the story model's state block ran ahead of its prose); the timeline's now, the GM's current time and the reviewer's Horae hint no longer take a Horae time more than 10 minutes after the latest reply's clock reading. Tests: CR1, CR4, H06.

## 1.27.0 — 2026-11-09

- **Powers that perceive reach secrets — the player character's too.** A mind reader next to the player character was kept from a secret: the GM steered the player character's thoughts away from it to protect it. Secrecy now says who knows now, not what can happen. A 常态 version can say what the power lets its holder learn (`perceives`: thoughts, memories, emotions, hidden, whereabouts, lies, past, with conditions); while such a person is in the scene, the GM is told that what the power reaches is not hidden, the player character's secrets (from the Persona and from play) included, and not to steer the player character's thoughts toward or away from a secret; whoever perceives one learns it (the reviewer records it under who knows the player) — the world finding out, not the player character revealing it.
- **允许 NPC 用能力读到我的秘密** (on by default) in 「GM 可以替玩家角色……」: off, other people's powers never reach the player character's secrets.
- **Persona shields**: reading the Persona also reads what it says protects the player from others' powers (a mind that cannot be read…); it holds against them. Shown on the narrative-integration page (防护).
- 「角色常态」 shows what each person can perceive. 魔禁 pack 2.3.0: 54 versions perceive something. Tests: NI-50c, e2e NT04–NT05.

## 1.26.2 — 2026-11-09

- **重读 Persona is always on the narrative-integration page.** 更新本局身份 showed only when the active Persona differed from the game's or the identity was read before 1.17.0, so a game started before 1.26.1 had no way to read its 角色常态. Now the button is always there, and an identity read by an older release is flagged (the profile records the release that read it). Test: NI-50b.

## 1.26.1 — 2026-11-09

- **Your own 角色常态.** Reading the Persona now also writes the player character's nature when the Persona gives a power, a condition, a non-human body or a device they depend on (habits / uses / others / limits, patterns, not story). The GM sees it with the player in this world: signs that show by themselves are written like a reaction, deliberate use only as the player-character settings allow (能力技能魔法). Shown on the narrative-integration page and first in the timeline's 「角色常态」. A started game gets it with 更新本局身份. Test: NI-50b.
- **canon-pack-builder is part of the repository** (`tools/pack-builder/`): builds history packs from story sources (FGO game scripts, MediaWiki arc pages), 角色常态 included. A base pack's whole-list membership writes are now turned into who joins and who leaves.

## 1.26.0 — 2026-11-09

- **角色常态 (a person's nature).** A pack person can carry `nature`: how their power, condition or non-human body shows in everyday scenes (habits / uses / others / limits), in versions that start (and end) at pack events. The GM was playing such people as ordinary people who own a skill used only when the plot calls for it (a telepath who never reads a mind unasked, an electro-master who never sparks). Now the version in force in this branch — the last whose event has occurred, so a change the player prevented never comes — goes to the story model for the people in the scene, introduced as background, not story: not a topic, not the same display every reply; what a person learns through their own power is how they know it. The text is written as patterns, never story (no names, no episodes: canon-pack-builder checks both). canon-lint checks the versions' events. Tests: NT1–NT4, e2e NT01–NT03.
- **「角色常态」 in the timeline window**: every person's 常态 with the version in force marked; versions still to come are spoilers (shown with 剧透 on); the search box filters by name.
- Pack: 魔禁 2.2.0 carries 常态 for 305 people (canon-pack-builder `nature`).

## 1.25.6 — 2026-11-09

- **A story event that sets exactly a HARD event's required outcome, inside its time window, is that event occurring.** Live: a reply ended on the opening announcement at the authored time; the reviewer filed it as a plain story event with the outcome (festival in progress) but neither linked it to the HARD event nor confirmed its check, so the draft was rewritten as "sets a required outcome without that event occurring". Now such an occurrence is linked to the HARD event (all its required outcomes, no other value of them, the time within the window or a little before its start as for linked events); a reviewer check saying contradicted still blocks it, and outside the window it is still a violation. Test: EH3.

## 1.25.5 — 2026-11-09

- **重新分析 on story events (本局事件) too**, a small past a reply told included. It was only on canon events with a result recorded from a reply (已发生 / 已改变 / 未发生), so a story beat recorded wrongly — e.g. an undated backstory recorded before 1.25.4 — could only be fixed by re-checking the whole chat. Now a story box has 重新分析 (two clicks): the replies that recorded its beats are examined again with the current rules (time, account and people judged again); later replies are re-checked as after an edit. Tests: PV10, e2e DG03.

## 1.25.4 — 2026-11-09

- **A small past a reply tells without saying when is "some time before", not an event lasting months.** Live: "last time she and the player went shopping, half the street turned to look" was shown in the timeline as 2020-07-19 00:00 (D0) – 2020-09-18 17:14 (D61) — the range it may be in (the year before now, cut off at day 0), drawn as a bar across the whole of it. Now such a backstory is marked undated: the timeline places it just before now and shows 「… 之前某时（时间不详）」, the history page and the GM's history read "some time before …"; it is not counted as something that happened lately, and the year before now is no longer cut off at day 0 (story time before day 0 is valid). A backstory the reply dates keeps its time. Test: PV10.

## 1.25.3 — 2026-11-09

- **The player character answers what is said to them.** Live: the player wrote a greeting; 美琴 answered, 黑子 arrived and accused the player character at length, 美琴 asked 「你倒是说句话啊」 — and the player character only thought; the GM's reasoning held back a plain denial as if it were the player's decision or secret, and read the GM preset's "补全符合意图的自然台词" as "the greeting is all they meant to say". Now, when the GM may write dialogue:
  - the rule says a reply is a whole exchange: the player character answers out loud, as the Persona would, and the talk goes on; the reply does not stop on something they would simply answer ("where were you last night?", "say something!") — only at a decision left to the player;
  - keeping a secret (dodging, joking, denying, a cover story in keeping with the Persona) is dialogue, only revealing it is 透露秘密; answering a question, an excuse or teasing back is dialogue, not 做决定 — for the GM and for the reviewer's categories, so such a line is no longer sent back for a rewrite;
  - a short note right after the player's message says the same (with the reply length): the rule alone sits above the last message. Probe (deepseek-v4.1-flash, the live GM preset, a made-up dorm scene where two characters question the player character about the night before): the player character answered in 0 of 4 replies before, 3 of 4 now, each with a cover story in character.
  - Not in time leaps (the leap has its own rules).

## 1.25.2 — 2026-11-09

- **A reply's own clock bounds when it ends.** Live: a reply finishing a meal begun two replies earlier (food served at 22:40), with "都快十一点了" in it, was given 23:20–23:35 — the reviewer added "a meal 30-60" again — and the clock only moves on. Now `clockReadings()` finds the time a reply states as now ("都快十一点了", "已经三点半了", "现在十点二十", "it's already 11:30"; not appointments like "明天八点开幕式"), and an estimated end more than 10 minutes after the latest one is taken back to it (a stated time or a time leap is left alone). The prompt: a meal already under way counts only what the reply shows; a clock read in the reply is the time at that point. Tests: CR1, CR2.

## 1.25.1 — 2026-11-09

- **检查面板: the section jumps under the filter wrap onto more lines** instead of scrolling sideways (most mice have no horizontal wheel); so does the page list on a narrow screen.

## 1.25.0 — 2026-11-09

- **检查面板 redesigned.** It had grown from read-only lists into one long 叙事融入 column with nested scroll areas, buttons and always-open input boxes, and was rebuilt on every status tick (the scroll jumped to the top, opened folds closed, typing was lost). Now (`src/ui/inspector.ts`):
  - a drawer at the right (resizable by its left edge, remembered; full screen on a phone; Esc closes) with a grouped navigation — Player: 身份 · 关系 · 接触 · 参与意愿; World: 本局设定 · 当前事实 · 实际历史 · 偏离 · 锚点; Engine: 计划 · 调试 — and counts on the entries (waiting contacts, unchecked 本局设定 texts);
  - 概览 with the story time, pack and revision and 需要你处理 (contacts waiting for an answer, a changed Persona, 本局设定 texts unchecked or stale), each a link to its page;
  - one scroll area per page with sticky section headers, a filter box (only cards with the text; n/m) and jumps to the sections;
  - every entry a card, its actions in the header (接受/拒绝/完成, 强烈拒绝, 优先, 重新检查), edit forms folded under 修改; contacts waiting for an answer first; decisions in effect first; facts grouped by entity; history newest first;
  - rebuilt only when what it shows changed, keeping the scroll, opened folds and a form being typed in.
- e2e: tab ids `contacts`, `ties`, `world` replace `player`.

## 1.24.0 — 2026-11-09

- **A contact the player went along with in play is answered, whatever the reviewer called the beat.** "Taken up in play" needed an occurrence the reviewer labelled origin "player", which it hardly ever does (the prompt never asks for it), so contacts the player went along with stayed 未回应. Now a later message's occurrence with the player character among its actors that involves the people who reached out, the organization the contact came through (or its members), or the event it was about answers it; the reply that made the contact does not answer it itself. Probed with the real extract prompt (deepseek-v4.1-flash, made-up replies): spoken and acted acceptances and refusals were classified correctly. Tests: NI-27d.
- **接受 / 拒绝 / 完成 / 重新接受 on each contact (世界已经接触你的).** A contact without an answer has 接受 and 拒绝; accepted, it has 完成 (a new stance `done`: the matter is over, nothing about it is pending); declined, 重新接受. They are kept as the player's decisions on that contact (UI records, replayed) and told to the GM like a stated one; the panel shows the answer in force (or 剧情中已接手). Tests: NI-27e.

## 1.23.6 — 2026-11-08

- **One part of the 本局设定 check failing no longer fails the turn.** Live: one of 45 world_check calls timed out after 300s and the whole first turn failed, losing the other 44 results. A part that fails is tried once more; failing again, its texts are left unchecked (`unchecked`, with why), listed in the panel (未检查) with a notice, and the rest applies; 重新检查 checks again. Tests: WS11.
- **The profile prompt's shape shows `status`** for affiliations (live: the model left it out and the profile was resent).

## 1.23.5 — 2026-11-08

- **The Persona's organizations and places go by their name in this game.** The player's affiliations and places kept the name the Persona analysis read (「七名超能力者」) even when 本局设定 renamed the pack entity; the panel, the analysis and the GM context now use the entity's current name (`nameIn`). Tests: WS9.

## 1.23.4 — 2026-11-08

- **本局设定 rewrites are local, checked by code.** Live: an entry had its whole sketch paragraph dropped and a sentence about the player added; "the strongest Level 5" became "ranked first" for a new eighth; old events got "the player had not joined yet" appended. Now a replace names the words it finds untrue (`untrue`, verbatim); `nonLocal()` refuses a rewrite whose words are not in the original, that changes or removes any sentence without them, or that adds sentences. Refused rewrites are kept with why (`rejected`) and listed in the panel (未采用的改写). The prompt adds: a newcomer leaves everyone else's standing as it was. Tests: WS10.

## 1.23.3 — 2026-11-08

- **本局设定 renames a pack name that states what a change makes untrue.** The check only rewrote descriptions, so the organization 「七名超能力者」 kept its name in a game with an eighth Level 5. A world_check item for a pack entity may now give `name` (its name in this game); the overlay uses it and keeps the original name as an alias; the panel shows 原名 → 本局名. Tests: `tests/unit/worldset.test.ts` WS9.

## 1.23.2 — 2026-11-08

- **本局设定 knows when each event is.** Live: the check was given the history pack's event summaries without their times or the game's start, so the player's present situation (transferred into an organization, not yet inducted) was written into that organization's events of a year before, and a new eighth Level 5 was taken to push the sixth down to seventh. Now:
  - The world_check input has `game_start`, and each event item its `time` and whether it comes before or after the game starts.
  - The prompt: the changes describe the world at game_start; an earlier event changes only where a change makes what it said untrue at its own time, never with the player's present situation; a later one is written as it will go; a count or ranking changes only where the change really moves it.
  - Panel: a rewritten event still to come is shown only with spoilers on (otherwise only how many there are).
  - Tests: `tests/unit/worldset.test.ts` WS8.

## 1.23.1 — 2026-11-08

- **The player's history is their own, and old history is old.** Live: a new member of an organization was given the organization's year-old kidnapping of a member as their "actual history" (labelled only `D-313` next to `D61`), and the analysis turned it into "she has been missing since this morning", which the GM wrote. Now:
  - `actual_history` holds only what the player took part in (not every occurrence of their organizations and places); `playLinks` likewise.
  - New `lately`: what the player's organizations and places went through without them in the last 30 days (`LATELY_DAYS`), labelled as background, not the player's history.
  - Every time given to the analysis steps is a date with how long ago it was (`agoLabel`: "5 days ago", "about a year ago"); the integrate task's `now` carries the date too.
  - Connections show the person's facts now (whereabouts, alive…) for people as well as organizations, in the analysis input and in the GM's PLAYER IN THIS WORLD.
  - `checkOpportunities` drops a suggestion that rests only on history over for more than 30 days that the player had no part in.
  - Tests: `tests/unit/history.test.ts` (HI1).

## 1.23.0 — 2026-11-08

- **Relationships and who knows what follow play.** The player's connections and knowers were read once from the Persona and never changed: a friend the player fell out with stayed a "close friend" in every GM prompt, and someone who found out the player's secret was never a knower. Now:
  - The review of every accepted reply reports `player_ties`: a relationship that begins, changes or ends (a meeting that matters, friendship, enmity, romance, a falling-out, a debt, a death) as it stands now, and someone who learns more about the player (level and what), each with a verbatim quote from the reply or the player's message. The gate records them as `player_tie` records (kept like contacts: a deleted or rewritten message takes them back).
  - `playedProfile()` applies them to the Persona's start in record order: a relationship is replaced by how it stands now (or ended), keeping what the Persona said at the start; someone met in play is added; a knower only learns more. The GM's PLAYER IN THIS WORLD (latest changes first, with "as it stands since … in play; Persona at the start: …"), the analysis inputs, recognition (a new knower present acts on it) and the candidate events (ended ties no longer link) all use it.
  - Panel 叙事融入 → 关系 / 谁知道你: each tie with its source (Persona / 身份推断 / 剧情 / 手动), since when, the start and the quote; edit, mark ended, change the level, remove, or add one. The user's changes are `player_tie` records after the last message (the user may also make someone know less).
  - Tests: `tests/unit/ties.test.ts` (TI1–TI5); e2e `tests/e2e/ties.mjs` (TI01–TI05) on SillyTavern 1.19.0.

## 1.22.0 — 2026-11-08

- **The Persona is the start; play goes on from it.** A Persona saying "ITEM的新人，暂时还未入职" was read as membership (the player was in ITEM from the first minute, its events required), and the GM saw the Persona's words every turn, also after the player had joined in play. Now:
  - The Persona read gives each organization a status at the start: member, joining (about to join, a candidate) or former. Only a member is put into the organization; joining and leaving after that are play's (the members facts), and 更新本局身份 takes the player out only of what the new Persona no longer makes them a member of.
  - Where the player stands with each organization is decided by the code from the Persona's start and the members facts: member, member (joined in play), left in play, not a member yet, former member. The GM's PLAYER IN THIS WORLD, the analysis input and the panel show it, the Persona's words labelled as the start.
  - GM rule: the Persona describes the player at the start of this game; what happened in play since (joining or leaving, an injury, a move, a relationship) overrides it. The adjudicator is told the player being taken on by an organization or leaving it is a members change.
  - Tests: `tests/unit/orgs.test.ts` OR9–OR11.

## 1.21.0 — 2026-11-08

- **本局设定: the lorebook and the history pack follow this game's world.** A Persona can change the world (a player who is the eighth Level 5), and the lorebook then contradicts it ("there are seven Level 5s"), leaving the GM to guess. Now:
  - The Persona read also lists the world's changes. A line marked `(本局设定)` is taken by the code, mark removed, so none is lost; the analysis adds the other changes it finds in the Persona, with search words. The user can add changes by hand in the panel.
  - The search words, plus lorebook keys and pack names the change contains, find every enabled lorebook entry (keys, title, text) and every pack description and event summary that mentions them. A word found in more than a third of a large lorebook is too common and is reported instead of used. There is no size cap: all hits are checked by a new analysis task (world_check) in batches of at most 40 items / 30 000 characters, read in full and run in parallel. Each item is kept, rewritten with the least change (the whole text, same language and length) or disabled; entries may be added. No change of the world: no call.
  - The rewritten lorebook entries take the originals' place in SillyTavern's own World Info scan (the `WORLDINFO_ENTRIES_LOADED` event hands extensions per-scan copies), so the GM sees one consistent lorebook and no extra section; the lorebook files and other chats are untouched. An entry whose original changed since is left alone and marked until checked again. An older SillyTavern without the event gets the rewritten entries in the GM context instead.
  - The pack's entity descriptions and event summaries are overlaid in this chat's pack (same hash).
  - Panel 叙事融入 → 本局设定: the changes (标记 / Persona / 手动), what was checked, every entry rewritten or disabled with its original, editable in place (empty saves as disabled) or deletable; 重新检查 keeps the user's own edits while their original is unchanged.
  - Tests: `tests/unit/worldset.test.ts` (WS1–WS7); e2e `tests/e2e/worldset.mjs` (WE01–WE07), run on SillyTavern 1.19.0: its own scan and the GM's prompt carry the rewritten entry, the lorebook file does not change, an edit in the panel takes effect in the next scan.

## 1.20.3 — 2026-11-08

- **尚未发生的可能接触 lists only what is still to come.** The list showed the analysis as it was made, so the contact the GM had just written stayed there until the next analysis, next to things already over. It now leaves out a contact already made, a matter someone reached the player about since, one whose time has passed or whose event is settled, and an aside about the event the player is in that is never offered while it runs (only direct contacts are). The tag on the entries about that event reads 你正身处的事件 instead of 进行中. Test: NI-41b.

## 1.20.2 — 2026-11-08

- **A day with canon events that are already over is not a free day.** The free-day check skipped events already settled, so a game started at 17:00 on 2020-09-18 — eleven 恩底弥翁 events between 09:00 and 14:00, all settled when the game began — got a small job as if nothing happened that day. Every canon event of the day counts now, settled or not, as 1.16.3 meant. The tests that used day 2 of the demo (an event at 09:00) as a free day now use days without events. Test: NI-45.

## 1.20.1 — 2026-11-08

- **Asking an answered question again is sent back again.** Since plain refusals became wishes, the reviewer's complaint about pressing the player was enforced only when a binding refusal existed; asking for an answer the player had already given (or refused) was left as a note too, though it was meant to be enforced (1.x: "a question gets the player's answer once"). Questions and requests the player answered within the day now count as rules again. Live: 白井 kept questioning the player about the people they were with. Test: `tests/unit/people.test.ts` (PP2).
- **A refusal is not renewed in another form.** The one in-character reaction a refusal allows was used to ask again ("if not today, then tomorrow at the branch", "I'll be watching you"). The GM rules, the decision lines and the reviewer now say that a deadline or later appointment, a condition, a warning or veiled threat is asking again; after a no, people let it go.
- **A demand from someone in the scene is a contact.** Ordinary conversation is still not a contact, but asking the player character to come along, give a statement, sign, hand something over or account for themselves is (request / probe), so the player's answer is tied to it and enforced.
- **Characters act like people.** New GM rule CHARACTERS AS PEOPLE: a title or nickname others use is not how someone speaks of themselves (live: 食蜂 calling herself 本女王 for a whole game); a role or duty is one part of a life, used only with the authority it really has (a student officer does not question, take statements from or make demands of someone over a suspicion with no incident behind it); the best-known trait shows in proportion. The reviewer flags such a caricature (character_caricature); it is sent back once, and a rewrite that keeps it stands, so a turn never fails over style. Tests: PP1, PP3.

## 1.20.0 — 2026-11-08

- **Organizations change by who joins and who leaves.** A canon event used to write an organization's members as the whole list after it, which wiped out everything play had made of it: a player in a canon organization was dropped at the next change, a member who left in play was put back, one who survived in play was removed again. Events now write `add` (who joins) and `remove` (who leaves); the engine applies them to the list as it stands in the game. A whole list in an event is an error (the baseline still states the starting list). A leader handed over is `remove` of the old one and `add` of the new one: `add` fills an empty post, `remove` empties it only when it holds that person. Outcomes on a set carry the same `op`. The reviewer and the offscreen adjudication write membership changes the same way; a whole list from a model is read as the difference from the current list (the difference is reported). Panel: the 组织成员 changes show +/− names. Packs: `scripts/members-to-changes.mjs` rewrites a pack's whole lists and leader changes (the Toaru pack is 2.1.0; the canon-pack-builder now writes joins, leaves and handovers this way). Tests: `tests/unit/orgs.test.ts` (OR1, OR3), `lore-members.test.ts`.
- **The player is in their organizations.** The Persona read lists each organization's leadership (`leads`) and the other people the Persona puts in it; the identity record adds the player (and them) to its members and, when the Persona says so, makes the player its leader — the Persona decides over the pack's leader, and canon handovers no longer unseat them. An original organization gets members and a leader like any canon one and appears in 组织成员. 更新本局身份 takes the player out of organizations the new Persona no longer gives them. Tests: OR2, OR4, OR5.
- **What the player's own organization does reaches them (required).** Before, a contact about such an event went through three chances to be lost: the world-reaction analysis could skip it, only one suggestion per reply was picked, and the GM was told it was optional. Now every canon event (not yet settled) that one of the player's organizations takes part in — decided from the members facts — is a required contact once it begins within a day (or a time jump crosses it): the GM gets WORLD REACTION — REQUIRED and must show the organization reaching the player in that reply, wherever they are (after what the player does, interrupting when the event begins first); whether they go stays the player's. The analysis may mark other matters required (a duty of the player's role, a threat aimed at them) with the reason. A draft that leaves a required contact out is sent back. Nothing the player turned down (the event, its storyline, the organization) is required; one contact about the matter is enough. In a time leap, events of the player's organizations are planned with the player taking part as a member unless the description keeps them out. Tests: OR6–OR8.

## 1.19.0 — 2026-11-03

- **Time leap: 时间跳跃.** A button on the status bar asks for a target time (the start-time format: `D1500 08:00` or `2004-10-10 08:00`; a date alone lands at 08:00) and what the character does meanwhile, and writes `{{time_leap:<time>}}` plus the description into the reply box; typing the directive works the same (SillyTavern keeps unknown macros as written). The reply tells the time in between in summary and lands in a concrete scene at the target. During the leap the GM writes the player character's life freely, as the Persona would (every 「GM 可以替玩家角色……」 limit is lifted for that span, secrets included), never against what the player wrote; the landing scene follows the usual settings. One analysis call (the leap plan) reads the description and returns only the canon events it changes or the player takes part in (occurred / diverged / omitted, with the player's part), up to 12 to mention, the character's life in short and the landing; every other crossed event is settled offscreen by the ordinary adjudication (original route when its preconditions hold), not judged one by one. A long leap crosses hundreds of events (1700 over the whole Toaru pack): the plan gets HARD events and the events of what the message names or the player is linked to with their summaries, the rest as one line each within a budget. HARD events always happen: the plan bends their route around the player when it can; a description that plainly rules one out, or a plan that would change one, sends the message back. A leap that does not go forward, or a time Canon cannot read, is sent back before any model call. A leap past the pack's coverage lands in free time. No world reaction, companions or small job on the leap turn. Everything the leap settles is committed with its reply, so edits, swipes, deletes and regenerations follow it; an edited leap message re-stages the leap for the kept reply. Tests: `tests/unit/leap.test.ts` (LP1–LP11), e2e `tests/e2e/leap.mjs` (LE01–LE06).
- **Chapters.** A leap across a lot of story is offered in chapters, one reply each: the dialog lists them (e.g. "→ 8/31, after 天使坠落篇"; 分章发送 on by default) and writes the first as `{{time_leap:<chapter end> → <final>}}`; after its reply the status bar shows 下一章, which fills in the rest of the leap and the same description. Chapters are measured by how much happens, never by calendar time: the pack's arcs are the units, a chapter ends where arcs end (the next morning) and holds at least two whole arcs and half its share of events (about 120 events per chapter, at most 6); a leap with few events — free time past the pack's end, a quiet span — is one reply however long; a pack without arcs is cut only after HARD events. Each leap reply is written at full length, its main episodes as short scenes; a chapter ends on a moment that leads on, the last lands in a scene for the player. The leap planner reads the crossed events in batches of at most 150, each with its summary, planned side by side (what one batch's decisions do to later events follows from their preconditions). Tests: `tests/unit/leapchapters.test.ts` (LC1–LC6), e2e LE07–LE10.
- **A beat of a leap whose time the reviewer gave unusably is placed in the leap**, not at its landing (live: four episodes of a 33-day leap were all recorded at the landing time). The turn report's small automatic fixes now show one example of the value that was replaced, so the cause of such fixes can be seen.

## 1.18.1 — 2026-11-03

- **A reviewer complaint about the player character must point at the player character.** A reply was sent back for "making the player go along with 美铃 without agreeing", with 美铃's own request as the evidence, though the reply ended on 食蜂 asking the player what she would do. A free-text complaint about the player character whose evidence is neither one of the reviewer's own player_actions nor names the player character is now a note. Player-character acts the reviewer lists are checked as before. Tests: `tests/unit/agencyquote.test.ts` (AQ1–AQ2).
- **鸡毛蒜皮的小事: a new 「GM 可以替玩家角色……」 toggle, on by default.** A reply was rewritten because the player character accepted a box of sweets someone handed her — filed under items, which the player keeps to themselves. Trivial everyday matters that commit the character to nothing (accepting a snack or a small gift, buying a drink, taking a flyer, sitting with someone who asks) are now their own kind, which the GM may write unless the toggle is off; items and decisions cover only what commits the character (equipment, valuables, key items, notable money; a task, a plan, a promise, joining something). Without it the player character tends to answer everything noncommittally. Test: `tests/unit/voice.test.ts` (PV-T).

## 1.18.0 — 2026-11-03

- **People with the player handle their own next events.** Someone in the scene who takes part in a canon event within the next 3 hours (any class) is now shown to the GM in a COMPANIONS' NEXT EVENTS section, which overrides "do not steer" for them. Whether they know it in advance is judged once per event and person by a small analysis call (kept with the game): known in advance (an appointment, a task, a duty) — they bring it up in character, have to go or ask the player along, and the player decides; without warning (a chance encounter, an attack) — they stay with the player and it happens to both of them together, where they are, unless the player declined it, in which case they go and it happens to them after they part. Before, the GM was told only not to steer toward upcoming events, so a companion either stayed and the event was silently lost, or vanished without a reason. A reply that passes the start of such a chance event while the person is still with the player, without showing it, is sent back (show it happening to both of them, or end the reply before it); only the first draft is sent back for it — it may already have been shown without being recognised, so the turn never fails over it — live: 佐天 walked with the player from 08:35 to 09:20 and the 09:00 encounter was skipped. The reviewer is told these chance events, so that a reply showing one — its people unnamed, a little early or elsewhere — is linked to it (live: a foreign girl asking 佐天 about her new phone was recorded as an unrelated beat, and the next reply was sent back for skipping the encounter). Tests: `tests/unit/companions.test.ts` (CP1–CP6).

## 1.17.1 — 2026-11-03

- **An event the player never touched is no longer dropped on a guess.** When actual play involved an event's people, the offscreen judgement could call it "omitted" from where they had been hours earlier (live: 索绮特接受首个任务 at 09:00 was dropped because 佐天 "was at the track with 御坂" — she had been with them the night before, and nothing in play put her anywhere at 09:00). Recent play now reaches the judgement with occurrence ids and times, and an omission must cite a record that rules the event out: one of its people shown during its window (an hour either side) or a lasting change to its people or places. Otherwise the original route stands. Tests: `tests/unit/omitbacked.test.ts` (OB1–OB2).
- **重新分析 for an event recorded as 未发生.** The button was offered only under 已发生/已改变, so a wrong omission could not be re-judged. Test: OB3.

## 1.17.0 — 2026-11-03

- **People who know about the player show it in the scene.** Canon only checked that people did not know what they should not; the Persona's knowers were one line the GM had to connect to the scene itself, so a student council president walked through her school unrecognized. The Persona read now also lists **who recognizes the player for their public identity** (the students of their school, the regulars of their shop, everyone when they are famous; generous, since the player plays to be someone — secrets stay with the listed knowers). Each turn the engine works out which of these groups and knowers are in the scene: known everywhere; a listed person present; a member of their organization present (organization members); at one of their places; or seen there by the analysis — before the reply from the player's message (heading to a school-wide event), after it from what the reply shows (kept until the scene moves). The GM gets a concrete RECOGNITION IN THIS SCENE section (react as such people would, vary it, no repeated greetings); the reviewer sends back a reply where one of them plainly acts as if they did not know (asks who the player is). Profiles read before 1.17.0 have no public recognition list: 更新本局身份 reads it. Panel: 谁认得你（公开身份）. Tests: `tests/unit/recognition.test.ts` (RC1–RC5).

## 1.16.4 — 2026-11-02

- **A canonical event estimated a little before its start is moved up to it.** A morning reply walked to the opening ceremony (08:00) and the reviewer's minimum time estimate for the whole reply ended at 07:40; the ceremony was "depicted outside its authored bounds" and sent back twice, and the second rewrite (without the ceremony) then failed on something else. The pack knows when the event starts: an estimated time up to 3 hours before it is moved to its start, and the scene ends no earlier. A time the text states is still checked. Tests: `tests/unit/earlyhard.test.ts` (EH1–EH2).

## 1.16.3 — 2026-11-01

- **小任务 switch in the 叙事融入 tab.** A checkbox at the top of the tab turns small jobs on or off; it is the same setting as 没有原作事件的日子，世界主动给你派小任务 in the settings panel, and the two stay in step. Tests: e2e `tests/e2e/jobs-toggle.mjs` (JT01–JT03).
- **A free day is judged strictly.** A small job used to be prepared whenever no canon event was under way or due for the rest of the day — at 23:50 too, for the remaining ten minutes. Now a day is free only when no canon event touches it at all (none starts, ends, runs through it or is under way), and a job is asked for only between 06:00 and 18:00 and must be over by 20:00 that day.
- **A world reaction never interrupts a scene.** On a day with no canon event the GM was told to bring the small matter in "during this reply if the scene allows at all", and it read the day as a free day: it worked a text message into a private scene, or spent its reasoning on where to put it. A world reaction is now strictly optional: only at a natural pause or change of scene, never in the middle of a private, intimate or continuous scene; leaving it out needs no comment (the small matter stays available for the rest of the day); a day without a canon event does not mean the player is free; a message may simply arrive and stay unanswered.

## 1.16.2 — 2026-10-30

- **The reply-done system notification pops up every time.** Each notification used the same tag, so while the previous one was still in the system's notification center (Windows Action Center) the next one only replaced it silently: the alert appeared once or twice and then seemed to stop. The previous notification is now closed and the new one is shown with `renotify`.
- Docs: the "unsupported command-line flag" bar Chrome shows after the notification flag is enabled is expected and harmless.

## 1.16.1 — 2026-10-28

- **A pack in the pack library can be viewed without enabling it.** Each row of 历史包库 has a 查看 button: it opens the history graph on that pack's canon reference view (all events, spoilers) with 正在查看：<pack> in the header, in any chat, bound or not, and without changing the chat. 退出查看 (or closing the panel) returns to the chat's own graph.
- Tests: e2e `tests/e2e/libview.mjs` (LV01–LV08).

## 1.16.0 — 2026-10-28

- **A chat keeps only a reference to its history pack.** Until now every bound chat carried a full copy of its pack in its metadata. With the FGO main-story pack (15 MB) every chat file was 15.7 MB, saved on every turn, and SillyTavern's automatic chat backups piled up 15 MB each (ten in a few minutes in the test SillyTavern). Now the pack is kept once in the pack library (历史包库, the user's files folder) and the chat records its id, version, title, file and hash. The FGO chat file is 34 KB.
  - Chats bound before move their pack to the library the first time they are opened: the pack is stored, read back and checked against the chat's hash, and only then is the copy in the chat dropped (a failed check keeps the copy). The same pack is stored once, whatever the number of chats.
  - When the pack is missing from the library (file deleted), the engine stops with a clear message and the settings show 选择历史包文件: choosing the same pack file (same hash) reconnects the chat as it was; another pack is refused until then. Deleting a pack from the library warns that chats using it will need its file again.
  - A backup still carries the whole pack, so it restores a chat on its own; importing it stores the pack in the library. A pack update stores the new version in the library.
  - Hosts without a pack library (the unit-test host, other integrations) keep the pack in the chat as before.
- Tests: PR1–PR7; e2e `tests/e2e/packref.mjs` (PK01–PK09: reference only, page reload, migration, deleted file reported and reconnected through the file dialog, FGO chat file size).

## 1.15.2 — 2026-10-28

- **The history graph stays smooth with a very large pack.** With a 3,747-event pack (FGO main story) the graph put a 2.9 MB SVG with 30,000 elements on the page; opening took 1.6 s and dragging stalled for up to a quarter second a frame. Now it lays the graph out once and draws only the window around the view (one view width to each side), drawing more after a pan or zoom stops. Zoomed far out (全览 of a long timeline) it draws boxes of one kind as one shape, without labels or links, and a click there zooms in on the box under the pointer. Measured in the test SillyTavern with that pack: opening 0.6 s, 424 elements instead of 30,294, dragging at 17 ms a frame (was up to 233 ms), 全览 0.7 s.
- The time-frame legend lists only the frames of the boxes near the view (FGO has 21). A box in a frame without a convertible clock shows the frame's name only (its name carries the era).
- Tests: `tests/unit/zz-local-fgo-graph.test.ts` (local, skipped without the pack).

## 1.15.1 — 2026-10-28

- Time frames, found live: the reviewer did not report a move into another frame (the reply had the team arrive on the 1600 harbor's quay; the scene stayed in the main frame). The instruction sat only in the input data, not in the reply format. It is now part of the reviewer's instructions (only for a pack with frames; other packs keep the prompt byte for byte). And when the reviewer reports none, the place of the last beat the player character takes part in decides, when that place belongs to a frame or is a known place of the main frame (a beat the player only watches does not move them).
- Tests: FR11; FR4/FR5 check the reviewer's prompt.

## 1.15.0 — 2026-10-28

- **Time frames: places with their own local time.** A story that visits another era or world (time travel to a past year and back, a realm where a week passes in a day, a dream) needs one story clock that only moves forward and, for each place, how local time reads there. A pack can now declare `frames`: each with a name, a description and a clock — `linked` (at main time `at` the local time is `local`, running `rate` local minutes per main minute) or `unlinked` (a label, no conversion). Places carry `frame_id`; an event is in its own `frame_id`, else in its place's frame, else in the main frame (`calendar.main_frame_name` names it). Every time stays on the main clock.
  - The reviewer is given the frames in play and reports `scene_frame` when a reply moves the scene into or out of a frame; it is recorded with the reply (swipes, edits and deletions replay it). A flashback or a frame only talked about does not move the scene.
  - The GM gets a TIME FRAMES section right after the clock: every time is on the main clock, which frame the scene is in, the local time of the frames in play and how they convert; events in another frame carry their local time. Reading the player's message gets the scene's frame for local times ("tomorrow morning" there).
  - Horae's time is not used while the scene is in another frame (it reads the local date).
  - Timeline: events in another frame have a colored stripe, show their local time and a 时空 line in the details; the legend lists the frames; 现在 names the scene's frame and local time; **当前时空** sets the scene's frame by hand.
  - `canon-lint` checks frames and reports them in the summary. Example pack: `examples/frames-demo.canon.json`. Authoring guide §3.4.
  - A pack without frames is unchanged: same validation, same pack hash, no frame wording in any prompt, same timeline (checked with the Toaru pack in the test SillyTavern).
- Tests: FR1–FR10; e2e `tests/e2e/frames.mjs` (FX01–FX11).

## 1.14.2 — 2026-10-26

- The planner gets descriptions only for the entities of the HARD events it plans in detail and of the next day's events, not of every later HARD event (live: 134 of 227 entities carried one).

## 1.14.1 — 2026-10-26

- **The analysis steps that judge plausibility see who people and places are.** The pack's one-line description of each person, place and organization (school or affiliation, level, ability, a trait) was given to no model before. Now the world-reaction step and the reviewer get it for the entities they are already handling, and the planner gets it for the people, places and organizations of the events it plans around (the rest stay listed by name). Descriptions are capped at 160 characters. Other steps, the GM and the lorebook are unchanged.
- Tests: NI-51.

## 1.14.0 — 2026-10-26

- **The player character talks like a person.** Live: in a convenience-store scene the NPC was vivid while the player character answered everything with two or three flat words (“补货。”, “看情况。”, “再说吧。”, “下午再说。”). Two causes: with decisions left to the player, every invitation could only be dodged, and nothing near the GM said how the character comes across.
  - The GM is told to write the player character as vividly as anyone else in the scene, with their whole personality — never short, flat, noncommittal replies (when it may write their dialogue or reactions).
  - When decisions are the player's, the GM still writes the character's honest reaction to an invitation or request (an opinion, a complaint, a joke, a question back, their front slipping) as long as it neither accepts nor refuses; characters do not pile up several questions waiting on the player — one open question at the end is enough.
  - The reviewer counts such a reaction as dialogue, not a decision.
  - The Persona reading adds **how the player character comes across and talks** (temperament, manner of speaking, reactions; a front and the real self when the Persona gives both). It is shown to the GM in PLAYER IN THIS WORLD and in the panel (性格与说话方式). Started chats get it after 更新本局身份 (shown when the Persona changes).
- Tests: NI-50.

## 1.13.7 — 2026-10-25

- **A question gets the player's answer once.** Live: a character pressed the player three times — “tonight is fine, tomorrow we'll see”, then “I already answered”, then “I don't have to report to you”. The first answer had been filed as accepting the matter (“continue it naturally”), the others not at all, and a question asked face to face never counted as unanswered either, so nothing told the GM it was settled.
  - Reading the player message records two more reactions to a question or demand from a character, tied to that question: **answered** (any answer — vague, partial, joking, evasive, agreeing, or “I already answered”) and **refused to answer**. A vague “we'll see” is an answer, not postponing some event.
  - The GM is told, for a day: “answered: X: “question” — the player answered (“…”). That is their answer… do not ask for it again” / “refused to answer: … one in-character reaction at most, then drop the question”. Any decision on one question or request (also accepted / declined, whichever the model called it) adds “That request has its answer: do not ask it again.” Decisions on one request are now named by who asked what.
  - The reviewer flags asking for the same answer again (reworded, pressed harder, or through someone else) as blocking engagement_pressure; reacting to the answer is fine.
  - A general GM rule (PLAYER'S ANSWERS) covers questions that were not recorded: whatever the player says is their answer; refusing is an answer too.
  - Answers do not make the HARD plan stale. The panel shows them as 已回答 / 拒绝回答.
  - Checked live with the three real replies on the real analysis model: “I already answered” → answered, “I don't have to report to you” → refused, both on the right question; “tonight is fine” is still sometimes called accepted, which now answers the question all the same.
- Tests: NI-49; NI-27b updated.

## 1.13.6 — 2026-10-25

- The 更新本局身份 / 保留本局身份 buttons (shown when the Persona differs from the chat's identity) were one or two characters wide per line: SillyTavern's button style shrinks to the narrowest width. They now sit in a wrapping row at their natural width (measured in a 360px panel: 42×168 px → 262×28 px); buttons anywhere in the inspector body no longer shrink that way.

## 1.13.5 — 2026-10-25

- **No “limits” list.** The conditions, costs and weaknesses of the player's abilities (added in 1.13.4) are not needed to choose a small matter, and the notion assumes a world with powers; the list is gone from the Persona reading, the world-reaction step, the GM context and the panel. 不接的事 (kinds of tasks the player does not take on) stays, and holds only whole kinds of tasks.
- Tests: NI-47 updated.

## 1.13.4 — 2026-10-25

- **What the player does not take on, and the limits of what they can do, are separate.** Live: 做不到 / 不会做 listed “bad at stealth and intelligence work” next to the conditions of an ability (must see the target, needs a chant, overuse hurts, some opponents counter it). Now not_suited holds only kinds of tasks the player does not take on, and limits holds the conditions, costs and weaknesses of their abilities. A small matter never asks for a kind of task in not_suited and stays doable within the limits (they may make it harder, never impossible). The panel shows 不接的事 and 能力限制; the GM sees “does not take on” and “limits”.
- Started chats get the split after 更新本局身份.
- Tests: NI-47 updated.

## 1.13.3 — 2026-10-25

- **“Already offered” means brought to the player.** The small matters the next one must differ from were every suggestion ever made, kept in the chat's settings; live, the model then copied an earlier unused suggestion word for word. They are now the small matters the GM actually brought to the player, taken from the records (so they follow edits, swipes and deletes), with what each asked; an unused suggestion may simply come back after a refresh.
- **A small matter with a scope that does not exist is kept.** Live: one pointed at a contact id that does not exist and was dropped, leaving the quiet day without a matter. A small matter is never about a canon event and its matter need not exist yet, so an unknown or canon scope becomes its own storyline.
- Tests: NI-46, NI-48 extended.

## 1.13.2 — 2026-10-25

- Live: a small matter for the student Persona read “田边在店里或通过电话请遥帮忙，说明情况” — the specifics were only in establishes. The contact text itself must now state who, where, what exactly and the complication, without alternatives (“in person or by phone”) or placeholders (“explains the situation”).

## 1.13.1 — 2026-10-25

- **Ordinary characters get small matters too.** Live check with an ordinary-student Persona (no powers, a bakery job, a cooking club): its roles were read correctly, but every small matter was dropped as “no known actor”, because the people bringing them (the shop owner, a classmate, a new customer) were not in the pack. Now people the Persona names who are not in this world's pack become people of the chat (like the Persona's own organizations and places; implied groups such as “classmates” stay groups), and a small matter may be brought by a minor person it introduces (named or described; shown as who brings it, and put in establishes). Other suggestions still need a known actor.
- Tests: NI-48; NI-45 updated.

## 1.13.0 — 2026-10-25

- **Roles in life.** The Persona reading now keeps the parts of the player's life the Persona gives, of whatever kind the character and the world have — an occupation, an organization they work for, school, a club, family, a part-time job — each with the kinds of matters it brings and who brings them, plus what the player cannot or will not do. An ordinary person has ordinary roles. They go to the world-reaction step, are shown to the GM in PLAYER IN THIS WORLD, and in the panel (生活中的身份 / 做不到 / 不会做).
- **Small matters come out of the player's own life.** Live: for a Persona whose organization does assault work and is bad at stealth and intelligence, the jobs were “take back a record, don't hurt anyone” and “deliver a sealed box, no fire”. A quiet-day matter now comes from one of the player's roles, of a kind that role brings, from the kind of person who brings it, and never asks for what they cannot do: an ordinary student gets a matter from classmates, family, a shop or a neighbour; someone with dangerous work gets that work. It may be brought by a new minor person from their everyday surroundings, not only by an organization or a handler. Variety comes from another role or, within a role, another person, place, stake and complication — never from a kind of matter the player would not get.
- **No setting-specific examples in the analysis prompts.** Examples that named one world (暗部, gangs, an ability level) are replaced with neutral ones; the prompts are written for any world and any character.
- Started chats get roles after 更新本局身份 (one analysis call); new chats read them automatically.
- Tests: NI-47 (an operative and an ordinary student); NI-03, NI-46 updated.

## 1.12.4 — 2026-10-25

- **Turning down a small job turns down that job only.** Live: ignoring one EMBER job was recorded as declining that contact, and the “not this request” rule extended it to the whole matter (the EMBER organization), so later requests from 云川 were dropped. A refusal of a small-job contact no longer reaches beyond it (the job itself is not offered again: lapsed / already made).
- **A small job's identity includes what is asked.** Suggestions are identified by matter, kind and people; for a small job that made every later request from the same people count as “already made”.
- Tests: NI-46 extended.

## 1.12.3 — 2026-10-25

- Live: on the quiet day after a small job lapsed, the model proposed no new one (it read "a lapsed job is over" as "no more jobs", and the scene was a quiet breakfast). The world-reaction step is now told a small job on a quiet day is required whatever the scene (the GM decides when it fits in), and that after a lapse a new, different job is still expected.

## 1.12.2 — 2026-10-25

- **Quiet days: an event that starts or ends today counts, whatever its length.** Live: a game started on 9/18 17:00 got a small job, although 恩底弥翁 (9/15–18) ends with its climax that evening; events longer than a day were all ignored. Now only an event that runs through the whole day without starting or ending in it is left out.
- **Small jobs lapse.** A delivered small job lapses at the start of the next day unless the player took it (accepted / joined / did it); pending or declined, it is over: no longer unanswered, the world-reaction step is told it lapsed and nobody follows it up or offers it again. An unmade job suggestion lasts until the end of its day. The panel tags such contacts 小任务 / 小任务·已过期.
- **Small jobs vary and are specific.** The jobs already proposed are remembered (last 8) and the next one must be a different kind of work with other people, places and stakes (not another gang to clear out). A job names who exactly, where, why now and why this player, what exactly is asked, and one detail or complication worth playing; new people and places go into establishes.
- Tests: NI-46.

## 1.12.1 — 2026-10-25

- **Setting: Canon skips the first message (greeting)** (off by default). When the chat's first message is the character's, Canon treats it as not story: it is not read when the pack is bound or later (no facts, events or time from it). The story model still sees it. Switching it in a bound chat makes Canon read the chat again.
- Tests: e2e S22 (GS01, GS02).

## 1.12.0 — 2026-10-25

- **Structured event summaries.** A pack event's `summary` is an object with one field per section — `background`, `trigger`, `motives`, `course`, `result`, `aftermath`, `impact`, `note` — and `motives` is one entry per character or group: `{who, entity_ids, motive}`. Canon keeps the fields (`sections`) and renders them into the text every reader of `summary` uses. The GM sees an event under way one section per line, motives one per line with the characters present first (marked); the timeline details show the same layout; the short cause for upcoming events and “why (original story)” is the `trigger`. Plain-text summaries from older packs are still read; the linter asks for the structured form.
- **Lint:** SOFT/HARD need `trigger`, `course`, `result`, FREE `course`, `result` (errors); motive entities must exist (error) and be listed in the event (warning); a reference by title (见“…” / see “…”) must match an event title (warning). The schema rejects unknown sections and motives without `entity_ids`.
- The demo pack uses the structured form.
- Tests: SU1–SU7 (summary tests rewritten); CA3, CR1, WY1 updated for the new layout.

## 1.11.6 — 2026-10-25

- **Lint: an entity the event changes is one of its entities.** An outcome or canonical effect on an entity the event does not list in `entity_ids` is a warning (retrieval finds an event through its entities). Found in the toaru pack: 34 such links, and 3 events split from combined lorebook entries that kept the other half's characters and effects.
- Tests: SU4.

## 1.11.5 — 2026-10-24

- **Labelled event summaries.** History-pack summaries are written in labelled sections, in order: 背景 (standing situation, optional) · 起因 · 动机 (each key character's goal, reason and knowledge) · 经过 · 结果 · 后续 (optional) · 影响 · 备注 (GM note on the route, optional). The short cause the GM sees for upcoming events and in "why (original story)" now stops at the next label (it used to run on into 动机). The linter warns about labels out of order and about SOFT/HARD summaries without 起因, 经过 and 结果; older unlabelled summaries are not flagged. Authoring guide updated.
- Tests: SU1–SU3.

## 1.11.4 — 2026-10-24

- **Why an event happens.** Live: the GM saw 食蜂突袭177支部 on its own and read 食蜂's goal as "make 初春 forget the photos"; the reason — she is hiding 10032 from 木原幻生 — was in the 10032 event, which (already happened) showed only as a status. For an event under way or in its window, the GM now also gets "why (original story)": the events leading to it (the pack's enables/motivates links and its preconditions, up to 3), each with the link's note and that event's own cause (起因). From the pack; no extra call.
- Tests: WY1.

## 1.11.3 — 2026-10-24

- **How far the original route binds follows the event's class.** Live: in 食蜂突袭177支部 (SOFT), the GM was told "the original route is reference only" and had 食蜂 drop what she came to do (erase 初春's data and memory) and leave with a warning, on its own guess about her motives. Now every SOFT/FREE event shown to the GM (starting, under way, in its window) carries its class, and one rule says: FREE — reference only; SOFT — the original route is the default course: its characters keep their goals and pursue them as described; how, or what results, changes only where a concrete cause in actual play requires it (something the player character did or said, a recorded fact or event), and then they adapt toward the same goal instead of dropping it; the GM's own guess at what a character might think is not such a cause; HARD — the required outcome must happen. No extra call.
- Tests: CR1.

## 1.11.2 — 2026-10-24

- **A cast member the story already brought in is "already here".** Live: in 食蜂突袭177支部 (window 16:00–18:00) the player had 食蜂 walk in at 16:03; the pack's cast says she comes at 17:00, and the GM, shown that time, held her back as "still probing until 17:00". For an event under way, a cast member who appears in its beats is now shown as "already here since 16:10 (actual play; the pack's time no longer applies)", and counted as present now. Computed from the beats; no extra call.
- **Interventions are always the player's.** Live: as 食蜂 began on 初春, the GM wrote Serafina cutting her off (「扇子别乱扇」) — a line of dialogue the settings allow, which turned the course of a canon event the player never touched; the checker let it pass. Whatever the 「GM 可以替玩家角色……」 settings say, the player character interrupting, stopping, preventing, exposing or redirecting a canonical event or another character's significant action is left to the player: the GM lets such things go on (it may show what the player character notices or suspects), and the checker files such an act — even one line — as category "intervention", which is never the GM's to write.
- Tests: CA1, PV11.

## 1.11.1 — 2026-10-24

- **Not marked secret = public.** The Persona reading made the public identity "what an ordinary person sees" (one short line), and everything else counted as unknown to strangers — so the player's Level 5 ability, never marked secret, was treated as unknown. Now the public identity covers everything the Persona does not mark as secret or as known only to certain people (ability and level, school, looks, temperament, reputation). Secret even when not marked: what is secret by nature in the world (membership in a hidden organization such as a 暗部 group, covert work) and anything only certain people know. The GM and the checker are told the public identity is what anyone may know — famous things even strangers, personal details only people who would plausibly know them. Started chats keep their reading until 更新本局身份.
- Tests: NI-07 extended.

## 1.11.0 — 2026-10-24

- **Where new developments come from (GM rules).** Live: wanting something new each turn, the GM invented a silver-haired Tokiwadai figure "who looks exactly like" the player in a photo — contradicting nothing, but a mystery with no basis that reads as clones or a secret twin in Toaru. The GM is now told to draw new developments from what exists: the canon events coming up and the threads leading into them, the world reaction, the player's own organizations, places and relationships, threads already in the story, everyday life; clues lead somewhere that exists; no mysteries implying hidden facts with no basis (an unexplained double, the player seen where they never were, a conspiracy nobody set up). Banter, small incidents and quirks stay free. No extra call.
- **Small jobs on quiet days.** When no canon event (of at most a day) is under way or due for the rest of the story day, the world-reaction step is asked for at least one small job fitting the player's background (from a handler, superior or client the profile gives, or the organization's usual channel): small, self-contained, changing no history — minor or new targets and places, never a canonical event or the status of a named canon character. It is marked 小任务, offered to the GM first, and the GM is asked to bring it in when the scene allows; the player decides. Same analysis call (no extra one). Setting: 没有原作事件的日子，世界主动给你派小任务 (on by default).
- Contacts whose actors are dead (by the facts) are dropped, for every suggestion.
- Tests: NI-45.

## 1.10.3 — 2026-10-24

- **重新评估 keeps the in-progress and preferred entries.** Contacts about the event under way and about 优先 matters are kept exactly as they are (when still possible: not made, not past, their event not settled, not refused since); the model is told they are covered and asked only for the other matters, and anything it still proposes about them is dropped. The other entries are re-evaluated as before.
- Tests: NI-44.

## 1.10.2 — 2026-10-24

- **No repair over an end-time range touching a HARD checkpoint.** Live: a quiet waiting scene got scene end 15:35–16:00 with the HARD 御坂10032号失踪事件 due at 16:00, and was sent back twice ("the reply's end time is ambiguous… stop the scene clearly before it, or depict it"). The lower bound (the least time the depicted events need) is where the clock moves; the rest is unstated slack. When the range reaches a HARD checkpoint the reply does not depict, the engine now takes the scene as ending just before it (noted in the trace); the event stays due and is staged offscreen once story time passes it. A reply whose least time passes the checkpoint is handled as before.
- Tests: C17e.

## 1.10.1 — 2026-10-24

- An event under way closes once story time is **past** its window: a reply ending exactly at the end of a 10:00 window (the fight just started) leaves it open, so it is not judged from its first second. Found by the browser suite (CE01) right after 1.10.0.
- Tests: OG3b.

## 1.10.0 — 2026-10-24

Replaces 1.9.8, following the player's design: no model judgement of whether an event is "done" (it costs tokens and attention, and a misreading could keep an event open forever).

- **An event closes when its window passes.** Also one shown under way: its result is judged once, from the beats the story showed up to then (one analysis call, never postponed). The day-long wait for under-way events is gone. A beat in the reply that closes it is part of the main story.
- **After story.** What the story shows of an event after it closed (the fight still going, the aftermath) is recorded as its after story: no violation, no second result. It is listed as 后续 in the event's details in 本局历史, and the GM and reviewer see it in the event's status.
- **重新分析 with an after story** re-judges the result from everything (beats and after story) and merges the after story into it (it links all of them, with their times); 后续 is then empty. Without an after story, 重新分析 works as before.
- Tests: OG3 rewritten; the under-way tests use a demo pack with a 10:00–12:00 ambush window.

## 1.9.8 — 2026-10-24

- **An event under way is judged when the story moves on.** Live: 大霸星祭第一天午休 had two beats (the hotpot restaurant), its window closed at 14:00, the player left for a nap at the 风纪委员 branch, and at 15:03 it still showed 时间已过，下次时间推进时结算: events under way were held for a whole day past their window. Now a reply that advances time without continuing such an event (no new beat of it) has it judged right away from its beats and recent play (occurred / diverged / omitted; postponed only if the story clearly shows it still going on). A reply that continues it still keeps it waiting, up to a day past its window as before.
- Tests: OG3 rewritten.

## 1.9.7 — 2026-10-23

- **Small invented backstory is allowed.** Live: 固法 recalling that the player character once caught a bag-snatcher and scorched half a street of billboards was sent back as an "unsupported recollection". The GM may now invent small past that fits everything established (an anecdote, a habit, a minor earlier incident, how people who already know each other got along), also shared with the player character. Still sent back: a past that contradicts records, state, canonical events or the player profile, and a notable past without a record — a death, serious injury, major fight or crime, a canonical event, or a relationship, rank, membership or secret knowledge the player profile does not give (who is the player's superior, who knows their secret identity).
- Allowed backstory is recorded (occurrence with `backstory`, at its past time or within the past year) so later replies can rely on it. It never settles a canonical event, joins a scene box or changes current facts.
- Tests: PV10; PV8 updated.

## 1.9.6 — 2026-10-23

- **HARD outcome bookkeeping.** Live: the reviewer confirmed the HARD 御坂10032号失踪事件 depicted (reported by text message / phone call) but never filed the outcome fact in the pack's exact wording ("被秘密带离并藏匿"), so three rewrites were sent back over "missing misaka-10032.whereabouts". When the reviewer's HARD check says fulfilled and nothing conflicts, the missing required facts are now taken from the pack (noted in the trace). A different value is still a violation.
- **No false "OOC leak".** Live: with no OOC directions in the player's message, the reviewer called the preset's preamble ("好的，这是你需求的最终输出：", hidden by the user's own regex) an OOC leak. ooc_leak is now only enforced when the player's message has OOC directions this turn; otherwise it is a note.
- Tests: C05b, OOC6.

## 1.9.5 — 2026-10-23

- **你的参与意愿 is grouped by matter** like the contact lists: one entry per event or storyline showing the decision in force (else the newest), with its buttons; earlier decisions about the same matter fold underneath (更早 n 条).

## 1.9.4 — 2026-10-23

- **优先 for other matters.** While an event is under way only contacts that already reach the player (direct) are offered to the GM, so nobody drags the player into something else mid-fight. In 尚未发生的可能接触 the event under way is tagged 进行中, and every other matter gets a 优先 button: a preferred matter may be offered to the GM even then, and is offered first otherwise. Allowed, never required (the GM's world reaction stays optional). The world-reaction step is told to keep a contact for each preferred matter. Preferred events are cleared when settled or past their window; 取消优先 undoes it.
- Tests: NI-43.

## 1.9.3 — 2026-10-23

- **重新评估 button** beside 尚未发生的可能接触: asks the world-reaction step again now, although nothing it depends on changed (one analysis call). Suggestions only: nothing is recorded; the next turn offers the GM one of the new ones. The status bar shows it while it runs, and a reply cannot start meanwhile.
- Tests: NI-42.

## 1.9.2 — 2026-10-23

- **Varied world reactions.** Live: all four suggested contacts were about the event under way (使徒十字篇：追击欧莉安娜), as if the player were locked into it until it ends. The world-reaction step now proposes up to 5, at most 2 about the same event, arc, organization or situation, and includes other candidate events when a plausible contact exists — also while an event is under way. The controller keeps at most 2 per matter.
- **尚未发生的可能接触 is grouped by matter** like 世界已经接触你的: one entry per event or storyline, its other possibilities folded underneath (另外 n 种可能).
- Tests: NI-41.

## 1.9.1 — 2026-10-23

- **How an action the player wrote is carried out belongs to that action.** Live: the player wrote "走一路烧一路魔法陷阱" with skills and combat left to the player; the reviewer authorized the burning, then sent the reply back because the incantation and the fire were "player-only skills the player had not specified". The reviewer is told that the means of an authorized act (the spell, its incantation, what it looks like; the exact words of a line whose gist the player gave) are authorized and never need spelling out, and the controller drops a free-text complaint about an act the reviewer itself marked as authorized.
- Tests: PV9.

## 1.9.0 — 2026-10-23

- **OOC keyword (setting, default `OOC`).** Parts of the player's message marked with it — `(OOC: …)`, `（OOC：…）`, `[OOC …]`, `【OOC：…】`, or a line starting with `OOC:` — are out-of-character directions for the next reply, e.g. "(OOC: if C happens, I do D)". Requested: the GM should simply have the player character do D when C happens, never narrate "the player is considering: if C, then D".
  - The story model never sees the OOC text in its chat history (this turn's or earlier ones; the saved message is unchanged). For the reply it was written for, it gets a hidden note: apply silently, a conditional takes effect only when its condition happens, do not arrange the scene to make it happen.
  - The reviewer gets the directions separately from the player's action scope: an act carrying one out is the player's own (not limited by the player-voice setting) only when its condition happened in the reply; narration that reveals or paraphrases them, or shows the character weighing them, is sent back (`ooc_leak`).
  - The message reader is told which parts are OOC: they are never read as the player character's actions, lines or intents (new statement kind `ooc_direction`); OOC suppression, time skips and config requests in them work as before. Time stated only in an OOC part does not move the clock.
  - Empty keyword = off. Directions last for one reply (including regenerations and swipes).
- Tests: OOC1–OOC5, e2e I15.

## 1.8.1 — 2026-10-23

- **One entry per matter in 世界已经接触你的.** Contacts about the same thing are grouped: the newest is shown, and the earlier ones fold underneath (更早 n 次). Each contact is still its own record, tied to the message it happened in, so swipes, edits and branches stay correct.
- **The same matter is filed under one scope.** Live: "追击欧莉安娜" was filed as a free storyline beside the event "使徒十字篇：追击欧莉安娜". A contact label that names exactly one pack event or arc (also without its storyline prefix), or an earlier contact's matter, is filed there. Contacts recorded before this release are grouped the same way in the panel.
- **Requests with no pack event:** the reviewer is told to file a follow-up, reminder or consequence of a recent contact with that contact (by its id), not under a new label. A free storyline ref an earlier contact already uses keeps that contact's matter and label, so differently worded follow-ups still land in one entry.
- Tests: NI-40.

## 1.8.0 — 2026-10-23

- **Declines are wishes; 强烈拒绝 makes one binding.** A refusal or deferral read from the player's messages is now a wish:
  - The GM is told to respect it and not to arrange for anyone to pull the player in; ordinary remarks, small talk and favours are fine.
  - World reactions still leave it out.
  - The reviewer no longer sends replies back over it. In debug mode its complaint shows as a note.

  The new 强烈拒绝 button next to an active refusal in 你的参与意愿 makes it binding, enforced as before. 取消强烈 makes it a wish again. Both are kept as the player's decisions, replayed with the chat like the others. An out-of-character stop (OOC) is always binding.
- **Help in the panel:** an ⓘ next to 你的参与意愿 explains wishes, 强烈拒绝 and out-of-character (OOC) instructions. The analysis model recognises those from how they are written, not from a fixed keyword; writing "OOC" makes them unmistakable. Each refusal is labelled 建议, 强烈拒绝 or 强制（OOC）.
- **Fix:** a free-text reviewer complaint that the reply writes the player character's lines or acts is dropped when the 「GM 可以替玩家角色……」 setting allows that kind. Live: the player character's dialogue was sent back this way. Acts the settings leave to the player are still sent back.
- Tests: NI-24 (now with 强烈拒绝), NI-24b, NI-24c, NI-24d; NI-16 updated.

## 1.7.1 — 2026-10-23

- **Fix: the player character's dialogue was sent back when a reply crossed offscreen events.** After judging events that happen offscreen during the reply, the reply is reviewed again, and that second review was run without the 「GM 可以替玩家角色……」 setting. Every line the GM wrote for the player was then rejected as "leaves to themselves (dialogue)". The setting is now passed there too, and the check can no longer run without it.
- **Reviewer, unsupported past events:** a character's everyday account of where someone else was or what they were doing recently ("she didn't come home last night", "she isn't answering her phone") counts as a new detail when no record or due event says otherwise. "Unsupported" is kept for a shared past with the player character and for notable events (fights, injuries, deaths, meetings, incidents) asserted without a record.
- **Reviewer, declined events:** an everyday favour or remark that does not ask the player to go to, do or join the declined thing (passing on a message, "if you happen to see her") is not pressure, even when it concerns people involved in it.
- Tests: PV7, PV8.

## 1.7.0 — 2026-10-23

- **Backup analysis connection.** A second connection profile, set under 分析用连接, takes over a single analysis task when the main connection:
  - blocks it with an error, such as a content filter;
  - refuses it, answering with no JSON at all;
  - or answers with nothing twice.

  The turn completes, and only the checks that were taken over are billed at the backup's price. Use case: official DeepSeek for analysis at its off-peak price, Venice as the backup for NSFW scenes, since analysis requests do not carry the preset's jailbreak.
- The backup has its own extra request parameters.
- Temporary trouble (busy, rate limits, gateway errors) is still retried on the main connection.
- The status bar shows "备用×n" when the backup was used; its tooltip and the debug report list which checks and why.
- Tests: BK1–BK3.

## 1.6.4 — 2026-10-22

- **叙事融入 tab:** the 允许再次接触 button under 你的参与意愿 no longer squeezes into a one-character column; buttons in the tab's lists keep their normal width.

## 1.6.3 — 2026-10-22

- **组织成员 in the timeline window.** A new button switches the timeline to a members view with two tables:
  - every organization's leader, members and status as they stand now in this game, so it follows what actually happened in play;
  - the pack's membership changes in time order, each with its state in this game (occurred, changed, overdue or upcoming).

  Upcoming changes are canon spoilers. Without 显示剧透 the view only says how many there are.
- **叙事融入 tab:** organization connections and affiliations show their current leader and members, as the GM sees them, e.g. "暗部SCHOOL: 敌对组织 (Persona) [首领 垣根帝督；成员 …]".
- Tests: LM7.

## 1.6.2 — 2026-10-22

- **Fix: the handler named in the Persona was dropped from "who knows you".** The Persona said "隶属: EMBER -> 云川芹亚 -> 贝积继敏" and "联络人: 云川芹亚". The model listed 云川芹亚 as a knower but labelled her "implied". Canon drops implied knowers who are known characters, so that the model cannot invent "a canon character knows your secret".
  - Now an implied knower who is a known character is kept when the profile has a Persona-stated relationship with that person in a chain-of-command role: handler, contact, liaison, superior, boss, 联络人, 上级, 上司, 负责人 and the like.
  - They know who the player is. Knowing the player's secrets still needs the Persona to say so.
  - Someone the Persona names for something else (a friend, a debtor) is still not made a knower on a guess.
  - The profile task is told that the handler or superior the Persona names counts as stated.
- Tests: NI-03c.

## 1.6.1 — 2026-10-22

- **Fix: the player character's dialogue was sent back although "说话" is ticked.** The reviewer's answer format showed `player_actions` without `category`. DeepSeek copied the format and left the kind out, and the gate treats an act without a kind as one the player keeps for themselves. In a live turn, two of the player character's lines were sent back, and the repair told the GM to leave them to the player.
  - The answer format now includes `category`.
  - When the kind is still missing and the quote is plainly a spoken line (“…”, 「…」, 『…』, "…" with at most a short attribution), it counts as dialogue.
  - Other acts without a kind are still left to the player.
- Tests: PV4–PV5.

## 1.6.0 — 2026-10-22

- **Reading the Persona uses your lorebooks.** When Canon reads the Persona, it also reads the entries of your active lorebooks for the names the Persona uses, as SillyTavern's own scan would find them. That covers global, character, chat and Persona lorebooks. It then takes up to 4 entries about the people and organizations those entries name. A Persona saying "Relation to SCHOOL: bad" is read together with the SCHOOL entry and its leader's entry.
  - Only this world counts: entries whose title or first key is a pack entity, and the other entries of the same lorebooks. Unrelated lorebooks, always-on entries and keys many entries share (暗部, also inside regex keys) are left out. The budget is 6,000 characters.
  - The model is told this is background for recognising names. It never makes anyone related to the player or aware of them.
  - The 叙事融入 tab lists the entries that were read. `CanonEngine.previewLore()` in the browser console shows what would be read now.
- **Organization membership as facts.** A pack can give organizations a `members` set (`entity_set`) and a `leader`. Events change them; see the authoring guide. The engine uses them:
  - Reading the Persona: organizations come with their leader and members.
  - The world's reaction: members of the organizations you belong to or are connected with count as your connections, so their events become your concern.
  - Event candidates: people are shown with their organizations, e.g. "垣根帝督 [kakine-teitoku, of 暗部SCHOOL]".
  - Organization connections show their current facts.
  - A `members` set is the whole list once it exists, also when emptied. A person's `affiliation` counts only for organizations without one. The dead are left out.
- **Lint:** warns when an event records a death but an organization's `members` set still lists that person.
- Tests: LM1–LM6.

## 1.5.2 — 2026-10-22

- **New setting: "Canon ignores Persona Library sections"** (off by default). Persona Library writes its core text plus the enabled Additional Sections into the Persona description. With this setting, Canon reads only the core text; the GM still gets everything. This is for things Canon does not need, such as incantations or style notes.
  - The core text is used only when the description still starts with it. If the Persona was edited in SillyTavern's own panel since, or a variant wraps the text, Canon reads the whole description. Variants that are appended are fine.
  - Switching the setting does not count as a changed Persona: a game read one way is recognised read the other way, so no "Persona differs" notice appears. Use 更新本局身份 to re-read a started game with the new setting.
  - The 叙事融入 tab says which text was read. Its old note, "Persona Library categories are not read", was wrong: enabled sections were always part of the description.
- Tests: PS1–PS3.

## 1.5.1 — 2026-10-22

- **Debug mode shows why drafts were sent back.** With 调试模式 on:
  - the timing tooltip in the status bar lists, for each rejected draft, the reviewer's reasons;
  - a 详情 button appears after every turn, not only failed ones. It opens the turn report: each attempt with its problems ("sent back" or "accepted"), the reviewer's non-blocking notes, the full text of every draft, resent calls, tokens, cost and step timings;
  - the Inspector's 调试 tab shows the same report at the top.

  Draft texts are kept in memory only, and only in debug mode; they are never saved with the chat. The saved report of a failed turn is unchanged.
- Tests: DR1–DR2.

## 1.5.0 — 2026-10-22

- **New setting: "GM 可以替玩家角色……" (what the GM may write for the player character).** It is a list of checkboxes:
  - dialogue;
  - reactions and inner thoughts;
  - small actions;
  - movement and leaving the scene;
  - items;
  - abilities, skills and magic;
  - combat;
  - decisions;
  - revealing secrets.

  By default dialogue, reactions and small actions are ticked. Until now the engine had a built-in rule, "do not supply new voluntary player actions, decisions, dialogue…". It made GMs refuse to speak for the player, and the reviewer sent drafts back for "塞拉菲娜接过果汁，拧开盖子喝了一口" or any line of the player character's dialogue, each costing a repair (30–100 s). Players who want the GM to voice their character got one-line player turns followed by walls of NPC dialogue.
  - The GM is told which kinds to write naturally, in character with the Persona, and which to leave to the player.
  - The reviewer gives each player-character act a kind. Only kinds that are not ticked, and that the player did not write, are sent back.
  - Acts the player wrote are always carried out.
  - A decision the GM voices is never recorded as the player's (decisions are read only from the player's own messages).
  - With nothing ticked, the old strict rule applies.
- Tests: PV1–PV3.

## 1.4.10 — 2026-10-22

From a failed live turn: a five-day skip (10/10 → 10/15) right after the player had joined the ITEM survivors' search for 芙兰达.

- **What the player took up in play is not pressure.** The reviewer flagged 滨面's "她会没事的吧" and even the player's own "有芙兰达的消息就告诉我" as pressure on her older "任务我照样不接". Contacts the player has answered in play now appear in the decisions as "taken up by the player in play: … continuing it with the people involved is their choice". The reviewer is told that a refusal of jobs covers being asked to do such jobs, by anyone. It does not cover someone's worry, grief or news, or a thing the player took up themselves.
- **The reviewer knows the canon events where a time jump lands.** Its list of open canon events stopped 12 hours after the clock before the jump, so "英法海底隧道炸了" (10/15 08:00–20:00, open when the scene landed on 10/15 afternoon) was called a contradiction. After a jump the list covers up to 12 hours after the landing time, nearest first.
- **The analysis looks ahead from where a jump lands.** Connections' events were looked for in the three days after the clock before the jump. When the 14 candidate events are trimmed, events under way, 关注 events and the player's connections' events are kept first; a long jump has many unrelated events in between.
- **Left-out review fields are asked for by name.** The review left out state_claims/player_actions/violations/hard_checks three times and failed the turn. The resend now names the missing fields and asks for the complete object with [] for empty lists, with a larger length budget. Lists that decide a check are still never assumed empty.
- Tests: NI-14c, F07; NI-27c extended.

## 1.4.9 — 2026-10-22

- **People met in play become connections.** The analysis looked days ahead only for events of people named in the Persona. Someone the player has dealt with in actual history (live: 滨面 and 泷壶, met on 10/10) did not bring their later events (暗部脱逃篇) into view until those were within 24 hours. People and organizations who share an actual occurrence with the player now count as connections too (the 12 most recent).
- Tests: NI-05b.

## 1.4.8 — 2026-10-22

- **A contact is answered once the player acts with the people behind it.** 1.4.7 relied on the extractor recording "accepted", and live it did not ("走吧，去找滨面" while walking with 绢旗 still left "not answered: do not press it" for the GM). Now a contact is also answered once actual history has a player action, after it, that involves its actors (called them back, went to them, acts together).
- Tests: NI-27c.

## 1.4.7 — 2026-10-22

- **Acting on a contact answers it.** Live: the player called 绢旗 back and went to meet her, yet the GM was still told "芙兰达失联与ITEM崩溃 — already offered, not answered: do not repeat or press it" in the middle of that very scene. Going along with a recent contact by the player's own act (calling back and arranging to meet, going where asked, doing what was asked) is now recorded as accepting that contact. It does not accept the faction or event behind it. Accepting any contact about a thing answers the later contacts about the same thing.
- **Answers to the player are not contacts.** Someone answering what the player character just asked or started (they called and were told where to come) is no longer recorded as the world reaching out.
- Tests: NI-27b.

## 1.4.6 — 2026-10-22

- **Fix: after a time jump, world reactions were judged from the time before it.** Which reaction can happen "soon" was measured from the clock before the player's jump. Live: the player slept from 23:15 until 08:00, and the news that became possible at 08:00 (绢旗 asking about 芙兰达) was not offered on that turn. It is now measured from where the jump lands.
- Tests: NI-14b.

## 1.4.5 — 2026-10-22

- **News of a settled event may reach the player.** Live: 芙兰达之死 was settled offscreen, and the suggestion that the player, her close friend, hears of it was dropped because a settled event accepted only the kind "consequence". News of what happened ("information") is now allowed too. Invitations or requests to take part in a settled event are still dropped.
- **A decision covers what its words cover.** The analysis and the reviewer are told that a refusal applies by its quoted words, whatever scope it was filed under. Live: after "这段时间暗部的任何任务我都不接", the analysis still proposed an ITEM member asking her for help for a night, because ITEM is neither of the declined factions (学园都市, CINDER).

## 1.4.4 — 2026-10-22

- **News of a consequence is not pressure.** Live: after the player refused all 暗部 work, the analysis offered a direct consequence: 绢旗 calls to say that 芙兰达, the player's close friend, was killed in the 暗部大战. The reviewer called it pulling the player back into the 暗部 line, and the repair dropped it. The reviewer now learns that the offered contact was already checked against the player's decisions. Delivering it as given is not pressure, including news brought by people from the declined side. Only asking the player to do or join the declined thing is.
- **Everyday favors between friends are not contacts.** Misaka asking to stay over during the fighting was recorded as a request about the 暗部大战 event (and would then be listed as "offered, not answered"). Contacts are now only reaching out about a story thing.

## 1.4.3 — 2026-10-22

- **An empty reply is asked for once more.** Live: the story model (DeepSeek official) returned about 3.9k output tokens and no text, and the turn failed with "the model returned an empty reply". A fresh reply that comes back empty is now requested once more (shown in the turn report). If it is empty again, the error gives the provider's finish reason, output and reasoning tokens and the limit, and says what to change (reasoning effort or max length; content filter; a preset or regex removing the reply).
- Tests: F06.

## 1.4.2 — 2026-10-22

- **Fix: Horae's date and clock time from different replies were joined.** Horae's latest state carries the date and the time forward separately. When a reply recorded only a date ("2020/10/9 (五) 上午"), the engine joined it with the previous evening's "21:30" and used "10/9 21:30" as the earliest end of the next reply. Live: a reply that ended at 18:00 was recorded as ending at 21:30. Date and time now come from the same reply. A time without a date keeps the last date; a date without a time gives no Horae time.
- Tests: HT1–HT3.

## 1.4.1 — 2026-10-22

Fixes from the first real-model run in the live Tavern (pack 1.1.8, Persona 塞拉菲娜).

- **A blanket refusal keeps its breadth.** "这段时间暗部的任何任务我都不接" was recorded as declining only the one event the latest message was about, because the extractor could choose a faction only among the player's own organizations. It now also sees who reached the player (with ids) and the organizations in nearby events, and a rule says scope follows the player's words: refusing a kind of work or everything from a sender is a faction decision (the sender, and the player's own organization when they refuse to work through it).
- **Ordinary acquaintances are not knowers.** The profile listed "常盘台同学 — knows the organization exists" for classmates who only see the public image. They are no longer listed (anyone not listed knows just the public identity), and the "exists" level now reads "knows the organization exists (not that the player is in it)".
- Tests: NI-20b.

## 1.4.0 — 2026-10-22

Narrative integration: the world reacts to the player, not only the player to the world (requirements document, with the user's decisions). Part of every chat bound from 1.4.0; older campaigns keep working without it.

- **The player is part of the world.** At the first turn the standard Persona is read once into a profile: who the player is, their organizations and places (original ones become runtime entities, the pack is untouched), abilities, resources, connections, and who knows what about them — that an organization exists, who the player is, or specific secrets. Knowers implied by the role (members, a handler, partners, rivals, close friends) are allowed so a secret identity can still be reached; a known character is never made the player's superior or a knower on a guess (only the Persona or actual play can establish that). A changed Persona is reported; 更新本局身份 applies it from the current position (older messages keep their identity), 保留本局身份 keeps the game's.
- **P0: the HARD planner knows the player.** It gets the same player context (identity, organizations, knowers, lasting state, recent history, decisions) instead of a bare name, and a plan made for an older player context is replanned. Campaigns without integration give it the Persona text.
- **The world reaches out.** A new analysis task, run in parallel with the planner and cached by everything it depends on, proposes how the world may contact the player now (invitation, request, information, probe, hostile act, consequence, encounter) from their identity, history and the events near them — no 关注 or naming of the event needed, and also with no HARD event pending. The controller checks every suggestion and the GM gets at most one, as an optional WORLD REACTION that is not history (a time skip never executes it; not using it is fine; none during an event under way except direct impacts).
- **The player's decisions are binding and replayable.** Declined, not now (until a stated time), OOC stop of a storyline, accepted, took part (a clear voluntary intervention re-engages that event without a declaration), one act only (rescuing one person accepts nothing more) — recorded from the player's own words or actions on their message. A refusal stops every way in: another person, channel, rumor, friend's plea or contrived threat; only harm with an actual recorded cause still reaches them. 关注, pack hooks, planner steps and the new task share this one policy; a newer refusal outweighs an older 关注. The reviewer records contacts that reached the player and reports pressure on a refused thing as its own violation (never filtered as HARD noise). Decisions and contacts live with their message variants: swipes, edits, deletions, branches and failed saves keep them consistent.
- **Panel**: Inspector tab 叙事融入 — what was read from the Persona and what the engine adjusted, the player's decisions with 允许再次接触, the contacts that reached them; pending suggestions only with spoilers.
- Fix: a model value in a field that is either null or one of a list of values was replaced by null before validation.
- Tests: NI suite (26), e2e NI01; legacy hook/关注 tests run on campaigns without integration.

## 1.3.74 — 2026-10-22

- **Events can list their cast: who is there from which time.** Live finding: people who arrive later in an event (湾内/泡浮 in 婚后光子遇袭, 上条/削板 at 才人工房) never turned up, and people already there were often left out. Before an event started, the GM only saw its opening; while it was under way, the original route was cut at 160 characters, before the late arrivals.
  - New optional pack field `cast` on an event: `{entity_id, at, role}` per person, at fixed story times inside the window. The linter checks the entity, that it is in `entity_ids`, that the time is inside the window, and that nobody is listed twice.
  - The GM sees the cast, as "there since" or "arrives" at each time, for events about to start, in their window, under way, and for HARD obligations. A rule says everyone whose time has come is there, and later ones turn up at their time whatever the player has done meanwhile. Only death or captivity in actual history keeps them away.
  - For an event under way, a closing line names who is present now (they take part in the scene) and who is still to come.
  - An event in its window that has a cast is now required context (no longer dropped for budget). The route of an event under way is shown in full.
  - Real-model check (local; 婚后 down at 11:05 and the player fights 马场): without a cast, 湾内/泡浮 appeared in 0 of 4 replies; with the cast, in 4 of 4.
- Tests CA1–CA5.

## 1.3.73 — 2026-10-21

- **The 20-minute cap no longer switches off for any time word.** Any "明天", "今晚", "上午", "午后" or "半天" in the dialogue counted as "the text mentions time", so the cap never applied and two walking scenes took +45 and +65 minutes (live: 14:50 → 16:40; one of them even said "十分钟"). Now:
  - a clock time ("13:51", "下午三点") or a time jump ("第二天", "到了傍晚", "天黑了", "两小时后" with 几/数, sleeping, "until morning", "hours pass") lifts the cap as before;
  - stated durations ("走了十分钟", "一个半小时", "twenty minutes") raise the cap by that much: +20 plus what the text states (not "两天前", not the colloquial "这半天");
  - words that only mention another time keep the cap at +20.
  - Replayed on the live replies: 14:50 → 15:10 → 15:40 instead of 15:35 → 16:40.
- Tests CK6–CK7.

## 1.3.72 — 2026-10-21

- **Cost for DeepSeek's official API.** DeepSeek returns token counts but no cost, so its calls showed $0.0000. A request to ST's DeepSeek source, or to a custom endpoint at api.deepseek.com, is now priced from DeepSeek's published rates (checked 2026-10-21): cache-hit input, cache-miss input and output per 1M tokens, deepseek-flash $0.006 / $0.30 / $1.20 and deepseek-v4-pro $0.044 / $1.32 / $3.96 at peak (01–04 and 06–10 UTC on weekdays), half off-peak. Chinese public holidays (off-peak) are not known, so they are priced at peak. Other providers are unchanged.
- Tests DS1–DS2.

## 1.3.71 — 2026-10-21

- **结束事件 / 强制完成 / 关联本局事件 no longer report success when nothing changes.** Their result is anchored after the last message, but replay stops at the first message it cannot accept, so while an earlier message was a stored conflict the result was saved and never applied (live finding: "事件已结束：已改变" four times, timeline unchanged — message 62 was still the door/district conflict fixed in 1.3.70). They now refuse and name the message the engine is stopped at.
- **重试 on a conflict re-checks the message.** A stored conflict used to be replayed as-is, so a conflict made by an older version stayed after the fix; Retry now drops it and the message is reviewed again by the current code.
- Tests RC1–RC2.

## 1.3.70 — 2026-10-21

- **A building's damage is no longer checked against its district.** Live finding: "整扇铁门从外面被炸开了" (the door of 食蜂's mansion, which is not in the registry) was filed by the reviewer as 第七学区.condition="受损" and rejected as contradicting the district's "受损（公园被火雨砸出坑）". Two fixes:
  - A free-text value with a detail added agrees with its base value ("受损" vs "受损（公园被火雨砸出坑）", "受损，大门被炸开"); a different base ("毁坏") still contradicts.
  - A claim about a place's state is only checked when the reply mentions that place (its name, an alias, or a word of its name such as "the market"); otherwise it is ignored with a warning. The reviewer is also told not to file a building, room, door or object that is not in the registry on its district or city.
- Tests PC1–PC4.

## 1.3.69 — 2026-10-21

- **The story clock no longer runs ahead during continuous scenes.** The reviewer's time rule pushed every reply forward ("a longer conversation 10-30 minutes", "do not keep lo at current_time"), and its earliest end is what the clock commits, so short replies got 20–40 minutes each (live: 12:10 → 14:43 over 11 replies of about an hour of story; a player message stating "13点51分…大概2分钟" still ended at 14:13). An overestimate is permanent while an underestimate is corrected by the Horae floor next turn, so:
  - lo is now the MINIMUM the shown events need, adding up everything in order: dialogue as long as saying it (a dozen lines of small talk 1–2 min), an action beat under a minute, a fight a few minutes, movement by distance, waiting as long as what fills it, activity "until dark" ends at that part of the day. Unstated filler goes into hi. An explicit time or duration in the player's message (not only the reply) anchors the end.
  - A reply where neither it nor the player's message mentions time advances the clock at most 20 minutes.
  - Checked against the real analysis model (DeepSeek V4 Flash) on 12 everyday situations (nod, small talk, talk+fight+chase, walk, bus wait, lunch, train, study until dark, sleep, explicit skip, player-stated time): 24/24 within common-sense ranges (old rule: small talk +5–10, now +3–5; a nod +1).
- Tests CK1–CK5; unit and e2e scenarios that jumped the clock without any time words now state their time.

## 1.3.68 — 2026-10-21

- **canon-lint flags dependent events whose windows overlap.** An event that depends on another — a precondition "occurred", or an enables/precedes link — should start when its prerequisite is over; otherwise it can show as under way (or be settled) before its premise exists (live finding: 美琴追查10032号 07:00–12:00 and 婚后光子遇袭, which needs 美琴's request, 10:00–14:00). Review warning, one per pair, saying whether the dependent can even begin or end before its prerequisite. Events without a dependency may overlap freely; events that run in parallel should be linked as "related". On the Toaru pack 1.1.4 it found 44 pairs (1.1.5 fixes them).
- Test DP1. Authoring guide §10 lists the new review warning.

## 1.3.67 — 2026-10-21

- **One bad effect no longer voids an offscreen judgement.** 结束事件 failed with "The analysis model could not conclude this event": reproduced on the live campaign with the real analysis model (DeepSeek V4 Flash), the judgement itself was right (changed) but one of its effects named "nana" — a character created in play, whose id is rt.entity.… — and the whole judgement was thrown away. Effects now resolve an entity given by name (pack entities and characters created in play); an effect that still does not fit (unknown entity, wrong value type that cannot be converted, a value outside the allowed list) is dropped on its own. Text booleans/numbers are converted ("true" → true). This applies to every offscreen judgement, including when a window closes.
- A list-shaped task answered with the bare item or a bare array (the model returned one adjudication object instead of {"adjudications":[…]}, three resends) is wrapped instead of resent.
- Test CE3; the live reproduction concluded the failing event 3 times out of 3 afterwards.

## 1.3.66 — 2026-10-21

- **结束事件 (conclude event).** A canon event that is under way, open, or past its window without a result can be concluded on request: the same model judgement as when its window closes — from what actually happened in the story, with the beats already shown under way and recent play with its characters as evidence, and the note that the player says it has ended — records it as occurred, changed or did not happen. Unlike 强制完成 it does not apply the original route. If the model finds the event still going on, nothing is recorded and the toast says so. Recorded like 强制完成 (anchored after the latest message) and undone with 撤销结束.
- Tests CE1–CE2; e2e CE01.

## 1.3.65 — 2026-10-20

- **A change the reply shows is no longer rejected as a contradiction.** The reviewer sometimes files a change that happens in the reply (a robot dog is hit, collapses and smokes) as a presupposition ("the text assumes it was already damaged"); the check then found it contradicting the earlier "完好", sent the correct reply back for repair, and the turn failed after 3 attempts (live finding). When a claim conflicts with the earlier state and an event of the same reply involves that entity, it is now taken as that event's result (noted in the turn report); coming back to life (alive false → true) is still a contradiction. The reviewer is also told that a change the reply shows is a transition, not a state claim.
- **A boolean or number written as text is compared as such.** "马场芳郎.alive = \"true\", but the actual state is true" was reported as a contradiction; claimed values are now read in the predicate's type (also when revalidating after edits).
- Tests CL1–CL3.

## 1.3.64 — 2026-10-20

- **The timeline's "现在" and the GM's current time follow Horae when the reviewer misjudged the last reply.** A reply that jumped from 22:10 to "12:10" the next day was recorded as 00:10 (a 12-hour mix-up); Horae read it as 12:10. Canon only took Horae's time as the floor of the *next* reply's end, so until then the timeline's now line — and the GM's context for the next reply — sat 12 hours behind (live finding). Both now use Horae's time for the latest reply when Horae is fresh and ahead of the engine clock by at most 3 days (the same rule as the floor). The reviewer is also told explicitly that times are minutes after midnight on a 24-hour clock (noon / 中午12点 = 720).
- Test H05.

## 1.3.63 — 2026-10-20

- **What the turn cost, as the provider reports it.** After the token count the status line shows the turn's cost (`消耗 97,269 Token · $0.0352`), read from the responses Canon Engine already receives — Venice's `cost.usd` (and `cost.diem` when paying with DIEM, shown separately), unlid's `unlid.cost_usd`, OpenRouter's `usage.cost` — so it is the real charge including cache discounts, with no price table. The hover splits it into story model and analysis model; calls that reported no cost are counted and marked with "+". Also in the failed-turn report. Providers that report no cost show none (said so in the hover).
- Tests CO1–CO2; e2e L07 (the mock provider now reports a cost like Venice).

## 1.3.62 — 2026-10-19

- **The planner may plan the steps leading up to a HARD event.** A plan step that served a HARD event was rejected whenever it set a value different from that event's final outcome, even before the event: the steps toward 御坂10032号被秘密带走 had 10032 "在气球猎手比赛场地" and were refused as "contradicting HARD misaka-10032-abduction's required outcome 被秘密带离并藏匿" (live finding; the pack is consistent — those were the planner's own intermediate steps). The HARD event sets its outcome when it happens, so a step now conflicts only when it spans the event's deadline, whether or not it serves it.
- Planner test extended.

## 1.3.61 — 2026-10-19

- **A card greeting that is a setup instruction no longer leaves a conflict at binding.** The opening message of some cards tells the GM how to start ("当前世界设定…已载入。用户可以直接行动…") instead of being a scene; binding examined it like a story reply, the reviewer complained that it is "a meta-instruction prompt, not a story reply", and the complaint became an unresolved conflict on message #0 (live finding). A message already in the chat cannot be repaired, so for retained messages the reviewer's decision is what counts: complaints about a message it keeps (retain) are notes; a real contradiction is still a "conflict". The reviewer is also told that non-story text (OOC instructions, setup notes, rules, menus) establishes nothing and draws no complaints.
- Test GR1.

## 1.3.60 — 2026-10-19

- **关联本局事件 (link story events to a canon event).** When a canon event happened in the story but the reviewer did not recognise it (live: 上官鹭 beat 马场 herself, filed as ordinary beats, while 婚后光子遇袭与马场芳郎落败 stayed unsettled), open it in the timeline, tick the story events it consists of (the ones from a day before to a day after its window), and choose "结果与原作相同（已发生）" — recorded as occurred, the original outcome applied — or "结果不同（已改变）" — what the story established stands. The canon box is linked to those story events (causal links), the record is manual like 强制完成 (it overrides an earlier offscreen result) and "撤销关联" undoes it. No model call.
- Test LK1; e2e LK01.

## 1.3.59 — 2026-10-19

- **Events whose window closes during a reply are always settled.** A turn settles the canon events its time advance passes, then reviews the reply again with those results; when that second review placed the reply's end later, the events whose windows closed in the extra time were skipped (live finding: the first review ended before 14:00, the second at 14:30, and 婚后光子遇袭与马场芳郎落败, due 14:00, showed 时间已过但未判定). The extra interval is now settled too, and reviewed again (up to 3 rounds).
- When an event's original preconditions are unknown (e.g. an upstream event happened differently), the offscreen judgement now also sees what actual play did with its characters, as it already did when they were satisfied — so a fight the player already won is not judged as if it never happened.
- An event past its window without a result reads "时间已过，下次时间推进时结算" (it is settled from actual play at the next story-time advance).
- Test AJ1.

## 1.3.58 — 2026-10-19

- **A stream that goes silent is given up after 5 minutes instead of waiting for the reply timeout.** Since 1.3.48 Canon streams its own requests to custom endpoints. A stream that stops sending without closing was waited on until the reply timeout (live: 33 minutes with no reply and no error at a 2000 s timeout). Any bytes — tokens, thinking, keep-alive comments — reset the timer, so a model that is thinking is never cut off; 5 minutes of total silence (before the reply starts or in the middle of it) ends the request with "the provider sent nothing for 300s …; the connection stalled". The stalled request is not re-sent unstreamed. Retry works as usual.
- Test SR05; e2e ST01–ST02 (section S21; the mock provider can now stall a stream).

## 1.3.57 — 2026-10-19

- **Time jumps the player asks for are read before the reply is written.** The player-message reader already recognised time skips ("睡到明天早上", "三小时后") but only passed them on as a note; it now gives their target time (a typical hour when only a part of day is said: morning 07:00, evening 18:00, …), and "CANON EVENTS ABOUT TO START" then covers everything starting before the jump ends, not just the next 2 hours (up to 10 events). The GM is told to reflect the ones the player character would witness, be woken by or hear about, leave the rest out of sight, and keep the jump the player asked for instead of cutting it short or stretching it. A target in the past or more than 7 days ahead is ignored.
- Tests TJ1–TJ2; e2e TJ01.

## 1.3.56 — 2026-10-19

- **The GM is told which canon events are about to start.** A reply's end time is only decided after it is written (by the review, with Horae's time as the floor), so a reply could carry the story from 07:59 to 08:01 past the start of an event the GM never heard of — it only appeared in the optional 24-hour background ("do not steer toward these"). Each reply now gets a required "CANON EVENTS ABOUT TO START" section: non-HARD events starting within 2 hours of story time, with their start time ("in 30 min") and starting situation, and the rule that if the reply's time reaches a start the event begins then (shown where the player character is or would notice, otherwise out of sight), and that time is never hurried or delayed to reach or avoid it. HARD events were already listed as obligations. Not repeated in the background list.
- Test OG5.

## 1.3.55 — 2026-10-19

- **The GM is reminded of canon events under way.** Every reply while an event is under way gets a required "CANON EVENTS UNDER WAY" section — the event, its beats so far and the original route as reference only — whether or not the latest messages name it (before, it reached the GM only when the text mentioned it, or in the optional in-window list that called it "not happened yet"). It is left out of the in-window list, and disappears when the event ends (or a day past its window, when offscreen catch-up settles it).
- Test OG4. GM integration rules: the new context section.

## 1.3.54 — 2026-10-19

- **Canon events under way are not judged yet.** The reviewer had to file a canonical event as "occurred" or "diverged" the moment a reply showed it, so an event that had only started was recorded as 已改变 (live finding: 婚后光子遇袭与马场芳郎落败 marked changed when 上官鹭 had just charged the mechanical dog and 马场 was not yet beaten). It now has a third choice, "ongoing": the beat is recorded and linked to the event, the event keeps no result, the timeline shows it as 进行中 with the beats so far, the GM context says it is under way, and the next review sees those beats and judges the event in the reply where it ends. Offscreen catch-up leaves an event under way alone unless the story leaves it hanging for a day past its window.
- **重新分析** on events marked 已发生 / 已改变 (timeline, two clicks): the reply that recorded the result is examined again with the current rules; later replies are revalidated as after an edit. Not offered for the starting history or a 强制完成.
- Tests OG1–OG3, RA1–RA2; e2e RA01–RA02 (section S20).

## 1.3.53 — 2026-10-19

- On a plain-http address, the note under 回复完成时提醒 now shows the Chrome page (`chrome://flags/#unsafely-treat-insecure-origin-as-secure`) and this SillyTavern address on their own lines, each with a 复制 button, and says what to do there (add the address, Enabled, relaunch). Web pages cannot open chrome:// pages, so copying is the shortest route.
- e2e N04.

## 1.3.52 — 2026-10-18

- **Alert when a reply is ready** (Canon settings → 模型与回复, on by default): when a turn ends while the tab is in the background, a system notification ("Canon：回复完成 · 回复 N字 · 用时 …", or "回合失败" with the reason), "✓ 回复完成" in front of the tab title until you come back, and optionally a short chime. For slow reasoning models (live: 5-minute turns). Browsers allow system notifications only on https or localhost; on a LAN http address the settings say so and the title mark and chime still work. Cancelled turns are not announced.
- e2e N01–N03.

## 1.3.51 — 2026-10-18

- A reply that runs past the reply timeout now says so: "the story model did not finish the reply within 300s (the reply timeout, draftTimeoutMs = 300000)", with the two fixes (lower the story model's reasoning effort, or raise "Reply timeout (ms)" in the advanced settings) and a note that the provider may still bill what it generated (live finding: GLM 5.3 Flash at reasoning_effort high took 303s on one turn and passed the 300s limit on the next; the report only said "model request timed out after 300s").
- Test DT1.

## 1.3.50 — 2026-10-18

- **canon-lint finds temporary conditions nothing ends.** A fact holds until an event changes it, so an injury, a hospital stay or a whereabouts that no later event ends stays true for the rest of the timeline (live finding: 白井黑子 was still "被结标重伤（住院）" when canon has her fighting 警策看取 six days later; the GM spent its thinking reconciling the two every time she appeared, and the reviewer could flag the reply). Pack authors mark such predicates `"transient": true` (optional; existing packs are unchanged) and list settled values (healed, back home, a lasting disability) in `settled_values`; the lint then warns when an event sets one, no later event ever ends it, and the character takes part in later events. On the Toaru pack 1.1.2 it found 13 such conditions.
- Pack schema: optional predicate fields `transient` and `settled_values` (validated against the predicate type). Authoring guide §6 explains them, and why a recovered value is better than `unset` (an absent fact is UNKNOWN, not healthy).
- Test TC01.

## 1.3.49 — 2026-10-18

- The status line no longer shows the previous turn's error while a new turn is running (live finding: "生成中" next to the last turn's "Provider failure: Gateway Timeout", although the new turn was fine and only slow). The error is still shown when the turn fails, and after it until a turn succeeds.
- e2e P06.

## 1.3.48 — 2026-10-18

- **No more "Gateway Timeout" with slow models on custom endpoints:** Canon's draft and analysis requests used to go to the provider unstreamed, so the connection stayed silent until the whole reply (including the model's thinking) was finished, and provider gateways closed it after about 90 seconds (live finding: GLM 5.3 Flash with `reasoning_effort: high` behind a custom endpoint failed with "Provider failure: Gateway Timeout" after 1m32s, while ST's API check — a tiny request — worked). With a custom (OpenAI-compatible) connection they are now streamed to the provider and folded back into one ordinary reply before SillyTavern sees it. Nothing changes in the chat: the draft is still private and appears only after review. The usage chunk is requested (`stream_options.include_usage`) so the token readout keeps working; a provider that refuses the streamed request (4xx) gets the request as before. Other connection types are unchanged.
- Tests SR01–SR04, e2e I09 (updated), I14.

## 1.3.47 — 2026-10-18

- The token readout's hover now splits the total into the story model (drafts and repairs) and the analysis model, since the two usually differ a lot in price. Also in the failed-turn report.
- e2e L06.

## 1.3.46 — 2026-10-18

- **Tokens per turn in the status line:** after the reply length, "消耗 N Token" shows the tokens the provider reported for all of Canon Engine's requests in the turn — story draft, repairs and every analysis call (hover: input / output / number of calls). Other extensions' requests (Horae, Summaryception, …) are not counted. Calls whose response carries no usage are left out and marked with "+". Also in the failed-turn report.
- Tests TK1, e2e L05.

## 1.3.45 — 2026-10-18

- **整理本局事件 (Tidy my events):** a button at the top of the timeline. The analysis model groups your 本局事件 into episodes (consecutive beats of one storyline), one box each with a title and a short summary (live finding: 112 events in two story days drew 40+ purple boxes even with scene grouping on). Display only — history, causes and the GM context are untouched. The engine checks the model's groups (known events only, each once, consecutive in time); anything else stays as it was. The model sees short aliases (e1, e2, …), not occurrence ids. Groups shrink when edits remove their events and disappear below two; events added later show normally until you press the button again; **还原** removes the grouping.
- **Smaller analysis calls (measured on the live campaign):** the registry sent to extraction, discovery and review now lists the entities relevant to the text — those it names, the scene, recent events, the active plan and near HARD outcomes — instead of the whole cast: 259 → 26 entities, about 10.7k → 1.1k characters in each of three calls per turn. Other entities can still be given by exact name (the gate resolves names; a "new" entity with a known name maps to the existing one).
- **The reviewer's copy of the context** no longer repeats what it gets as separate inputs (player input, due HARD events, canon events now) or the GM-only background (canon routes, where others stand, participation hints).
- **Causal history is followed 2 steps back** (3 for an event the text names) instead of to the start of play, so retrieval stops growing with campaign length; nearest causes first.
- README/guide: realistic context sizes, and why SillyTavern's token counter overstates them (double-counted in-chat injections; an OpenAI tokenizer for unrecognised model names — about 1.6× for Chinese with a Qwen model).
- Tests D01–D03, B04, B05.

## 1.3.44 — 2026-10-18

- **The GM context no longer grows with every turn (live finding: a turn failed at 65k characters):** each history record listed *every* later change to the facts it had set, each with its full summary. A fact that changes almost every turn — the player character's location — dragged its whole movement log into every record that had once set it (4,000 characters on one record). A record now shows only the latest change per fact, with a count of the earlier ones; the current values are in the entity-state section anyway. On the live campaign the history section went from 28.4k to 17.7k characters (whole packet 46k → 36k). The compact form also shortens the summaries inside later changes.
- **A repair no longer fails the turn on the context budget:** the repair draft gets the context plus everything the rejected draft mentioned; when that no longer fits, the repair now uses the context that fitted for the first draft (the review's facts still go into the repair instruction) instead of stopping the turn. Shown under small automatic fixes.
- **Scene entities no longer snowball (live finding: 40 "scene" entities every turn):** after each reply the engine stored as its scene everything the review had looked up (causal and parent pulls, and the previous scene) — and that list seeded the next turn's retrieval, which looked up all of it again. Nothing ever dropped out; the list sat at its cap of 40 and pulled every entity's state and causal history into each packet. A reply now stores the reviewer's scene plus what the reply itself names (at most 24), and the draft's review is seeded with the scene, not with every entity in the draft's context.
- **Repetition removed from the GM context:** the per-entity "UNKNOWN: condition, injury, status, …" lines (the same predicate names for every entity) and "No other supported change through …" are now stated once in the section header; a fact's support note is left out when its record is already in ACTUAL HISTORY (it always is when it has an occurrence); KNOWLEDGE BOUNDARIES no longer repeats every restricted record — each record already carries its visibility and knowers; "retrieved because" (an audit label) stays in the coverage manifest. On the live campaign, with the same 40 entities: 46.4k → 23.9k characters (entity state 12.2k → 3.9k, knowledge boundaries 3.0k → 0.3k); fewer entities from the scene fix come on top of that.
- **Registry sent to extract/discover/review as one line per entity** (`id | name | aliases | kind`) instead of JSON objects: 17.4k → 9.8k characters on the Toaru pack, in three or more calls per turn.
- A claim the reviewer labels `kind: "plan"` (an appointment or intention such as "明天早上七点，楼下") is kept as a plan claim instead of being dropped; the prompt says plans are an assertion, not a kind.
- One broken field is fixed and reported once (it was listed once per schema error — four lines for one `time` field).
- Tests B01-B03, T02, W04 (latest change only), W02 updated, a plan-kind enum test; e2e W12 checks the boundary on the record itself.

## 1.3.43 — 2026-10-18

- Docs brought up to date: README, Chinese user guide, compatibility record, architecture, runtime schemas, GM integration rules, acceptance tests, test report and the authoring guide (now including objective fact values, causality/classification, one-beat-per-event and linking rules). No more "v1" wording; the README points to the Chinese guide in Chinese.
- UI and messages no longer say "v1" / "第一版" (group chats: 暂不支持).
- Test fix: the UI story session's scripted impact reply matched an input format that changed in 1.3.30, so the banner checks failed; 12/12 again.

## 1.3.42 — 2026-10-18

- **Scene boxes no longer swallow an afternoon (live finding):** one 本局事件 box held seven beats from leaving a restaurant, a car ride and arriving at Judgment 177 to a raid there (13:00-16:45). A box now holds at most 4 beats within 90 minutes in one place; the reviewer is told that leaving a building, a vehicle ride, arriving elsewhere or a gap over ~30 minutes starts a new box, and the engine enforces the limits even if the reviewer says "continues". Existing over-long boxes are shown split by the same limits.
- **Canon events the player takes part in are recognised:** the reviewer now always gets the non-HARD canon events whose window is open around the scene (canon_events_now) and records a depicted one with its id — "occurred" if its result holds, "diverged" if not — instead of filing it as an ordinary scene beat (the raid on 177 had been filed as a player scene).
- Tests BL1-BL3.

## 1.3.41 — 2026-10-18

- **Happened differently counts as "it happened, judge the rest":** an event that depends on another event having happened (`occurred`) is no longer cancelled automatically when that event happened differently (diverged); whether it still follows, and how, is decided by the model from what actually happened (the adjudicator gets the actual account of the changed prerequisite).
- **Settling SOFT/FREE events after actual play involved their people:** when an event's window closes and its preconditions hold, it used to be recorded along its original route without a model call, even if the story had just changed what its characters know or do (e.g. 美琴 already knowing where 10032 is). Now, if actual play involved the event's people since 2 days before its window, the model judges it from that play (as written, happened differently, or not at all), falling back to the original route if it cannot. Events untouched by play still settle with no model call.
- Tests PA1-PA2; C02 updated.

## 1.3.40 — 2026-10-17

- 关注 is cancelled automatically once the event is settled (happened, happened differently or did not happen) or its window has passed. Test FO4.

## 1.3.39 — 2026-10-17

- **关注 (focus):** SOFT/FREE events that have not happened yet get a ☆ 关注 button in 本局历史 (focused events show ★). From 24 hours before a focused event's window until it ends (while it can still happen), the GM is asked to give the player character natural in-world chances to be present or involved when it starts — an invitation, news, an errand or a chance meeting — without forcing its course or result, acting for the player, or ignoring a decline. When the planner runs for HARD anchors it may add up to 2 non-binding steps that create such a chance (no extra model calls).
- Tests FO1-FO3; graph buttons (关注, 强制完成, 撤销) checked in a real browser.

## 1.3.38 — 2026-10-17

- **Story time follows Horae (live finding):** the clock only moved when a reply stated a time ("两小时后", "傍晚"), because the reviewer was told not to invent minutes; Horae, which estimates time every turn, ran hours ahead. Now, with Horae installed and up to date, each new reply starts no earlier than Horae's story time at the end of the previous reply (new setting 故事时间跟随 Horae, default on; ignored for swipes/regenerations/continuations, when Horae is busy or stale, without a calendar date, when Horae is behind, or more than 3 days ahead).
- The reviewer now estimates how long each reply realistically takes (a short exchange minutes, a meal 30-60 minutes, travel by distance) instead of keeping the time unchanged when no time is stated; explicit times in the text still win.
- Tests H01-H03.

## 1.3.37 — 2026-10-17

- Turn timing tooltip: small automatic fixes (a malformed field set to empty, the rest of the model output kept, no extra call) are listed in their own section, grouped by kind with a count (e.g. `evaluate: set occurrences/#/time to null … ×5`), and marked as safe to ignore. Resent outputs and dropped items stay under model output problems.
- Test T01.

## 1.3.36 — 2026-10-17

- Fix (live finding): a reply was rejected because it moved a character whose location a far-future HARD event later requires (上条 outside a restaurant on 9/19 vs. 新入生 on 10/31 requiring him in 学园都市). A reply now pre-empts a HARD event only when it establishes that event's exact required value, as a change, while the event is near (one of the next two pending HARD events, or within 2 days). Other values of the same fact are ordinary story.
- Fix: planner steps may set an intermediate state before an anchor's deadline (e.g. 木原幻生 deceived before his plan fails); only a step serving the anchor or still running at its deadline can contradict its outcome. A planner that forgets to list an anchor in protected_anchor_ids is corrected instead of rejected.
- Tests C17g and an intermediate-state plan check.

## 1.3.35 — 2026-10-17

- **强制完成 (force complete):** clicking a canon event in 本局历史 shows a red button under its description (click twice to confirm). The event is recorded as happened along its original route, with its effects and HARD outcomes; later events that depend on it see it as happened, and the plan is rechecked on the next turn. Forced events show 撤销强制完成 to undo it. The record is kept with the chat and replayed after the message that was last when you pressed it.
- **Where other characters stand:** the GM gets, as background only, the starting situation (起因) of non-HARD original events of the next 24 hours, i.e. what those characters know, want and are doing now, so nobody notices or pursues something earlier than they would. It is explicitly not a list of things that must happen, and the GM is told not to steer toward them. The planner gets the same list so its HARD steps do not make anyone act on knowledge they would not have yet, and prefers routes out of public view when a HARD outcome is secret.
- Unit tests F01–F04, U01–U02.

## 1.3.4 — 2026-10-15

- **Turn timings:** after each turn the status bar shows how long each step took (e.g. `上一回合 1m12s：生成回复 48s · 核对一致性 12s · …`), sorted by time; catch-up examination of older messages is reported separately.
- **Public clock API for other extensions:** `window.CanonEngine.api.getClock()` returns `{ active, packId, tick, tickHi, precision, day, minute, date: "YYYY/MM/DD"|null, time: "HH:MM", weekday, label }`, and a `canon-engine:clock` event fires on `document` whenever it changes. Read-only.
- Fix: an idle status bar no longer shows a stale Cancel button.
- Integration section S12 (K01–K04).

## 1.3.3 — 2026-10-15

- Analysis output budget scales with the analyzed text (extract/discover/review: 4k–16k tokens) instead of a fixed 4096, so long GM replies are not cut off mid-JSON.
- A reply cut off at the length limit is retried with a doubled budget and a brevity request (previously retried at the same budget).
- "No parseable JSON" errors include the reply length, whether it was cut off, and its last characters.

## 1.3.2 — 2026-10-15

- **Extra request parameters for analysis** (`taskExtraBody`, YAML): ST builds profile requests from the active chat settings plus the profile's preset, so a profile's "Include Body Parameters" (e.g. Venice `disable_thinking`) could silently come from the story connection instead. The engine now sends these parameters itself with every analysis request (P05).
- Saved old default `taskTimeoutMs` 180 s is upgraded to 300 s (now a per-call limit).
- Timeout errors name the connection and model that was used.

## 1.3.1 — 2026-10-15

- Timeouts apply to **each model call** (`taskTimeoutMs`) instead of a whole check with all its retries, and an expired call is really aborted (profile requests via their signal, `generateRaw` via ST's stop event), so a hung request no longer blocks the calls queued behind it. Planner and offscreen adjudication calls now have a timeout too.
- Progress in the status bar: which message a reconcile is examining (`Examining message 3/12 (GM) · checking consistency`) and the current step during planning/validation.
- Background reconciles (chat load, edits) can be cancelled from the status bar.
- Integration section S11 (T01–T04).

## 1.3.0 — 2026-10-15

- **Analysis connection:** internal analysis tasks can use a separate SillyTavern Connection Profile (fast/cheap model) while the GM's story replies stay on the chat's connection. Uses ST's `ConnectionManagerRequestService`; temperature override applies to the profile request; a missing profile stops the turn with an actionable error. Integration section S10 (P01–P04).
- Attachments read via `extra.files` (no deprecated-getter console trace).

## 1.2.0 — 2026-10-15

First live-model testing (Venice; see docs/TEST_REPORT.md). Fixes for real-model behavior:
- Prompt SHAPEs list every enum's allowed values (generated from the runtime schemas); retry feedback names the offending value and the allowed ones.
- Structured-output repair: case/synonym enum slips, scalars in nullable-object fields, free-text items in `intended_effects`, extra nested fields (unknown top-level fields are still rejected).
- No false conflicts: free-text predicate values are never compared deterministically; "unsupported" blocks only claims about past events/causes; the reviewer is told that preparations for a future event do not mean it started.
- Discover skips scenery no record could contradict (3× smaller outputs on real models).
- Planner: steps only for near-horizon anchors (max 8); an invalid/truncated plan no longer blocks the reply (provider failures remain operational errors).
- Internal tasks run at temperature ≤ `taskTemperature` (default 0.2) without changing the story temperature; task timeout 300 s.

## 1.1.4 — 2026-10-14

- Enabling requires an open chat; with no chat open the drawer says so and nothing is written to SillyTavern's placeholder metadata.
- Empty model replies ("No message generated": reasoning models exhausting the budget, content filters) are retried with a doubled response budget (up to 16k, 3 tries) and then reported with likely causes.

## 1.1.3 — 2026-10-14

- Save failures now report the cause: the HTTP status of SillyTavern's save request (e.g. 413 from a reverse proxy, integrity conflict, expired session), skipped saves, and what the server returned on read-back, with a matching hint.
- Saves retry with growing back-off (~10 s) when SillyTavern skips a save because another save is still running.
- Binding wizard: the day-0 field is labelled as the pack's calendar anchor and asks for confirmation when changed.

## 1.1.2 — 2026-10-14

- Binding wizard pre-fills the day-0 display date from the pack's `calendar.origin_label` (when it contains a date) and defaults the start to day 0 08:00 instead of the coverage start; event and start labels use calendar dates.

## 1.1.1 — 2026-10-14

- Fix: choosing a file after clicking **为此对话启用** did nothing in a real browser (the drawer re-rendered while the file dialog was open and detached the file input). The input now lives outside the re-rendered drawer; the UI test drives the real click → file dialog path.
- Pack library: valid imported packs are saved to the ST user files folder and can be chosen from a list for new chats (enable) or bound chats (update).

## 1.1.0 — 2026-10-14

- History graph panel (top-bar button): canonical pack graph and the current playthrough's actual history (statuses, runtime events, actual causal links), time-ordered swim lanes, pan/zoom, search, arc filter, details pane; future events hidden unless spoilers are enabled.

## 1.0.1 — 2026-10-14

- Refuse drafts whose final prompt lost the engine context (ST trims injections that exceed the context size) with an actionable capacity error.
- Operational errors now persist across rebuilds until Retry or a successful turn.
- Wizard accepts a calendar start date (`YYYY-MM-DD HH:MM`) relative to the day-0 display date.
- Context packet shows history/state dates in calendar form when a day-0 date is bound; Chinese packs get Chinese auto-generated account text.

## 1.0.0 — 2026-10-14

First implementation of the Canon Engine v1 handoff (revision 1.1, pack schema 1.0.0).

- Pack loading: JSON Schema 2020-12 (precompiled, no runtime code generation) + full semantic lint; World Info files rejected with a specific error; `dist/canon-lint.mjs` CLI for authors.
- Deterministic core: relative-day ticks with uncertainty, pure idempotent reducer (occurrences separate from fluents, UNKNOWN for missing facts), crossed-interval scheduling, default adjudication, bootstrap through the start point.
- Actual-history retrieval by causality OR mention, independent entity/scene state with containment, whole-draft discovery with a deterministic floor, fresh lookup for the evaluator and every repair, content-bound coverage manifests.
- Deterministic gate: evidence quotes, typed references, time, HARD invariants (exact outcomes, bounds, no pre-set outcome facts, crossed deadlines), player agency, checkpoint-correct state claims, self-validating changes, leakage of engine labels, plan enactment.
- Planner with forced-convergence control, offscreen adjudicator, impact assessment, spoiler-free major-deviation banners.
- Source reconciliation for edits/deletions of both roles at any position, swipes, regenerate, continue, branches, renames, reload, backup import; retained-suffix conflicts preserved and located; request fences on every model result.
- ST adapter for 1.19.0: managed private generation (interceptor + quiet draft + native `saveReply`), isolated internal tasks, prompt-scoped engine context, journaled commits, verified serialized saves; Horae read-only freshness barrier, supported re-analysis and stale-memory exclusion; single-writer tab lock; group-chat guard.
- UI: status bar, settings drawer, binding wizard, inspector with spoiler toggle and debug views, conflict markers, Chinese/English.
- Tests: 110 unit/acceptance tests; 59-check real ST/Horae integration suite; 10-check UI-only story session.
