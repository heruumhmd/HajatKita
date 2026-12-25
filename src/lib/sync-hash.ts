export function sortKeysRecursively(obj: unknown): unknown {
  if (obj === null || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(sortKeysRecursively);
  const record = obj as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    if (record[key] !== undefined) {
      sorted[key] = sortKeysRecursively(record[key]);
    }
  }
  return sorted;
}

export function canonicalizePlanPayload(p: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!p) return {};
  const wedding = p.wedding as Record<string, unknown> | undefined;
  const weddingClean = wedding
    ? {
        ...wedding,
        version: undefined,
        id: undefined,
        partnerInfo: undefined,
        couple: undefined,
      }
    : undefined;

  const base: Record<string, unknown> = {
    wedding: weddingClean,
    savingContributions: Array.isArray(p.savingContributions) ? p.savingContributions : [],
    checklist: Array.isArray(p.checklist) ? p.checklist : [],
    seserahan: Array.isArray(p.seserahan) ? p.seserahan : [],
    postWedding: Array.isArray(p.postWedding) ? p.postWedding : [],
    guests: Array.isArray(p.guests) ? p.guests : [],
    familyQuota: p.familyQuota || {
      venueCapacity: 500,
      groomQuota: 125,
      brideQuota: 125,
      groomParentsQuota: 125,
      brideParentsQuota: 125,
      costPerPax: 85000,
    },
    rundown: Array.isArray(p.rundown) ? p.rundown : [],
    budgetCategories: Array.isArray(p.budgetCategories) ? p.budgetCategories : [],
    vendors: Array.isArray(p.vendors) ? p.vendors : [],
    alignmentTopics: Array.isArray(p.alignmentTopics) ? p.alignmentTopics : [],
    adminSteps: Array.isArray(p.adminSteps) ? p.adminSteps : [],
    activityLogs: Array.isArray(p.activityLogs) ? p.activityLogs : [],
    lifeGoals: Array.isArray(p.lifeGoals) ? p.lifeGoals : [],
    deletedItemIds: Array.isArray(p.deletedItemIds) ? p.deletedItemIds : [],
  };

  if (p.user !== undefined) {
    base.user = p.user;
  }

  return base;
}

export function hashPayload(p: Record<string, unknown> | null | undefined): string {
  if (!p) return "";
  const canonical = canonicalizePlanPayload(p);
  const normalized = sortKeysRecursively(canonical);
  return JSON.stringify(normalized);
}
