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
import { toolDefinitions, docPart } from './mcp-common.mjs';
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

export const DOCS = { guide: 'docs/guide.md', 'component-spec': 'docs/component-spec.md', tokens: 'docs/tokens.md', icons: 'docs/icons.md', cli: 'docs/cli.md', 'generation-flow': 'docs/generation-flow.md', targets: 'docs/targets.md' };
for (const f of fs.readdirSync(path.join(ROOT, 'docs/targets')).filter((f) => f.endsWith('.md'))) DOCS[`targets/${f.replace('.md', '')}`] = `docs/targets/${f}`;
const TOOLS = toolDefinitions(Object.keys(DOCS));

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
