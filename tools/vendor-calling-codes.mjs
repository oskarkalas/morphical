#!/usr/bin/env node
// Refreshes core/data/calling-codes.json (PhoneInput, FRM-14) from the metadata of libphonenumber-js, which is not a dependency:
// install it anywhere and pass its folder: node tools/vendor-calling-codes.mjs <path to node_modules/libphonenumber-js>.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from './generate/lib.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node tools/vendor-calling-codes.mjs <path to node_modules/libphonenumber-js>');
  process.exit(1);
}
const require = createRequire(path.resolve(dir, 'package.json'));
const { Metadata, getCountries, getCountryCallingCode } = require(path.resolve(dir));
const countries = {};
for (const country of getCountries().sort()) {
  if (!/^[A-Z]{2}$/.test(country)) continue;
  const m = new Metadata();
  m.selectNumberingPlan(country);
  const trunk = m.numberingPlan.nationalPrefix();
  countries[country] = trunk ? { code: getCountryCallingCode(country), trunk } : { code: getCountryCallingCode(country) };
}
const out = {
  about: 'Calling code and national trunk prefix (dropped in the international format) by ISO 3166-1 alpha-2 country, used by PhoneInput (FRM-14). Regenerate with tools/vendor-calling-codes.mjs.',
  source: `libphonenumber-js ${require(path.resolve(dir, 'package.json')).version} (metadata of Google libphonenumber, Apache License 2.0)`,
  countries,
};
fs.mkdirSync(path.join(ROOT, 'core/data'), { recursive: true });
const body = JSON.stringify(out, null, 2).replace(/\{\n\s+"code": ("\d+")(?:,\n\s+"trunk": ("\d+"))?\n\s+\}/g, (_, c, t) => `{ "code": ${c}${t ? `, "trunk": ${t}` : ''} }`);
fs.writeFileSync(path.join(ROOT, 'core/data/calling-codes.json'), `${body}\n`);
console.log(`core/data/calling-codes.json: ${Object.keys(countries).length} countries from ${out.source}`);
