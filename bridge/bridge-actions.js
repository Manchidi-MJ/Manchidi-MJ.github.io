import { SiteActions } from "../site-actions.js";

export class BridgeActions {
  static registerActions(actions) {
    actions.register({
      ...SiteActions.getStudentResourcesAction(),
      availability: "bridge",
      callerOrigins: ["*"],
    });
    actions.register({
      ...SiteActions.getStudentResourceDetailsAction(),
      availability: "bridge",
      callerOrigins: ["*"],
    });
  }
}

export const registerActions = BridgeActions.registerActions;
