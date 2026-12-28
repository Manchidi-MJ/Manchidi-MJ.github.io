# UniConnect

UniConnect is an independent, source-linked student-arrival guide focused on
public University of Limpopo information. It is not a university service and
does not claim university endorsement, access to student records, or the ability
to complete registration, payments, residence applications, or immigration
processes.

The current catalog is a small manually curated snapshot of public UL pages,
checked on 27 December 2026. Each resource carries its issuing organization,
source URL and verification date. Dates, fees, contacts, requirements and
availability may change; verify details with the university before acting.

## Run locally

From the `agentic-web` repository root:

```powershell
node skills/agentify-website/scripts/serve_site.mjs examples/uniconnect_agentified --host 127.0.0.1 --port 8084
```

Open the URL printed by the server. The resource search and checklist do not
need an AI provider. The checklist exists only in the current tab and is not
saved after reload.

To try chat with local Ollama, open **AI model settings** and set:

- API key: `ollama` (a placeholder; Ollama ignores this value)
- Model: `gemma4:e4b`
- Provider URL: `http://127.0.0.1:11434/v1`

The browser must be permitted to contact the local Ollama endpoint. For a public
visitor, `127.0.0.1` means that visitor's own computer and will work only if they
run Ollama there and the browser permits the request. Otherwise the visitor can
select a provider and use their own key. UniConnect does not include, proxy, or
fund an LLM key.

Gemma 4 E4B was functional in browser tests but slow for multi-step turns
(about 70–150 seconds observed); one post-decline summary reached the runtime's
90-second limit. Use a faster provider for a timed demo and keep its key out of
the recording.

## Build and test

```powershell
node skills/agentify-website/scripts/build_network.mjs examples/uniconnect_agentified/uniconnect.hocon --manifest examples/uniconnect_agentified/agent-manifest.json --check
node --test "examples/uniconnect_agentified/tests/*.test.mjs"
```

After changing `uniconnect.hocon` or the manifest, rebuild generated network and
discovery files by omitting `--check`. Do not edit generated artifacts by hand.

## Agent capabilities and boundaries

- Reads the cited public resource catalog and returns details with source links.
- Adds and removes resources in a tab-local checklist through site actions.
  Agent-triggered writes require an explicit browser confirmation.
- After explicit visitor request and per-contact consent, asks one independent
  student-mobility network a fixed generic question. A site-level gate rejects
  any other origin or request; no visitor text or private context is forwarded.
  Its answer is unverified and never represents UL policy.
- Shares only the public resource catalog with other agent sites through its
  read-only action bridge. It never shares the visitor's checklist.

The assistant sends chat messages and selected source data to the LLM provider
the visitor chooses. Do not enter credentials, student IDs, passport or visa
numbers, financial details, or sensitive health information. The site does not
provide legal, immigration, financial, medical, counselling, or emergency
advice.

Static-host deployment headers for CORS and CSP are in `_headers`. GitHub Pages
also uses the CSP meta fallback in `index.html`; `.nojekyll` preserves hidden
discovery files such as `.well-known`. A deployment must serve the published
network, manifest, links and action bridge over HTTPS and be checked in a real
browser before the site is considered public or interoperable.

## Public deployment

- Website: <https://manchidi-mj.github.io/>
- Source repository: <https://github.com/Manchidi-MJ/Manchidi-MJ.github.io>
- Network JSON: <https://manchidi-mj.github.io/uniconnect.network.json>
- Manifest: <https://manchidi-mj.github.io/agent-manifest.json>
- Discovery: <https://manchidi-mj.github.io/.well-known/nsdeploy.json>
- Full report PDF: <https://manchidi-mj.github.io/UniConnect-Full-Report.pdf>

The app-only contents of this folder are published from the `main` branch root
of the public repository. GitHub Pages applies CORS and HSTS; the page uses a
CSP meta policy because this host does not apply `_headers`. The live page and
discovery endpoints were verified after the accessibility release on
28 December 2026 (Pages workflow run 52201428601). The static site has no
MCP server. The independent peer's Allow path fetched its manifest and network
and reached remote execution, but timed out before a verified answer; no peer
response is claimed.

To publish future changes from the `agentic-web` repository root, run:

```powershell
git subtree push --prefix=examples/uniconnect_agentified uniconnect-pages main
```
