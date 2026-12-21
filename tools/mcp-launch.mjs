#!/usr/bin/env node
// Starts the Morphical MCP server for the Claude Code plugin (.claude-plugin/plugin.json, mcpServers). It picks, in order:
//   1. the Morphical the project installed (node_modules/morphical): the same version as its CLI and manifests
//   2. this copy, when its dependencies are installed (a checkout with npm install)
//   3. the release of this copy from GitHub (npx github:oskarkalas/morphical#v<version>), pinned to the tag
// Never a bare `npx morphical`: the name is not taken on npm, so npx would fetch whatever someone publishes under it.
// stdio is inherited: the server speaks the protocol directly to the client.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = process.cwd();
const args = process.argv.slice(2);
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const installed = path.join(project, 'node_modules/morphical/bin/morphical.mjs');
const [cmd, cmdArgs, how] = fs.existsSync(installed)
  ? [process.execPath, [installed, 'mcp', ...args], `project's node_modules/morphical`]
  : fs.existsSync(path.join(ROOT, 'node_modules/@modelcontextprotocol/sdk'))
    ? [process.execPath, [path.join(ROOT, 'bin/morphical.mjs'), 'mcp', ...args], ROOT]
    : [process.platform === 'win32' ? 'npx.cmd' : 'npx', ['-y', `github:oskarkalas/morphical#v${version}`, 'mcp', ...args], `github:oskarkalas/morphical#v${version}`];

console.error(`morphical mcp launcher: ${how}`);
const child = spawn(cmd, cmdArgs, { stdio: 'inherit', cwd: project, shell: process.platform === 'win32' && cmd.endsWith('.cmd') });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
child.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 0));
child.on('error', (e) => { console.error(`✗ cannot start the Morphical MCP server: ${e.message}`); process.exit(1); });
