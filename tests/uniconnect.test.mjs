import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { ActionRegistry } from "../runtime/actions.js";
import { dispatchToolCall, websiteToolRefusal } from "../runtime/runner.js";
import { SAFE_PEER_REQUEST, PEER_NETWORK_URL, isApprovedPeerRequest } from "../peer-policy.js";
import { SiteActions } from "../site-actions.js";
import { BridgeActions } from "../bridge/bridge-actions.js";
import { StudentResourceStore } from "../student-resource-store.js";
import { RESOURCE_CATEGORIES, STUDENT_RESOURCES } from "../student-data.js";

const SITE_BASE = "https://uniconnect.example";
const NETWORK_NAME = "uniconnect";

test("catalog search is case-insensitive, filterable, and rejects invalid inputs", () => {
  const store = new StudentResourceStore();
  const search = store.getResources({
    query: "FIRST-TIME",
    category: "Registration",
  });
  assert.equal(search.ok, true);
  assert.deepEqual(search.resources.map((resource) => resource.id), ["registration-2027-first-time"]);

  const naturalLanguageQuery = store.getResources({
    query: "first-time undergraduate 2027",
    category: "Registration",
  });
  assert.deepEqual(naturalLanguageQuery.resources.map((resource) => resource.id), ["registration-2027-first-time"]);
  assert.equal(store.getResources({query: "a".repeat(121)}).ok, false);
  assert.equal(store.getResources({category: "Unlisted"}).ok, false);
});

test("resource details return defensive copies", () => {
  const store = new StudentResourceStore();
  const result = store.getResourceDetails({resourceId: "student-counselling-and-wellbeing"});
  assert.equal(result.ok, true);
  result.resource.facts.push("Injected text");
  result.resource.links[0].url = "https://attacker.example";

  const reread = store.getResourceDetails({resourceId: "student-counselling-and-wellbeing"});
  assert.equal(reread.resource.facts.includes("Injected text"), false);
  assert.equal(reread.resource.links[0].url, "https://www.ul.ac.za/student-counselling/");
  assert.equal(store.getResourceDetails({resourceId: "not-published"}).ok, false);
});

test("arrival-plan writes require the current version and a published resource", () => {
  const store = new StudentResourceStore();
  const initial = store.getArrivalPlan();
  const added = store.addResourceToPlan({
    resourceId: "orientation-and-student-support",
    expectedVersion: initial.version,
  });
  assert.equal(added.ok, true);
  assert.equal(added.version, 1);

  const stale = store.addResourceToPlan({
    resourceId: "university-library",
    expectedVersion: initial.version,
  });
  assert.equal(stale.ok, false);
  assert.match(stale.reason, /changed/);
  assert.equal(store.getArrivalPlan().resources.length, 1);

  const removed = store.removeResourceFromPlan({
    resourceId: "orientation-and-student-support",
    expectedVersion: added.version,
  });
  assert.equal(removed.ok, true);
  assert.equal(removed.resources.length, 0);
  assert.equal(store.addResourceToPlan({resourceId: "unknown", expectedVersion: removed.version}).ok, false);
});

test("successful plan writes notify the page, but rejected writes do not", () => {
  const hadWindow = Object.hasOwn(globalThis, "window");
  const previousWindow = globalThis.window;
  const events = [];
  globalThis.window = {
    dispatchEvent(event) {
      events.push(event.type);
      return true;
    },
  };
  try {
    const store = new StudentResourceStore();
    assert.equal(store.addResourceToPlan({resourceId: "missing", expectedVersion: 0}).ok, false);
    assert.deepEqual(events, []);
    const added = store.addResourceToPlan({
      resourceId: "registration-2027-first-time",
      expectedVersion: 0,
    });
    assert.equal(added.ok, true);
    const removed = store.removeResourceFromPlan({
      resourceId: "registration-2027-first-time",
      expectedVersion: added.version,
    });
    assert.equal(removed.ok, true);
    assert.deepEqual(events, ["uniconnect:arrival-plan-change", "uniconnect:arrival-plan-change"]);
  } finally {
    if (hadWindow) {
      globalThis.window = previousWindow;
    } else {
      delete globalThis.window;
    }
  }
});

test("all registered actions use the published safe schema and manifest allow-list", () => {
  const registered = [];
  SiteActions.registerActions({register: (action) => registered.push(action)});
  assert.equal(registered.length, 5);
  assert.deepEqual(registered.map((action) => action.name), [
    "get_student_resources",
    "get_student_resource_details",
    "get_arrival_plan",
    "add_resource_to_plan",
    "remove_resource_from_plan",
  ]);

  const registry = new ActionRegistry();
  for (const action of registered) {
    registry.register({base: SITE_BASE, network: NETWORK_NAME}, action);
  }
  assert.deepEqual(
    registered.map((action) => action.name).filter((name) => actionEffect(registered, name) !== "read"),
    ["add_resource_to_plan", "remove_resource_from_plan"],
  );
  assert.equal(new Set(RESOURCE_CATEGORIES).size, RESOURCE_CATEGORIES.length);
  assert.ok(STUDENT_RESOURCES.length >= 1);
});

