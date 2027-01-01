#!/usr/bin/env node
// Refreshes core/data/address-formats.json (AddressInput, FRM-25) from the address metadata of Google libaddressinput (CC-BY 4.0):
// node tools/vendor-address-formats.mjs (needs the network).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';

const SOURCE = 'https://chromium-i18n.appspot.com/ssl-address/data';
const load = async (key) => {
  const r = await fetch(`${SOURCE}${key}`);
  if (!r.ok) throw new Error(`${SOURCE}${key}: ${r.status}`);
  return r.json();
};
const FIELD = { A: 'street', C: 'city', S: 'region', Z: 'postalCode' };
const codes = (await load('')).countries.split('~').sort();
const defaults = await load('/ZZ');
const countries = {};
for (let i = 0; i < codes.length; i += 20) {
  await Promise.all(codes.slice(i, i + 20).map(async (code) => {
    const d = await load(`/${code}`);
    const order = [...(d.fmt ?? defaults.fmt).matchAll(/%([ACSZ])/g)].map((m) => FIELD[m[1]]);
    const needed = [...(d.require ?? defaults.require)].map((c) => FIELD[c]).filter((f) => order.includes(f));
    countries[code] = {
      order, needed: order.filter((f) => needed.includes(f)),
      ...(order.includes('city') && d.locality_name_type && d.locality_name_type !== 'city' && { city: d.locality_name_type }),
      ...(order.includes('region') && { region: d.state_name_type ?? 'province' }),
      ...(order.includes('postalCode') && d.zip_name_type && d.zip_name_type !== 'postal' && { postalCode: d.zip_name_type }),
    };
  }));
}
const out = {
  about: 'Order and obligation of the fields of a postal address by ISO 3166-1 alpha-2 country, and what the country calls its city, region and postal code (city, province and postal where not given), used by AddressInput (FRM-25). Regenerate with tools/vendor-address-formats.mjs.',
  source: 'address metadata of Google libaddressinput (CC-BY 4.0), reduced to the order, the needed fields and the names',
  countries: Object.fromEntries(codes.map((c) => [c, countries[c]])),
};
const rows = Object.entries(out.countries).map(([c, v]) => `    "${c}": ${JSON.stringify(v)}`);
fs.writeFileSync(path.join(ROOT, 'core/data/address-formats.json'), `{\n  "about": ${JSON.stringify(out.about)},\n  "source": ${JSON.stringify(out.source)},\n  "countries": {\n${rows.join(',\n')}\n  }\n}\n`);
const names = (k) => [...new Set(Object.values(countries).map((c) => c[k]).filter(Boolean))].sort().join(' ');
console.log(`core/data/address-formats.json: ${codes.length} countries · city: ${names('city')} · region: ${names('region')} · postal code: ${names('postalCode')}`);
