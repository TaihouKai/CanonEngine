// The sample world every runnable example of the reference starts from (shown on the page under "First steps").
// K is the kernel (canon-kernel.mjs). The code is run as it stands: what the page shows is what runs.
export const SAMPLE = `const world = K.createWorld({
  id: 'saltmere', language: 'en',
  predicates: [
    { id: 'holder', value_type: 'entity_ref', description: 'who has the object' },
    { id: 'condition', value_type: 'string', description: 'the state something is in' },
    { id: 'members', value_type: 'entity_set', description: 'who belongs to it' },
  ],
  entities: [
    { id: 'mara', name: 'Mara', kind: 'person', description: 'A smuggler with quick hands.' },
    { id: 'harl', name: 'Harl', kind: 'person', aliases: ['the dockmaster'], description: 'The dockmaster of Saltmere.',
      aspects: {
        mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'Counts what he is owed before he moves.' },
        combat_style: [{ from_event: null, start: 'when he is sure of the numbers', force: 'to hurt, not to kill',
          response: 'calls his dockhands', limit: 'his ledger and his name', stop: 'when he has been paid' }],
      } },
    { id: 'wen', name: 'Old Wen', kind: 'person', description: 'A net-mender who sees everything.' },
    { id: 'manifest', name: 'the manifest', kind: 'object', description: "The dockmaster's cargo manifest." },
    { id: 'office', name: "the dockmaster's office", kind: 'place' },
    { id: 'guild', name: 'the Lightermen', kind: 'organization', description: 'The guild of the harbour boatmen.' },
  ],
  markers: [{ id: 'hearing', title: 'The harbour court hears the theft' }],
  relations: [{ people: ['mara', 'harl'], stages: [{ from_event: null, bond: 'wary neighbours on the quay',
    views: [{ who: 'mara', sees: 'a bully with a ledger' }, { who: 'harl', sees: 'a smuggler he cannot pin anything on' }] }] }],
  setting: { basis: 'An ordinary harbour town: muscle, knives and weather; no magic.', links: [],
    nodes: [
      { id: 'c-brawler', kind: 'concept', name: 'Dock brawler', gist: 'Strong, untrained, fights dirty.',
        text: 'Strong from hauling cargo, no training: grabs, shoves, uses what is at hand.', source_refs: [] },
      { id: 'r-planks', kind: 'rule', name: 'Wet planks', gist: 'In rain the quay gives no footing.',
        text: 'In rain the planks of the quay are slick: whoever runs or lunges may fall.', source_refs: [] },
    ] },
});

let ledger = [
  { type: 'facts', at: 0, changes: [{ entity: 'manifest', predicate: 'holder', set: 'harl' }] },
  // day 1: a theft nobody saw
  { type: 'event', at: 1440, id: 'theft', title: 'Mara steals the manifest',
    account: "After midnight Mara slips into the dockmaster's office and leaves with the manifest.",
    actors: ['mara'], affected: ['harl'], places: ['office'], knownTo: [],
    changes: [{ entity: 'manifest', predicate: 'holder', set: 'mara' }] },
  // day 4: Old Wen tells Harl, who means to do something about it a day later
  { type: 'learn', at: 5760, who: ['harl'], event: 'theft' },
  { type: 'grudge', at: 5760, holder: 'harl', target: 'mara', why: 'she stole his manifest', because: ['theft'], comes: 7200 },
];
let s = K.reduce(world, ledger);
`;
