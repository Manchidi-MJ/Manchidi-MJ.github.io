import { isApprovedPeerRequest } from "./peer-policy.js";

export class AssistantMount {
  static GREETING = "I can find public UL resources, explain what a linked source says, and help you keep useful links in a tab-local arrival plan. I am independent and cannot verify individual eligibility or complete university tasks.";

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const {boot} = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      const engine = booted.engine;
      const defaultConsent = typeof engine.onConsent === "function"
        ? engine.onConsent
        : async () => "decline";
      engine.onConsent = async (info) => {
        if (!isApprovedPeerRequest(info)) {
          console.warn("UniConnect blocked an external request that did not match its fixed, non-personal peer query.");
          status.textContent = "UniConnect blocked a peer request because its destination or message did not match the reviewed, non-personal request.";
          return "decline";
        }
        const decision = await defaultConsent.call(engine, info);
        return decision === "allow" ? "allow" : "decline";
      };

      const needsKey = AssistantMount.needsKey(engine);
      status.textContent = needsKey
        ? "The source library and checklist are ready. Add your own AI provider setup below to use chat."
        : "The source library, checklist and assistant are connected.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      return engine;
    } catch (error) {
      status.textContent = "The assistant could not load. The resource library and checklist remain available.";
      console.error("UniConnect assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
