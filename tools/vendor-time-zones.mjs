#!/usr/bin/env node
// Refreshes core/data/time-zones.json (TimeZoneSelect, DTM-11) from the tz database of the system (public domain):
// node tools/vendor-time-zones.mjs [folder with zone.tab and tzdata.zi, default /usr/share/zoneinfo]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';

const dir = process.argv[2] ?? '/usr/share/zoneinfo';
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
const zi = read('tzdata.zi');
const version = zi[0].match(/version (\w+)/)?.[1];
const zones = new Set(['UTC', ...read('zone.tab').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[2])]);
// The database merges zones with the same rules, so some of its links lead to another place than the one they name.
const PLACES = {
  Iceland: 'Atlantic/Reykjavik', 'Africa/Asmera': 'Africa/Asmara', 'Africa/Timbuktu': 'Africa/Bamako', 'America/Coral_Harbour': 'America/Atikokan',
  'America/Virgin': 'America/St_Thomas', 'Antarctica/South_Pole': 'Antarctica/McMurdo', 'Atlantic/Jan_Mayen': 'Arctic/Longyearbyen',
  'Pacific/Ponape': 'Pacific/Pohnpei', 'Pacific/Truk': 'Pacific/Chuuk', 'Pacific/Yap': 'Pacific/Chuuk',
};
const aliases = {};
for (const [target, name] of zi.filter((l) => l.startsWith('L ')).map((l) => l.split(' ').slice(1))) {
  if (zones.has(name)) continue;
  const to = PLACES[name] ?? (/^Etc\/(UTC|GMT)$/.test(target) ? 'UTC' : target);
  if (!zones.has(to)) throw new Error(`${name} leads to ${to}, which is not offered`);
  aliases[name] = to;
}
for (const name of ['Etc/UTC', 'Etc/GMT']) aliases[name] = 'UTC';
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const out = {
  about: 'IANA time zones a person can choose (one or more per country, and UTC) and the older names of the same zones, used by TimeZoneSelect (DTM-11). Offsets and names come from the system. Regenerate with tools/vendor-time-zones.mjs.',
  source: `tz database ${version} (public domain)`,
  zones: [...zones].sort(),
  aliases: sorted(aliases),
};
fs.writeFileSync(path.join(ROOT, 'core/data/time-zones.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`core/data/time-zones.json: ${out.zones.length} zones, ${Object.keys(aliases).length} older names from ${out.source}`);
