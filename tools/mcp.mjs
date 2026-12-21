// Morphical MCP server (stdio, read only): the project tools for AI clients through the Model Context Protocol.
//   npx morphical mcp [project folder]      (the folder defaults to the current one, where the client starts the server)
// A thin layer over tools/project-lib.mjs: no logic of its own, so it cannot drift from the CLI. Nothing here writes to
// the project; export, generate, upgrade and stamp stay with the CLI (stamping is the user's review, D12). docs/mcp.md.

import fs from 'node:fs';
import path from 'node:path';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema, ListToolsRequestSchema, ListResourcesRequestSchema, ListResourceTemplatesRequestSchema, ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { ROOT, PACKAGE } from './generate/lib.mjs';
import { DIR, catalogRows, checkProject, verifyProject, componentOf, contextFor, morphicalInfo, loadSpecDirs } from './project-lib.mjs';

const INSTRUCTIONS = `Morphical supplies the context for UI components: manifests (specs with props, states, accessibility, invariants and
conformance scenarios), design tokens and platform profiles. In a project the manifests live in ${DIR}/ and that local
copy is the source of truth (it may differ from the Morphical core).
- Before designing a component, look in the catalog (catalog); an item with a spec is exported with the CLI
  (npx morphical export <ID>), never re-invented.
- Before writing or changing a component on a target, call get_context with its ID and target: it returns the manifest,
  the interfaces of its direct dependencies, its tokens, the platform profile and stack idioms, and the implementation files.
- Change a component through its manifest first, keep invariants and mustNot, then the code. After every change call
  check (manifests and guardrails) and verify (generated code edited, unstamped or stale).
- Never edit generated or stamped code by hand. Stamping (npx morphical stamp) records the user's review: leave it to them.
- The whole process (from an image or the catalog to components) is in the guide: get_doc with doc "guide".`;

const DOCS = { guide: 'docs/guide.md', 'component-spec': 'docs/component-spec.md', tokens: 'docs/tokens.md', cli: 'docs/cli.md', 'generation-flow': 'docs/generation-flow.md', targets: 'docs/targets.md' };
for (const f of fs.readdirSync(path.join(ROOT, 'docs/targets')).filter((f) => f.endsWith('.md'))) DOCS[`targets/${f.replace('.md', '')}`] = `docs/targets/${f}`;
const DOC_LIMIT = 24000; // longer documents without a section return their outline

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: 'catalog',
    title: 'Morphical catalog',
    description: 'What Morphical offers: catalog items with ID, name, section, phase, status (☑ = verified on all targets), whether a spec is ready to export, and whether the project already has it. Look here before designing a component of your own.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Text to match in ID, name, description or section (e.g. "date", "SEL-")' }, specOnly: { type: 'boolean', description: 'Only items with a spec (ready to export)' } }, additionalProperties: false },
  },
  {
    name: 'get_component',
    title: 'Component manifest',
    description: 'The manifest (YAML) of a component or behavior: from the project\'s morphical/ folder when it has one (the source of truth), otherwise from the Morphical core. Says whether the project copy is adopted unchanged, modified or the project\'s own.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Catalog ID, e.g. SEL-09 or BHV-04' } }, required: ['id'], additionalProperties: false },
  },
  {
    name: 'get_context',
    title: 'Generation context',
    description: 'Everything needed to write a component on a target: the manifest, the interface of each direct dependency (the input hash selection), the token references it uses, the platform profile with the stack idioms in effect, the input hash, missing dependencies, and the implementation files with whether they are current.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Catalog ID, e.g. SEL-09' }, target: { type: 'string', description: 'Target platform: react, angular, react-native, swiftui, compose or figma' } }, required: ['id'], additionalProperties: false },
  },
  {
    name: 'check',
    title: 'Check manifests',
    description: 'Validates the project\'s manifests like npx morphical check: schema, file names, dependencies, cycles, guardrails of modified manifests against their adopted origin (D11), adapters (D13) and stack idioms. Returns errors, warnings, the generation layers and the status and input hash of every manifest.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'verify',
    title: 'Verify generated code',
    description: 'Like npx morphical verify: LLM-written files edited after stamping, unstamped, missing from the lockfile, missing, or stale because their manifest (or a dependency interface) changed. deferred = stale on a paused target.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_doc',
    title: 'Morphical documentation',
    description: `A Morphical document as Markdown: ${Object.keys(DOCS).join(', ')}. guide is the process from an image, Figma or the catalog to components; targets/<platform> holds the pitfalls and harness of a target. Long documents return their outline unless a section is given.`,
    inputSchema: { type: 'object', properties: { doc: { type: 'string', enum: Object.keys(DOCS) }, section: { type: 'string', description: 'Heading text (or part of it): returns only that section' } }, required: ['doc'], additionalProperties: false },
  },
].map((t) => ({ ...t, annotations: { title: t.title, ...READ_ONLY } }));

