// Every name here is made up for this game. len and dia are metres; noise is out of five.
export const MISSILES = [
  { id: 'giant', name: 'GIGANTUTOK', kind: 'THE GOLDEN GIANT', len: 35.3, dia: 3, mass: '208 T', noise: 5, joke: 'PINAKAMALAKI, PINAKAMAINGAY' },
  { id: 'chain', name: 'RATATATAY', kind: 'THE NON-STOP DAD', len: 18.3, dia: 1.68, mass: '36 T', noise: 4, joke: 'HINDI TITIGIL SI TATAY' },
  { id: 'swarm', name: 'SABOGSABAY', kind: 'THE RAINBOW SWARM', len: 21, dia: 2.25, mass: '80 T', noise: 4, joke: 'ISANG PINDOT, SABAY-SABAY' },
  { id: 'triangle', name: 'TATSULOCO', kind: 'THE CRAZY TRIANGLE', len: 13.6, dia: 2.11, mass: '59 T', noise: 3, joke: 'TATLONG KANTO, WALANG PRENO' },
  { id: 'mini', name: 'LIITNING', kind: 'THE TINY STORM', len: 8.4, dia: .6, mass: '3 T', noise: 5, joke: 'MALIIT PERO MAY KIDLAT' },
];
// The planet, its countries and their names are invented too (src/planet.py).
export const { places: PLACES, grid } = await fetch('art/places.json').then(r => r.json());
export const HOME = PLACES[0];
// Jokes for the sky
export const SKY = [
  'Mikus mikus ni insan', 'Ay, nakatulog', 'Boombaclat!', '1, 2, 3, kanya-kanya na!', 'Madaling madali, sa panting may igit', 'Nasaan ang sabaw?', 'Hope, love, joy', 'Okay na \'to',
  'Bagay naman kayo eh, 4 signs', 'Kaya mo naman pala eh, pero bakit pagdating sa akin, hirap na hirap ka?', 'You gotta chai chai chai chai again, yeah', 'Ito pala, kapatid ni Wolverine',
];
const nice = s => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace('Otw', 'OTW');
// A target is any point on the map. The skyline is invented from the point.
export function target(lat, lon) {
  const h = Math.abs(Math.round(lat * 7) * 31 + Math.round(lon * 7) * 17), row = grid[Math.round((80 - lat) / 2)], i = row?.[Math.round((lon + 169 + 360) % 360 / 2) % 180], p = PLACES[i];
  return { lat, lon, seed: h + 5, tall: 130 + h % 5 * 42, low: 22 + h % 3 * 8, label: p ? p.name : 'GITNA NG DAGAT', wish: p ? nice(p.name) : 'mga isda', joke: p ? p.joke : 'Nagulat ang mga isda.' };
}