function actionEffect(actions, name) {
  return actions.find((action) => action.name === name).effect;
}

test("only the exact reviewed peer host and fixed short prompt pass the gate", async () => {
  assert.ok(SAFE_PEER_REQUEST.length <= 140);
  const hocon = await readFile(new URL("../uniconnect.hocon", import.meta.url), "utf8");
  assert.ok(hocon.includes(`"${SAFE_PEER_REQUEST}"`));
  const allowed = {
    peerOrigin: new URL(PEER_NETWORK_URL).host,
    requestText: SAFE_PEER_REQUEST,
  };
  assert.equal(isApprovedPeerRequest(allowed), true);
  assert.equal(isApprovedPeerRequest({...allowed, peerOrigin: `evil.${allowed.peerOrigin}`}), false);
  assert.equal(isApprovedPeerRequest({...allowed, requestText: `${SAFE_PEER_REQUEST} visitor email: a@b.test`}), false);
  assert.equal(isApprovedPeerRequest(null), false);
});

test("the public bridge exposes only read-only catalog actions", () => {
  const shared = [];
  BridgeActions.registerActions({register: (action) => shared.push(action)});
  assert.deepEqual(shared.map((action) => action.name), [
    "get_student_resources",
    "get_student_resource_details",
  ]);
  assert.ok(shared.every((action) => action.availability === "bridge" && action.effect === "read"));
});

test("browser runtime validates the generated network and discovery artifacts", async () => {
  const folder = new URL("../", import.meta.url);
  const networkConfig = JSON.parse(await readFile(new URL("uniconnect.network.json", folder), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("agent-manifest.json", folder), "utf8"));
  const links = JSON.parse(await readFile(new URL("links.json", folder), "utf8"));
  const network = new AgentNetwork(networkConfig, NETWORK_NAME);

  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(manifest.networks[0].name, NETWORK_NAME);
  assert.ok(manifest.actions.agentTools.includes("add_resource_to_plan"));
  assert.ok(manifest.allowed_peers.includes(new URL(PEER_NETWORK_URL).origin));
  assert.ok(links.networks[NETWORK_NAME]);
});

test("static publishing preserves discovery files and applies the CSP fallback", async () => {
  const folder = new URL("../", import.meta.url);
  const html = await readFile(new URL("index.html", folder), "utf8");
  const noJekyll = await readFile(new URL(".nojekyll", folder), "utf8");

  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /require-trusted-types-for 'script'/);
  assert.ok(noJekyll.trim().length > 0);
});

test("page offers keyboard access and concise screen-reader search updates", async () => {
  const folder = new URL("../", import.meta.url);
  const html = await readFile(new URL("index.html", folder), "utf8");
  const styles = await readFile(new URL("styles.css", folder), "utf8");

  assert.match(html, /class="skip-link" href="#main"/);
  assert.match(html, /<main id="main" tabindex="-1">/);
  assert.match(html, /<label for="resource-search">/);
  assert.match(html, /id="resource-results-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="resource-grid" class="resource-grid"/);
  assert.doesNotMatch(html, /id="resource-grid"[^>]*aria-live=/);
  assert.match(styles, /:focus-visible\s*\{\s*outline:/);
});

test("public report PDF is present and starts with a PDF signature", async () => {
  const pdf = await readFile(new URL("../UniConnect-Full-Report.pdf", import.meta.url));

  assert.ok(pdf.length > 10000);
  assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
  assert.match(pdf.toString("latin1"), /%%EOF\s*$/);
});

test("runtime refuses checklist writes without confirmation and respects a decline", async () => {
  const store = new StudentResourceStore();
  const registry = new ActionRegistry();
  const action = {
    name: "add_to_plan",
    description: "Add a published resource to the temporary plan.",
    effect: "write",
    availability: "local-only",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["resourceId", "expectedVersion"],
      properties: {
        resourceId: {type: "string", enum: STUDENT_RESOURCES.map(({id}) => id)},
        expectedVersion: {type: "integer", minimum: 0},
      },
    },
    execute: (args) => store.addResourceToPlan(args),
  };
  const ref = registry.register({base: SITE_BASE, network: NETWORK_NAME}, action);
  const manifest = {actions: {agentTools: ["add_to_plan"]}};
  const context = {
    actions: registry,
    baseOrigin: SITE_BASE,
    displayOrigin: new URL(SITE_BASE).host,
    isTop: true,
    manifest,
    network: {name: NETWORK_NAME},
    trace: {note() {}},
  };
  const call = {kind: "website", ref};
  const args = {resourceId: "registration-2027-first-time", expectedVersion: 0};

  assert.match(websiteToolRefusal(context, registry.entries.get(ref)), /confirmation dialog/);
  await assert.rejects(dispatchToolCall(context, call, args, null, []), /not callable/);
  assert.equal(store.getArrivalPlan().resources.length, 0);

  context.confirmWebsiteActions = async () => false;
  const declined = await dispatchToolCall(context, call, args, null, []);
  assert.equal(declined.status, "cancelled");
  assert.equal(store.getArrivalPlan().resources.length, 0);
});
