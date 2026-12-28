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
const { Metadata, getCountries, getCountryCallingCode } = require(path.resolve(dir, 'core'));
// The full metadata: the default one has no lengths by type of number.
const metadata = require(path.resolve(dir, 'metadata.max.json'));
const countries = {};
for (const country of getCountries(metadata).sort()) {
  if (!/^[A-Z]{2}$/.test(country)) continue;
  const m = new Metadata(metadata);
  m.selectNumberingPlan(country);
  const trunk = m.numberingPlan.nationalPrefix();
  const code = getCountryCallingCode(country, metadata);
  countries[country] = trunk ? { code, trunk } : { code };
  // A national number can start with the same 8 (Russia): the prefix is told apart by the length of a whole number.
  if (trunk === '8') countries[country].length = Math.max(...m.numberingPlan.type('MOBILE').possibleLengths());
}
const out = {
  about: 'Calling code and national trunk prefix (dropped in the international format; length = digits of a whole national number where one can start with the same digit) by ISO 3166-1 alpha-2 country, used by PhoneInput (FRM-14). Regenerate with tools/vendor-calling-codes.mjs.',
  source: `libphonenumber-js ${require(path.resolve(dir, 'package.json')).version} (metadata of Google libphonenumber, Apache License 2.0)`,
  countries,
};
fs.mkdirSync(path.join(ROOT, 'core/data'), { recursive: true });
const body = JSON.stringify(out, null, 2).replace(/\{\n\s+("code"[^}]*?)\n\s+\}/g, (_, fields) => `{ ${fields.replace(/\n\s+/g, ' ')} }`);
fs.writeFileSync(path.join(ROOT, 'core/data/calling-codes.json'), `${body}\n`);
console.log(`core/data/calling-codes.json: ${Object.keys(countries).length} countries from ${out.source}`);
