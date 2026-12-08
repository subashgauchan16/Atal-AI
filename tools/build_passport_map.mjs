import fs from 'fs';
import { feature } from 'topojson-client';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
const w110 = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-110m.json'));
const w50 = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json'));
const all = feature(w110, w110.objects.countries).features.filter((f) => f.id !== '010');
const det = feature(w50, w50.objects.countries).features.filter((f) => ['524', '826', '392', '756'].includes(f.id));
const W = 1000, H = 520;
const proj = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: 'FeatureCollection', features: all });
const path = geoPath(proj).digits(0);
const iso = { '524': 'np', '826': 'uk', '392': 'jp', '756': 'ch' };
const world = all.filter((f) => !iso[f.id]).map((f) => path(f)).join('');
const detail = Object.fromEntries(det.map((f) => [iso[f.id], geoPath(proj).digits(1)(f)]));
const box = Object.fromEntries(det.map((f) => [iso[f.id], geoPath(proj).bounds(f).flat().map((v) => +v.toFixed(1))]));
const C = { kathmandu: [27.7172, 85.324], pokhara: [28.2096, 83.9856], 'pokhara-tal': [28.2096, 83.9856], lalitpur: [27.6644, 85.3188], bhaktapur: [27.671, 85.4298], chitwan: [27.6833, 84.4333], biratnagar: [26.4525, 87.2718], dharan: [26.8065, 87.2846], janakpur: [26.7288, 85.9263], butwal: [27.7006, 83.4484], birgunj: [27.0104, 84.877], hetauda: [27.428, 85.0322], nepalgunj: [28.05, 81.6167], dhangadhi: [28.6852, 80.6216], itahari: [26.6646, 87.2718],
  london: [51.5074, -0.1278], manchester: [53.4808, -2.2426], birmingham: [52.4862, -1.8904], liverpool: [53.4084, -2.9916], leeds: [53.8008, -1.5491], bristol: [51.4545, -2.5879], reading: [51.4543, -0.9781], aldershot: [51.248, -0.758], glasgow: [55.8642, -4.2518], edinburgh: [55.9533, -3.1883], cardiff: [51.4816, -3.1791], belfast: [54.5973, -5.9301],
  np: [28.2, 84.1], uk: [53.5, -2.3], jp: [36.2, 138.25], ch: [46.8, 8.2] };
const pins = Object.fromEntries(Object.entries(C).map(([k, [la, lo]]) => [k, proj([lo, la]).map((v) => +v.toFixed(2))]));
const out = `// World map for the Passport, made at build time from Natural Earth data (public domain) via the
// world-atlas package, Natural Earth 1 projection, ${W}×${H}. Countries Resolute covers or plans are
// drawn separately in finer detail. Regenerate with tools/build_passport_map.mjs.
export const MAP = ${JSON.stringify({ W, H, world, detail, box, pins })};
`;
fs.writeFileSync('/home/claude/rq5/assets/js/ui/worldmap.js', out);
console.log((out.length / 1024).toFixed(1) + ' KB', box);
