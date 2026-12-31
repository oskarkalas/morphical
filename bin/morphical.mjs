#!/usr/bin/env node
// Morphical CLI: the project tools (D9–D13) behind one command, for a project that installs Morphical as a dev dependency
// (npm i -D morphical) or runs it with npx. The project folder defaults to the current folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const [cmd, ...rest] = process.argv.slice(2);

const HELP = `morphical ${pkg.version}: context for AI-generated UI components (manifests, tokens, conformance kits)

Usage: morphical <command> [project folder] [options]      (project folder defaults to the current folder)

  catalog [query] [--spec] [--json]          what Morphical offers; ● marks what the project already has
  export [ID…] [--target react,swiftui,compose] [--to <folder>] [--no-agents]
                                             copy manifests with their dependencies into morphical/ (never overwrites),
                                             add a Morphical block to AGENTS.md and CLAUDE.md
  check [--json]                             validate the local manifests, guardrails (D11), adapters (D13) and icons
  generate --target <t> [--into <folder>] [--strict]
                                             tokens, icons, contracts and conformance tests from the local manifests;
                                             --target figma: a script with your icons for the Figma library
  stamp [--target <t>] [--reviewed ID…] [--model <id>] [--via <skill>]
                                             input and output hashes into LLM-written files, morphical.lock.json (D12)
  verify                                     fail on generated code edited by hand, unstamped or stale (CI, pre-commit)
  upgrade [ID…] [--apply] [--accept ID…|file…]
                                             newer Morphical manifests, schemas, profiles, recipes and README;
                                             unchanged ones updated, changed ones as proposals for review (D13)
  openui [ID…] [--out <file>] [--name <n>] [--version <v>]
                                             export the manifests to an OpenUI spec file (openui.yaml, lossy: props and
                                             events only)
  tokens --seed <seed.yaml> [--recipes <file>] [--specs <dir>] --out <dir>
                                             derive tokens from a seed and check contrast
  mcp                                        MCP server (stdio, read only) for AI clients: catalog, manifests,
                                             generation context, check, verify, docs (docs/mcp.md)
  badge [--stack <s>] [--shape <s>] [--size <s>] [--theme <t>] [--svg] [--list]
                                             print a "Built with Morphical" badge snippet (docs/brand.md)

Guide: ${path.join(ROOT, 'docs/guide.md')}
Docs:  https://morphical.io/docs/`;

const PROJECT_COMMANDS = new Set(['catalog', 'export', 'check', 'generate', 'stamp', 'verify', 'upgrade']);

if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
  console.log(HELP);
} else if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
  console.log(pkg.version);
} else if (PROJECT_COMMANDS.has(cmd)) {
  // tools/project.mjs reads process.argv.slice(2) = [command, …]: the same shape as here.
  await import(pathToFileURL(path.join(ROOT, 'tools/project.mjs')).href);
} else if (cmd === 'tokens') {
  process.argv = [process.argv[0], path.join(ROOT, 'tools/derive-tokens.mjs'), ...rest];
  await import(pathToFileURL(path.join(ROOT, 'tools/derive-tokens.mjs')).href);
} else if (cmd === 'openui') {
  await import(pathToFileURL(path.join(ROOT, 'tools/openui.mjs')).href);
} else if (cmd === 'mcp') {
  // loaded only here: the MCP SDK is not needed by the other commands
  await (await import(pathToFileURL(path.join(ROOT, 'tools/mcp.mjs')).href)).main(rest);
} else if (cmd === 'badge') {
  await import(pathToFileURL(path.join(ROOT, 'tools/badge/cli.mjs')).href);
} else {
  console.error(`✗ unknown command ${cmd}\n\n${HELP}`);
  process.exit(1);
}
