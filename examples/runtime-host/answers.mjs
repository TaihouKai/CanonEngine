// The model of the example when no real one is connected: written answers, so that the run costs nothing and comes
// out the same every time. The engine asks a model two kinds of things: to write a reply of the world (story), and
// its own questions about a text (each a task, answered in JSON). Here the replies are the lines below, and each
// question gets the plainest valid answer ("nothing found") except where this story needs one.
const D = (day, h, m = 0) => ({ day, minute: h * 60 + m });
const at = (day, h, m = 0) => ({ lo: D(day, h, m), hi: D(day, h, m), precision: 'minute' });

// what the game master "writes", in the order the example asks
const replies = [
  // 1. the watchman is talked round, and opens the gate (the program will rule that it cannot be)
  'Mr. Tobe looks up the dark road, then at you. "Ten minutes. Not one more." He takes the key from his coat and swings the gate open.',
  // 2. written again after the ruling: he agrees, and the key breaks
  'Mr. Tobe looks up the dark road, then at you. "Ten minutes. Not one more." He fits the old key and turns it; it snaps in the lock. He stares at the stump in his hand. The gate stays shut.',
  // 3. waiting
  'You sit down on the low wall by the gate with Mr. Tobe and wait until ten. The lamps of the town go out one by one below.',
  // 4. Sora is asked about Rei, and Rei walks in (the program will say she cannot: she is elsewhere)
  'Sora looks up. "Rei? Not since lunch." The door opens behind you and Rei walks in, shaking rain from her coat.',
  // 5. written again: Rei stays where her day has her
  'Sora looks up. "Rei? Not since lunch. She was going up the river, to the old mill." She goes back to her page.',
  // 6. Sora agrees to meet
  'Sora closes her book on a finger. "Tomorrow at five, in the hall? Fine. I will be there."',
  // 7. and to move it
  '"Six, then," Sora says. "Same place." She opens the book again.',
  // 8. and to move it past the roll call (the program will rule that she cannot)
  '"Nine? All right, nine," Sora says with a shrug.',
  // 9. written again: she does not agree
  'Sora shakes her head. "Nine is after roll call; we would both be on report. Six stands."',
  // 10. Tuesday evening: what kept her, and another day
  '"The corridor was roped off; I could not get through to the hall," Sora says. "Thursday at five, then. I will be there."',
  // 11. Rei agrees to Friday at six (the engine will send it back: the Lantern Night has her)
  'Rei smiles. "Friday at six? Yes. I will come down to the town with you."',
  // 12. written again: she says why she cannot
  'Rei shakes her head. "Friday at six is the Lantern Night, and I carry the first lantern. I cannot be anywhere else then."',
  // 13. the morning after the meeting nobody came to
  'Sora does not look up from her toast. "I stood in that hall for three quarters of an hour yesterday."',
];

