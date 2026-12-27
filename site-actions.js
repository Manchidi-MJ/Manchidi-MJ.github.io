import { RESOURCE_CATEGORIES, STUDENT_RESOURCES } from "./student-data.js";
import { studentResourceStore } from "./student-resource-store.js";

export class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getStudentResourcesAction());
    actions.register(SiteActions.getStudentResourceDetailsAction());
    actions.register(SiteActions.getArrivalPlanAction());
    actions.register(SiteActions.addResourceToPlanAction());
    actions.register(SiteActions.removeResourceFromPlanAction());
  }

  static getStudentResourcesAction() {
    return {
      name: "get_student_resources",
      description: "Search the curated public student-resource catalog by words or category. Returns official-source summaries, links, and the date each record was checked. Use this before answering specific university questions. An empty result means the catalog has no matching source.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 120,
            description: "Short topic keywords, not a student number, password, document number, or other personal detail.",
          },
          category: {
            type: "string",
            enum: RESOURCE_CATEGORIES,
            description: "Optional exact category from the resource catalog.",
          },
        },
      },
      execute: (args) => studentResourceStore.getResources(args),
    };
  }

  static getStudentResourceDetailsAction() {
    return {
      name: "get_student_resource_details",
      description: "Return one published resource's source-attributed facts, verification date, and official links. Use only an ID from website_get_student_resources; do not infer missing university policy.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["resourceId"],
        properties: {
          resourceId: {
            type: "string",
            enum: STUDENT_RESOURCES.map((resource) => resource.id),
            description: "Exact resource ID from website_get_student_resources.",
          },
        },
      },
      execute: (args) => studentResourceStore.getResourceDetails(args),
    };
  }

  static getArrivalPlanAction() {
    return {
      name: "get_arrival_plan",
      description: "Read the current browser-local arrival checklist and its version. Call it in the same turn before a checklist change; old tool results are not retained across visitor messages.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => studentResourceStore.getArrivalPlan(),
    };
  }

  static addResourceToPlanAction() {
    return {
      name: "add_resource_to_plan",
      description: "Call only when the visitor asks to save a resource. First read website_get_arrival_plan in the same turn and pass its current version. The browser asks the visitor to confirm before this local checklist write. The visitor can remove the item later.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["resourceId", "expectedVersion"],
        properties: {
          resourceId: {
            type: "string",
            enum: STUDENT_RESOURCES.map((resource) => resource.id),
            description: "Exact resource ID from website_get_student_resources.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The current checklist version from website_get_arrival_plan in this turn.",
          },
        },
      },
      execute: (args) => studentResourceStore.addResourceToPlan(args),
    };
  }

  static removeResourceFromPlanAction() {
    return {
      name: "remove_resource_from_plan",
      description: "Call only when the visitor asks to remove a saved resource. First read website_get_arrival_plan in the same turn and pass its current version. The browser asks the visitor to confirm before this local checklist write.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["resourceId", "expectedVersion"],
        properties: {
          resourceId: {
            type: "string",
            enum: STUDENT_RESOURCES.map((resource) => resource.id),
            description: "Exact resource ID currently in website_get_arrival_plan.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The current checklist version from website_get_arrival_plan in this turn.",
          },
        },
      },
      execute: (args) => studentResourceStore.removeResourceFromPlan(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
