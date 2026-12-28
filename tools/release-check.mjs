// Guard before anything public is published (npm publish): the checkout must be exactly the release.
// Clean tree, HEAD on the tag v<version of package.json>, the changelog has the version, and the plugin has the same version.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' }).trim();
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { version } = JSON.parse(read('package.json'));
const errors = [];
if (git('status', '--porcelain')) errors.push('the working tree has uncommitted changes');
if (!git('tag', '--points-at', 'HEAD').split('\n').includes(`v${version}`)) errors.push(`HEAD is not the tag v${version}`);
if (!read('CHANGELOG.md').includes(`## [${version}]`)) errors.push(`CHANGELOG.md has no section [${version}]`);
if (JSON.parse(read('.claude-plugin/plugin.json')).version !== version) errors.push('.claude-plugin/plugin.json has another version');
if (errors.length) {
  console.error(`✗ not a release checkout of ${version}:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`✓ release ${version}`);