// what the reviewer "reads" in each of them: when it ends, what happened in it, which facts it changes
const read = [
  { has: 'swings the gate open', answer: { scene_end: at(1, 20, 35),
    occurrences: [{ ref: 'o1', title: 'Mr. Tobe opens the gate for Yui', account: 'Mr. Tobe agrees to let Yui out for ten minutes and opens the school gate after hours.', actors: ['tobe'], quote: 'swings the gate open', origin: 'gm' }],
    transitions: [{ op: 'set', entity_id: 'gate', predicate: 'open', value: true, until: 'lasting', quote: 'swings the gate open', occurrence_ref: 'o1' }] } },
  { has: 'snaps in the lock', answer: { scene_end: at(1, 20, 35),
    occurrences: [{ ref: 'o1', title: 'Mr. Tobe agrees to let Yui out, and the key breaks', account: 'Mr. Tobe agrees to let Yui out for ten minutes; the old key breaks in the lock of the school gate.', actors: ['tobe'], quote: 'it snaps in the lock', origin: 'gm' }] } },
  { has: 'wait until ten', answer: { scene_end: at(1, 22, 0), time_evidence: [{ quote: 'wait until ten', kind: 'now', at: at(1, 22, 0) }] } },
  // who is with the player character where the reply ends
  { has: 'Rei walks in', answer: { present: ['sora', 'rei'] } },
  { has: 'to the old mill', answer: { present: ['sora'] } },
  // what someone agrees to for a later time: who undertakes it, with whom, what, where, from when to when, and the
  // words that agreed (an answer may be a function of what the reviewer was given)
  { has: 'Tomorrow at five, in the hall', answer: (i) => ({ present: ['sora'], arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [i.player_entity.id], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: D(1, 17), until: D(1, 17, 45), quote: 'Fine. I will be there.' }] }) },
  { has: 'Six, then', answer: (i) => ({ present: ['sora'], arrangements: [{ id: i.arrangements_now[0].id, status: 'changed', answer: 'yes', who: ['sora'], with: [i.player_entity.id], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: D(1, 18), until: D(1, 18, 45), quote: 'Six, then' }] }) },
  { has: 'All right, nine', answer: (i) => ({ present: ['sora'], arrangements: [{ id: i.arrangements_now[0].id, status: 'changed', answer: 'yes', who: ['sora'], with: [i.player_entity.id], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: D(1, 21), until: D(1, 21, 45), quote: 'All right, nine' }] }) },
  { has: 'Six stands', answer: { present: ['sora'] } },
  { has: 'Thursday at five, then', answer: (i) => ({ present: ['sora'], arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [i.player_entity.id], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: D(3, 17), until: D(3, 17, 45), quote: 'Thursday at five, then. I will be there.' }] }) },
  { has: 'come down to the town with you', answer: (i) => ({ present: ['rei'], arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [i.player_entity.id], what: 'Rei goes down to the town with Yui', place: 'town', at: D(4, 18), until: D(4, 19), quote: 'I will come down to the town with you.' }] }) },
  { has: 'carry the first lantern', answer: { present: ['rei'] } },
  { has: 'three quarters of an hour', answer: { present: ['sora'] } },
];

