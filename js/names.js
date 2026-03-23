// Cute random name generator for creatures

const FIRST = [
  'Pip', 'Dot', 'Bub', 'Nori', 'Omi', 'Zuzu', 'Tiki', 'Momo',
  'Bean', 'Kiwi', 'Puff', 'Doodle', 'Sprout', 'Wiggles', 'Nugget',
  'Flop', 'Nibble', 'Pudge', 'Fizz', 'Squish', 'Wink', 'Bumble',
  'Pickle', 'Snoot', 'Chip', 'Blip', 'Gizmo', 'Tater', 'Mochi',
  'Peach', 'Olive', 'Clover', 'Maple', 'Acorn', 'Pebble', 'Dusk',
];

const TITLE = [
  '', '', '', '', // most creatures get no title
  'the Bold', 'the Tiny', 'the Round', 'the Swift',
  'the Sleepy', 'the Brave', 'the Hungry', 'Jr.',
];

export function randomName() {
  const first = FIRST[Math.floor(Math.random() * FIRST.length)];
  const title = TITLE[Math.floor(Math.random() * TITLE.length)];
  return title ? `${first} ${title}` : first;
}
