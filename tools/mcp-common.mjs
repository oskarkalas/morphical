// Tool definitions of the MCP server (tools/mcp.mjs) and reading a part of a document. No Node imports, so other runtimes
// can use them too.

const DOC_LIMIT = 24000; // longer documents without a section return their outline

export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const toolDefinitions = (docs) => [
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
    description: `A Morphical document as Markdown: ${docs.join(', ')}. guide is the process from an image, Figma or the catalog to components; targets/<platform> holds the pitfalls and harness of a target. Long documents return their outline unless a section is given.`,
    inputSchema: { type: 'object', properties: { doc: { type: 'string', enum: docs }, section: { type: 'string', description: 'Heading text (or part of it): returns only that section' } }, required: ['doc'], additionalProperties: false },
  },
].map((t) => ({ ...t, annotations: { title: t.title, ...READ_ONLY } }));

// Section of a Markdown document: from the matching heading to the next heading of the same or a higher level.
export function docPart(text, section) {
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