function nothing(task, input) {
  switch (task) {
    case 'profile': return { player: { name: input.persona?.name || 'player', aliases: [], summary: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.', public_identity: 'a second-year boarder' }, affiliations: [], places: [], resources: [], goals: [], relationships: [], knowers: [], uncertain: [] };
    case 'extract_user': return { statements: [], references: [], scene_entities: [] };
    case 'discover': return { references: [], claims: [] };
    case 'evaluate': {
      const now = input.current_time ? { day: input.current_time.day, minute: input.current_time.minute } : D(0, 8);
      return { decision: 'retain', scene_end: { lo: now, hi: now, precision: 'minute' }, flashback: false,
        claim_checks: (input.claims || []).map((c) => ({ claim_id: c.id, verdict: 'consistent', record_ids: [], note: '' })),
        transitions: [], occurrences: [], state_claims: [], player_actions: [], step_enactments: [], new_entities: [], violations: [],
        hard_checks: (input.due_hard || []).map((h) => ({ event_id: h.event_id, status: 'not_due', occurrence_ref: null, quote: null })), scene_entities: [], summary: '' };
    }
    case 'integrate': return { assessments: [], opportunities: [] };
    // (whether someone knows beforehand of an event of the story they are in: Rei opens the Lantern Night, and knows it)
    case 'foreknow': return { judgements: (input.pairs || []).filter((p) => /Lantern Night/.test(p.event)).map((p) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty that night' })) };
    // (path 10, the kernel's own steps, called by the program: which of what is open someone does, and the line they say)
    case 'choose': return { choice: input.options[0].id, why: 'She has nothing else on then.' };
    case 'speak': return { line: input.person.id === 'rei' ? 'Ten past six? The Lantern Night starts at six, and I carry the first lantern. Not today.' : 'Ten past six at the bakery. Fine, I will be there.', manner: null };
    case 'world_check': return { items: [], additions: [] };
    case 'mind': return { minds: [] };
    case 'affiliations': return { organizations: [] };
    case 'relate': return { pairs: [] };
    case 'persona_abilities': return { abilities: [], setting: [] };
    case 'setting_touch': return { touched: [] };
    case 'setting_holder': return { theirs: true };
    case 'setting_meant': return { meant: false };
    case 'address_uses': return { uses: [] };
    case 'address_said': return { said: [] };
    case 'proposal_answer': return { answers: [] };
    case 'world_changes': return { world_changes: [] };
    // an event of the original story whose time has come while the game stands differently from the original: does it
    // still happen? Here the one such event is Sora's return to a gate whose key has broken.
    case 'adjudicate': {
      const c = input.candidate || {};
      if (c.id === 'sora-reported') return { adjudications: [{ event_id: c.id, decision: 'occurred', time: null, actors: ['sora', 'arai', 'tobe'], causes: [], plan_step_ids: [],
        account: 'Sora comes back up the road to a gate that will not open. Mr. Tobe has to ring the boarding house for the spare key, and it is Ms. Arai who brings it down; she puts Sora on report at the gate.',
        effects: [{ op: 'set', entity_id: 'sora', predicate: 'on_report', value: true, until: 'lasting' }], reason: 'The broken key keeps Sora out longer and brings the warden to the gate; she is found out all the same.' }] };
      return { adjudications: [{ event_id: c.id, decision: 'occurred', time: null, account: c.required_description || c.original_summary || c.title, actors: c.entities || [], causes: [], effects: (c.original_outcomes || []).map((o) => ({ op: 'set', entity_id: o.entity_id, predicate: o.predicate, value: o.value })), plan_step_ids: [], reason: 'Nothing in the game stands against it.' }] };
    }
    // how the world gets to the story's fixed events from here: one plain step toward each
    case 'plan': return { rationale: 'written', protected_anchor_ids: (input.protected_hard_detailed || []).map((h) => h.id), assumptions: [], risks: [], mode: input.allowed_mode || 'NORMAL', inadequacy_note: input.forced_reason || '',
      steps: (input.protected_hard_detailed || []).map((h, i) => ({ step_id: `s${i + 1}`, actors: [], targets: [], earliest: h.earliest, latest: h.latest, prerequisites: [], action: `what leads to "${h.id}" goes on as in the original story`, intended_effects: [], visibility: 'secret', knowers: [], depends_on: [], means: 'ordinary', serves_anchor: h.id, requires_player_consent: false })) };
    case 'digest': return { groups: [] };
    case 'combat_fill': return { people: [] };
    case 'impact': return { changed: [], affected_anchors: [], affected_steps: [], scope: 'local', severity: 'none', replan: false, explanation: 'written' };
    default: throw new Error(`examples/runtime-host/answers.mjs has no written answer for the question "${task}"; connect a real model (MODEL_URL, MODEL_KEY, MODEL_NAME) or add one`);
  }
}

/** A `complete` for createGame that answers from the table above. asked: what it was asked, in order. */
export function writtenAnswers() {
  let next = 0;
  const asked = [];
  const complete = async (messages, o) => {
    asked.push(o.story ? 'story' : o.task);
    if (o.story) { if (next >= replies.length) throw new Error('the written answers have no more replies'); return replies[next++]; }
    const last = messages[messages.length - 1].content;
    // "ends" asks how long each numbered thing lasts
    if (o.task === 'ends') return JSON.stringify({ ends: [...last.matchAll(/^(\d+)\. /gm)].map((m) => ({ n: Number(m[1]), until: 'lasting', why: 'written' })) });
    const input = JSON.parse(messages[1].content.replace(/^INPUT[^\n]*\n/, ''));
    const base = nothing(o.task, input);
    if (o.task !== 'evaluate') return JSON.stringify(base);
    const hit = read.find((r) => String(input.candidate).includes(r.has));
    // the reviewer vouches for the time a reply reaches by quoting its words
    const out = { ...base, ...(hit ? (typeof hit.answer === 'function' ? hit.answer(input) : hit.answer) : {}) };
    return JSON.stringify(out);
  };
  return { complete, asked };
}