// Section of a Markdown document: from the matching heading to the next heading of the same or a higher level.
function docPart(text, section) {
  const lines = text.split('\n');
  const headings = [];
  let fence = false;
  lines.forEach((l, i) => { if (/^```/.test(l)) fence = !fence; const m = !fence && l.match(/^(#{1,6})\s+(.*)/); if (m) headings.push({ i, level: m[1].length, title: m[2].trim() }); });
  if (!section) {
    if (text.length <= DOC_LIMIT) return text;
    return `This document is long (${text.length} characters). Pass a section (a heading below) to read it.\n\n${headings.map((h) => `${'  '.repeat(h.level - 1)}- ${h.title}`).join('\n')}`;
  }
  const q = section.toLowerCase();
  const h = headings.find((x) => x.title.toLowerCase() === q) ?? headings.find((x) => x.title.toLowerCase().includes(q));
  if (!h) throw new Error(`no section "${section}"; headings: ${headings.map((x) => x.title).join(' · ')}`);
  const end = headings.find((x) => x.i > h.i && x.level <= h.level);
  return lines.slice(h.i, end ? end.i : lines.length).join('\n');
}

const json = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: data });

export function createServer(root) {
  const server = new Server({ name: 'morphical', title: 'Morphical', version: PACKAGE.version }, { capabilities: { tools: {}, resources: {} }, instructions: INSTRUCTIONS });
  const hasProject = () => fs.existsSync(path.join(root, DIR, 'manifest.json'));

  const call = {
    catalog: ({ query = '', specOnly = false }) => {
      const items = catalogRows(root, { query, specOnly });
      return json({ morphical: morphicalInfo().version, project: hasProject(), count: items.length, items });
    },
    get_component: ({ id }) => {
      const { raw, spec, ...meta } = componentOf(root, id);
      return { content: [{ type: 'text', text: `# ${meta.id} ${meta.name} ${meta.version} (${meta.source}, ${meta.status}: ${meta.file})\n${raw}` }], structuredContent: { ...meta, manifest: spec } };
    },
    get_context: ({ id, target }) => json(contextFor(root, id, target)),
    check: () => json(checkProject(root)),
    verify: async () => { const { dirs, result, failed } = await verifyProject(root); return json({ ok: !failed, dirs, ...result }); },
    get_doc: ({ doc, section }) => {
      if (!DOCS[doc]) throw new Error(`unknown doc ${doc} (${Object.keys(DOCS).join(', ')})`);
      return { content: [{ type: 'text', text: docPart(fs.readFileSync(path.join(ROOT, DOCS[doc]), 'utf8'), section) }] };
    },
  };

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const fn = call[params.name];
    if (!fn) return { isError: true, content: [{ type: 'text', text: `unknown tool ${params.name}` }] };
    try { return await fn(params.arguments ?? {}); }
    catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] }; }
  });

  // Resources: the documents and the project's manifests, for clients that attach them (e.g. @ mentions).
  const manifests = () => loadSpecDirs([path.join(root, DIR, 'components'), path.join(root, DIR, 'behaviors')]);
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      ...Object.entries(DOCS).map(([k, f]) => ({ uri: `morphical://docs/${k}`, name: `docs/${k}`, title: `Morphical ${k}`, mimeType: 'text/markdown', description: f })),
      ...[...manifests()].map(([id, { spec, file }]) => ({ uri: `morphical://manifests/${id}`, name: id, title: `${id} ${spec.name}`, mimeType: 'application/yaml', description: path.relative(root, file) })),
    ],
  }));
  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: [{ uriTemplate: 'morphical://manifests/{id}', name: 'manifest', title: 'Manifest by catalog ID', mimeType: 'application/yaml', description: 'The project\'s manifest, or the core\'s when the project has none' }],
  }));
  server.setRequestHandler(ReadResourceRequestSchema, async ({ params }) => {
    const { uri } = params;
    let m = uri.match(/^morphical:\/\/docs\/(.+)$/);
    if (m && DOCS[m[1]]) return { contents: [{ uri, mimeType: 'text/markdown', text: fs.readFileSync(path.join(ROOT, DOCS[m[1]]), 'utf8') }] };
    m = uri.match(/^morphical:\/\/manifests\/([A-Z]{3}-\d{2})$/);
    if (m) return { contents: [{ uri, mimeType: 'application/yaml', text: componentOf(root, m[1]).raw }] };
    throw new Error(`unknown resource ${uri}`);
  });
  return server;
}

export async function main(args) {
  const folder = args.find((a) => !a.startsWith('--')) ?? '.';
  const root = path.resolve(process.env.INIT_CWD ?? process.cwd(), folder);
  if (!fs.existsSync(root)) { console.error(`✗ folder ${root} does not exist`); process.exit(1); }
  await createServer(root).connect(new StdioServerTransport());
  // stdout belongs to the protocol: messages for people go to stderr
  console.error(`morphical mcp ${PACKAGE.version}: ${root}${fs.existsSync(path.join(root, DIR)) ? '' : ` (no ${DIR}/ yet: catalog, get_component, get_context and get_doc work on the core)`}`);
}
