# Morphical MCP server

`npx morphical mcp` starts a [Model Context Protocol](https://modelcontextprotocol.io) server over stdio. AI clients
(Claude Code, Claude Desktop, Codex, Gemini CLI, Cursor, VS Code, Windsurf, Zed and others) start it in the project folder and get the
Morphical context as tools: the catalog, manifests, the exact context for writing one component on one target, and the
results of `check` and `verify` as data instead of console text.

The server is **read only**: nothing it does changes the project. `export`, `generate`, `upgrade` and `stamp` stay with
the CLI, and stamping in particular records the user's review of generated code (D12), so an AI tool should not do it
on its own work. Like the plugin and the skills, the server is optional (D10): everything it returns comes from the same
functions as the CLI (`tools/project-lib.mjs`), it has no logic of its own and nothing depends on it.

## Setup

The project installs Morphical as a dev dependency (see [cli.md](cli.md)), then registers the server in its client.
The command runs in the project root; another folder can be passed as an argument (`npx morphical mcp ../my-app`).

**Claude Code** (`.mcp.json` in the project, or `claude mcp add morphical -- npx morphical mcp`):

```json
{ "mcpServers": { "morphical": { "command": "npx", "args": ["morphical", "mcp"] } } }
```

The Morphical plugin for Claude Code declares the server itself (`.claude-plugin/plugin.json`): with the plugin
installed nothing needs to be added. Its launcher (`tools/mcp-launch.mjs`) uses the project's own Morphical when it is
installed, otherwise the plugin's copy, otherwise the plugin's release from GitHub, pinned to its tag.

**Codex** (CLI and IDE extension, `~/.codex/config.toml`):

```toml
[mcp_servers.morphical]
command = "npx"
args = ["morphical", "mcp"]
```

**Gemini CLI** (`.gemini/settings.json` in the project, or `~/.gemini/settings.json`): the same `mcpServers` entry as for
Claude Code above.

The server prints the folder it serves as its first line on stderr. When a client starts it elsewhere (a user-wide
config, an app that is not opened in the project), add the project path as the last argument.

**Cursor** (`.cursor/mcp.json`), **VS Code** (`.vscode/mcp.json`, key `servers` instead of `mcpServers`), **Claude
Desktop** and others take the same command and arguments. Claude Desktop does not start servers in a project folder:
pass the absolute project path as the last argument.

**ChatGPT and claude.ai** (web and mobile) cannot start a local process: they connect only to remote MCP servers over
HTTPS. A hosted read-only server over the core data is planned (see the end of this page); until then use these clients
with the CLI or a local client. Codex cloud tasks run in a container with the repository and need no MCP: they read
`AGENTS.md` (written by `export`) and run the CLI.

Use `npx morphical mcp` only where Morphical is installed in the project: then npx runs the local copy. Without an
installation use the pinned release, `npx -y github:oskarkalas/morphical#v0.4.1 mcp`, never a bare `npx morphical`
(the name is not registered on npm, so npx would fetch whatever might be published under it).

## Tools

| Tool | Arguments | Returns |
|---|---|---|
| `catalog` | `query`, `specOnly` | catalog items: ID, name, section, phase, status (☑ = verified on all targets), `spec` (ready to export), `inProject` |
| `get_component` | `id` | the manifest as YAML, from the project's `morphical/` (adopted, modified or own) or from the core when the project does not have it |
| `get_context` | `id`, `target` | the manifest, the interface of each direct dependency (the input hash selection, D12), token references, the platform profile and the stack idioms in effect for this component, the input hash, missing dependencies, the implementation files with `current`, and the next step |
| `check` | – | like `npx morphical check --json`: `ok`, errors, warnings, generation layers, status and input hash of every manifest, adapters, idioms |
| `verify` | – | like `npx morphical verify`: `ok` and the files edited after stamping, unstamped, not in the lockfile, stale, missing; `deferred` = stale on a paused target |
| `get_doc` | `doc`, `section` | a Morphical document as Markdown (`guide`, `component-spec`, `tokens`, `cli`, `generation-flow`, `targets`, `targets/<platform>`); a long one returns its outline unless a section is given |

Every tool is marked read only (`readOnlyHint`). Errors (an unknown ID, no `morphical/` folder yet, nothing generated)
come back as a tool error with a hint what to run. Without a `morphical/` folder `catalog`, `get_component`,
`get_context` and `get_doc` work on the Morphical core, so a client can explore before `export`.

**Resources:** `morphical://docs/<doc>` (the same documents) and `morphical://manifests/<ID>` (the project's manifests,
listed; the template also resolves core IDs), for clients that attach resources, e.g. with an @ mention.

The server also sends instructions on connect: look in the catalog first, call `get_context` before writing a component,
change the manifest first, run `check` and `verify` after every change, leave stamping to the user.

## A typical session

1. "Add a combobox": `catalog` with `combo` finds SEL-09 with a spec; the user runs `npx morphical export SEL-09`.
2. `get_context` with `SEL-09` and `angular` returns the manifest, the Listbox, Popover and TextField interfaces, the
   tokens, the Angular profile with the chosen idioms, and that the implementation is missing in `ui/src/components`.
3. The client writes the component with its own file tools, then calls `check` and `verify` until both pass and runs the
   conformance tests of the target.
4. The user reviews the code and stamps it (`npx morphical stamp --reviewed SEL-09`).

## Development

`tools/mcp.mjs` (server; the MCP SDK is imported only by the `mcp` command), `tools/project-lib.mjs` (the functions it
shares with the CLI), `tools/mcp-launch.mjs` (plugin launcher). Tests: `npm run test:mcp` (`tools/test-mcp.mjs`, an
in-memory MCP client against a temporary exported project; also in CI). A new tool wraps a function of
`project-lib.mjs`; logic goes there, so the CLI gets it too.

Planned: tools that write (`export`, `generate`, `upgrade`) with explicit arguments and the client's confirmation per
call, and a hosted read-only server on morphical.io over the core data for clients without a local process.
