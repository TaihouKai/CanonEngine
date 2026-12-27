// 约定 (what people undertake for a later time): the module's public face. The rest of the core uses it only through
// this file (scripts/check-boundary.mjs); the module never reaches into the engine, the gate or the UI.
//   review  — arrangements a reply makes, moves or calls off, read by the reviewer and taken by code as
//             consequences of the ledger; the arrangements that stand; whether one with a player character took
//             place (its people together in its time) or its time ran out (decided by code)
//   turn    — what the GM is told of the arrangements of the people in a scene
//   panel   — a panel's view of what stands, and the player's correction (take one away)
//   prompts — the review's part of the evaluate prompt
// An arrangement is nothing new in the ledger: a consequence someone is to do (by), with whom and where (to), from
// when to when (comes, lapses). The days of the world's people keep to it (kernel arrange), and time stops at one
// that is with a player character (runtime/advance.ts).
export { answersIntoReview, arrangedTimes, arrangementsForReview, arrangementsNow, exclusive, freeByRuling, gateArrangements, missedFor, missedId, missedRecords, notComing, proposalsForReview, sceneEndsAt, type Arranged, type Arrangement, type ArrangementsEvalOut, type Away, type Elsewhere, type InTheWay, type Proposal, type Shown } from './review';
export { arrangedSection } from './turn';
export { arrangementPanelRecord, arrangementsView, type ArrangementsViewData } from './panel';
