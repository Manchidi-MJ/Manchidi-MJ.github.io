import { RESOURCE_CATEGORIES, STUDENT_RESOURCES } from "./student-data.js";

const SEARCH_STOP_WORDS = new Set([
  "a", "an", "and", "are", "at", "can", "does", "for", "from", "help", "how",
  "i", "in", "is", "it", "me", "my", "of", "on", "please", "show", "the",
  "to", "what", "where", "with", "you",
]);

function normalizeSearchText(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function copyResource(resource) {
  return {
    ...resource,
    facts: [...resource.facts],
    topics: [...resource.topics],
    links: resource.links.map((link) => ({...link})),
  };
}

function refusal(reason) {
  return {ok: false, reason};
}

export class StudentResourceStore {
  #planIds = [];
  #version = 0;

  getResources({query = "", category = ""} = {}) {
    if (typeof query !== "string" || query.length > 120) {
      return refusal("Search text must be a string of at most 120 characters.");
    }
    if (typeof category !== "string" || (category && !RESOURCE_CATEGORIES.includes(category))) {
      return refusal("Choose a category from the published resource list.");
    }
    const normalizedQuery = normalizeSearchText(query);
    const searchTerms = normalizedQuery
      .split(/\s+/)
      .filter((term) => term && !SEARCH_STOP_WORDS.has(term));
    const resources = STUDENT_RESOURCES.filter((resource) => {
      if (category && resource.category !== category) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const searchable = normalizeSearchText([
        resource.title,
        resource.category,
        resource.summary,
        ...resource.facts,
        ...resource.topics,
      ].join(" "));
      return searchTerms.every((term) => searchable.includes(term));
    });
    return {
      ok: true,
      query: query.trim(),
      category,
      resources: resources.map(copyResource),
    };
  }

  getResourceDetails({resourceId} = {}) {
    if (typeof resourceId !== "string") {
      return refusal("Choose a resource ID from the published resource list.");
    }
    const resource = STUDENT_RESOURCES.find((item) => item.id === resourceId);
    if (!resource) {
      return refusal("That resource is not in the published list.");
    }
    return {ok: true, resource: copyResource(resource)};
  }

  getArrivalPlan() {
    const resources = this.#planIds.map((id) =>
      copyResource(STUDENT_RESOURCES.find((item) => item.id === id)));
    return {
      ok: true,
      version: this.#version,
      storage: "This checklist exists only in this browser tab and is cleared when it is reloaded.",
      resources,
    };
  }

  #notifyPlanChange() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("uniconnect:arrival-plan-change"));
    }
  }

  addResourceToPlan({resourceId, expectedVersion} = {}) {
    const resource = STUDENT_RESOURCES.find((item) => item.id === resourceId);
    if (!resource) {
      return refusal("Choose a resource ID from the published resource list.");
    }
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return refusal("Read the current arrival plan and provide its version before adding a resource.");
    }
    if (expectedVersion !== this.#version) {
      return refusal("The arrival plan changed. Read it again before adding a resource.");
    }
    if (this.#planIds.includes(resourceId)) {
      return refusal("That resource is already in the arrival plan.");
    }
    this.#planIds.push(resourceId);
    this.#version += 1;
    this.#notifyPlanChange();
    return {
      ok: true,
      message: "Resource added to the browser-local arrival plan.",
      ...this.getArrivalPlan(),
    };
  }

  removeResourceFromPlan({resourceId, expectedVersion} = {}) {
    if (typeof resourceId !== "string" || !this.#planIds.includes(resourceId)) {
      return refusal("That resource is not in the arrival plan.");
    }
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return refusal("Read the current arrival plan and provide its version before removing a resource.");
    }
    if (expectedVersion !== this.#version) {
      return refusal("The arrival plan changed. Read it again before removing a resource.");
    }
    this.#planIds = this.#planIds.filter((id) => id !== resourceId);
    this.#version += 1;
    this.#notifyPlanChange();
    return {
      ok: true,
      message: "Resource removed from the browser-local arrival plan.",
      ...this.getArrivalPlan(),
    };
  }
}

export const studentResourceStore = new StudentResourceStore();
