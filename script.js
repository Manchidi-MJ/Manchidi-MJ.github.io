class StudentGuide {
  static start(store) {
    StudentGuide.store = store;
    StudentGuide.resourceGrid = document.querySelector("#resource-grid");
    StudentGuide.resourceCount = document.querySelector("#resource-count");
    StudentGuide.searchForm = document.querySelector("#resource-search-form");
    StudentGuide.searchInput = document.querySelector("#resource-search");
    StudentGuide.categorySelect = document.querySelector("#resource-category");
    StudentGuide.resultsStatus = document.querySelector("#resource-results-status");
    StudentGuide.planItems = document.querySelector("#arrival-plan-items");
    StudentGuide.planCount = document.querySelector("#plan-count");
    StudentGuide.planEmpty = document.querySelector("#arrival-plan-empty");
    StudentGuide.planStatus = document.querySelector("#plan-status");

    StudentGuide.searchForm.addEventListener("submit", StudentGuide.onSearch);
    StudentGuide.searchInput.addEventListener("input", StudentGuide.renderResources);
    StudentGuide.categorySelect.addEventListener("change", StudentGuide.renderResources);
    window.addEventListener("uniconnect:arrival-plan-change", () => {
      StudentGuide.renderResources();
      StudentGuide.renderPlan();
    });
    StudentGuide.searchForm.addEventListener("reset", () => {
      setTimeout(StudentGuide.renderResources, 0);
    });

    StudentGuide.renderResources();
    StudentGuide.renderPlan();
  }

  static showCatalogFailure(error) {
    console.error("UniConnect resource catalog startup failed", error);
    const resourceGrid = document.querySelector("#resource-grid");
    const resourceCount = document.querySelector("#resource-count");
    const resultsStatus = document.querySelector("#resource-results-status");
    const planStatus = document.querySelector("#plan-status");
    resourceCount.textContent = "0";
    resultsStatus.textContent = "The public resource library could not load.";
    resourceGrid.replaceChildren(StudentGuide.message(
      "The public resource library could not load. Reload the page or try again later.",
      "empty-results",
    ));
    planStatus.textContent = "The arrival checklist is unavailable until the resource library loads.";
  }

  static onSearch(event) {
    event.preventDefault();
    StudentGuide.renderResources();
  }

  static formatDate(dateText) {
    const [year, month, day] = dateText.split("-").map(Number);
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, day)));
  }

  static renderResources() {
    const result = StudentGuide.store.getResources({
      query: StudentGuide.searchInput.value,
      category: StudentGuide.categorySelect.value,
    });
    StudentGuide.resourceGrid.replaceChildren();
    if (!result.ok) {
      StudentGuide.resourceCount.textContent = "0";
      StudentGuide.resultsStatus.textContent = result.reason;
      StudentGuide.resourceGrid.append(StudentGuide.message(result.reason, "empty-results"));
      return;
    }

    const plan = StudentGuide.store.getArrivalPlan();
    StudentGuide.resourceCount.textContent = String(result.resources.length);
    StudentGuide.resultsStatus.textContent = `${result.resources.length} resources found.`;
    if (!result.resources.length) {
      StudentGuide.resourceGrid.append(StudentGuide.message(
        "No resources match this search. Try a broader topic or clear the filters.",
        "empty-results",
      ));
      return;
    }

    for (const resource of result.resources) {
      StudentGuide.resourceGrid.append(StudentGuide.resourceCard(
        resource,
        plan.resources.some((saved) => saved.id === resource.id),
      ));
    }
  }

  static message(text, className) {
    const message = document.createElement("p");
    message.className = className;
    message.textContent = text;
    return message;
  }

  static resourceCard(resource, isSaved) {
    const card = document.createElement("article");
    card.className = "resource-card";
    card.id = `resource-${resource.id}`;

    const tag = document.createElement("span");
    tag.className = "resource-tag";
    tag.textContent = resource.category;

    const heading = document.createElement("h3");
    heading.textContent = resource.title;

    const summary = document.createElement("p");
    summary.className = "resource-summary";
    summary.textContent = resource.summary;

    const meta = document.createElement("p");
    meta.className = "resource-meta";
    const organization = document.createElement("strong");
    organization.textContent = resource.sourceOrganization;
    meta.append("Source: ", organization, document.createElement("br"));
    meta.append(`Verified ${StudentGuide.formatDate(resource.verifiedAt)}`);

    const details = document.createElement("details");
    const detailsSummary = document.createElement("summary");
    detailsSummary.textContent = "What this source says";
    const facts = document.createElement("ul");
    facts.className = "resource-facts";
    for (const fact of resource.facts) {
      const item = document.createElement("li");
      item.textContent = fact;
      facts.append(item);
    }
    details.append(detailsSummary, facts);

    const sourceLinks = document.createElement("div");
    sourceLinks.className = "source-links";
    for (const link of resource.links) {
      const anchor = document.createElement("a");
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = link.label;
      sourceLinks.append(anchor);
    }

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "button button-add";
    addButton.textContent = isSaved ? "Saved to plan" : "Add to my plan";
    addButton.disabled = isSaved;
    addButton.setAttribute("aria-label", `${isSaved ? "Saved" : "Add"} ${resource.title} ${isSaved ? "to the plan" : "to my arrival plan"}`);
    addButton.addEventListener("click", () => StudentGuide.addToPlan(resource.id));
    actions.append(addButton);

    card.append(tag, heading, summary, meta, details, sourceLinks, actions);
    return card;
  }

  static renderPlan() {
    const plan = StudentGuide.store.getArrivalPlan();
    StudentGuide.planCount.textContent = String(plan.resources.length);
    StudentGuide.planItems.replaceChildren();
    StudentGuide.planEmpty.hidden = plan.resources.length > 0;

    for (const resource of plan.resources) {
      const row = document.createElement("div");
      row.className = "plan-item";
      const anchor = document.createElement("a");
      anchor.href = `#resource-${resource.id}`;
      anchor.textContent = resource.title;
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "plan-remove";
      removeButton.textContent = "Remove";
      removeButton.setAttribute("aria-label", `Remove ${resource.title} from my arrival plan`);
      removeButton.addEventListener("click", () => StudentGuide.removeFromPlan(resource.id));
      row.append(anchor, removeButton);
      StudentGuide.planItems.append(row);
    }
  }

  static addToPlan(resourceId) {
    const current = StudentGuide.store.getArrivalPlan();
    const result = StudentGuide.store.addResourceToPlan({
      resourceId,
      expectedVersion: current.version,
    });
    StudentGuide.planStatus.textContent = result.ok ? result.message : result.reason;
  }

  static removeFromPlan(resourceId) {
    const current = StudentGuide.store.getArrivalPlan();
    const result = StudentGuide.store.removeResourceFromPlan({
      resourceId,
      expectedVersion: current.version,
    });
    StudentGuide.planStatus.textContent = result.ok ? result.message : result.reason;
  }
}

if (typeof document !== "undefined") {
  import("./student-resource-store.js")
    .then(({studentResourceStore}) => StudentGuide.start(studentResourceStore))
    .catch(StudentGuide.showCatalogFailure);
}
