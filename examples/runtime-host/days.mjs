// The days of Linden Hall's people, as this program has them: the vocabulary here (what a school day is, what there
// is to do after lessons, how likely each thing is, how long it takes there and back) is the program's own. The
// engine draws from it — one thing for each free part of a person's day, the same answer whoever asks and whenever —
// and fits it to what the game has them committed to and to what the original story needs them at.
//
// A stretch is { id, from, to, options }. An option: { id, weight?, takes?, needs?, options?, ...anything of yours }.
//   weight  how likely among the options beside it (default 1)
//   takes   the time it needs in all, there and back: with less time before the next thing, it is not drawn
//   needs   a condition on the world's facts (the kernel's): while it fails, the option is closed
//   options the ways to do it: one is drawn in turn; an option none of whose ways is open is closed
// `place` and `text` are this program's: where it puts the person on its map, and what it shows of them. A place
// that is an entity of the world can be told as a scene (say's scene.place); 'old-mill' is this program's alone.
const H = 60;
const students = ['sora', 'rei'];
const gateOpen = { fact: ['gate', 'open'], is: true };

const student = (day) => [
  { id: 'lessons', from: day.from + 8 * H, to: day.from + 16 * H, options: [{ id: 'class', place: 'school', text: 'in lessons' }] },
  { id: 'afternoon', from: day.from + 16 * H, to: day.from + 19 * H, options: [
    { id: 'stay', weight: 50, options: [
      { id: 'study', weight: 2, takes: 30, place: 'school', text: 'studying in the library' },
      { id: 'room', weight: 3, takes: 10, place: 'dorm', text: 'in her room' }] },
    { id: 'town', weight: 40, takes: 60, needs: gateOpen, options: [
      { id: 'bakery', place: 'town', text: 'at the bakery in Lower Linden' },
      { id: 'bookshop', place: 'town', text: 'at the second-hand bookshop in Lower Linden' }] },
    { id: 'far', weight: 10, takes: 150, needs: gateOpen, place: 'old-mill', text: 'out at the old mill, an hour up the river' },
  ] },
  // boarders are in the house by 19:00, until lessons
  { id: 'night', from: day.from + 19 * H, to: day.from + 32 * H, options: [{ id: 'in', place: 'dorm', text: 'in the boarding house' }] },
];
const staff = (who, day) => [{ id: 'duty', from: day.from + 7 * H, to: day.from + 22 * H,
  options: [who === 'tobe' ? { id: 'lodge', place: 'school', text: 'at the gate lodge' } : { id: 'office', place: 'dorm', text: 'in the warden\'s office' }] }];

export const days = {
  people: [...students, 'arai', 'tobe'],
  // a function of its arguments alone: the same answer whenever it is asked
  of: (who, day) => (students.includes(who) ? student(day) : staff(who, day)),
};
