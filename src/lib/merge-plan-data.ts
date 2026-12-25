/**
 * Smart Reconciliation & Bi-directional Merge Utility for HajatKita
 *
 * Guarantees:
 * 1. Server reset (higher resetAt) authoritatively wins without resurrecting cleared items.
 * 2. Items missing on one side (without tombstone) are preserved (union merge).
 * 3. Deleted items tracked in deletedItemIds are never resurrected.
 * 4. Per-item _updatedAt LWW resolution breaks ties deterministically toward incoming/remote.
 * 5. AlignmentTopic groomAnswer/brideAnswer merge independently via groomUpdatedAt/brideUpdatedAt.
 */

export type MergeableRecord = {
  id?: string;
  _updatedAt?: number;
  [key: string]: unknown;
};

export interface PlanData {
  resetAt?: number;
  savingContributions?: MergeableRecord[];
  checklist?: MergeableRecord[];
  seserahan?: MergeableRecord[];
  postWedding?: MergeableRecord[];
  guests?: MergeableRecord[];
  familyQuota?: MergeableRecord;
  rundown?: MergeableRecord[];
  budgetCategories?: MergeableRecord[];
  vendors?: MergeableRecord[];
  alignmentTopics?: MergeableRecord[];
  adminSteps?: MergeableRecord[];
  activityLogs?: MergeableRecord[];
  lifeGoals?: MergeableRecord[];
  deletedItemIds?: string[];
}

const MAX_TOMBSTONES = 500;
const MAX_ACTIVITY_LOGS = 200;

function normalizeKey(str: unknown): string {
  if (typeof str !== "string") return "";
  return str.toLowerCase().trim().replace(/\s+/g, " ");
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asRecordArray(value: unknown): MergeableRecord[] {
  return Array.isArray(value) ? (value as MergeableRecord[]) : [];
}

function isPlainRecord(value: unknown): value is MergeableRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Merges two generic entity lists by ID and optional fallback key,
 * respecting deletedItemIds tombstones and _updatedAt timestamps.
 */
export function mergeEntityList<T extends MergeableRecord>(
  existingList: T[] = [],
  incomingList: T[] = [],
  fallbackKeyField?: string,
  deletedIdsSet?: Set<string>
): T[] {
  const result: T[] = [];
  const seenIds = new Set<string>();
  const seenFallbackKeys = new Set<string>();

  const isDeleted = (id?: string) => {
    if (!id || !deletedIdsSet) return false;
    return deletedIdsSet.has(id);
  };

  const getFallbackKey = (item: T): string => {
    if (!fallbackKeyField) return "";
    return normalizeKey(item[fallbackKeyField]);
  };

  const incomingById = new Map<string, T>();
  const incomingByFallback = new Map<string, T>();

  for (const inc of incomingList) {
    if (!inc) continue;
    if (inc.id && !isDeleted(inc.id)) {
      incomingById.set(inc.id, inc);
    }
    const fk = getFallbackKey(inc);
    if (fk) {
      incomingByFallback.set(fk, inc);
    }
  }

  for (const ex of existingList) {
    if (!ex) continue;
    if (ex.id && isDeleted(ex.id)) continue;

    const fk = getFallbackKey(ex);
    let matchedIncoming: T | undefined;

    if (ex.id && incomingById.has(ex.id)) {
      matchedIncoming = incomingById.get(ex.id);
    } else if (!ex.id && fk && incomingByFallback.has(fk)) {
      matchedIncoming = incomingByFallback.get(fk);
    }

    if (matchedIncoming) {
      const exUpdatedAt = asNumber(ex._updatedAt);
      const incUpdatedAt = asNumber(matchedIncoming._updatedAt);
      const existingIsNewer =
        exUpdatedAt !== null && incUpdatedAt !== null && exUpdatedAt > incUpdatedAt;

      const merged: MergeableRecord = existingIsNewer
        ? { ...matchedIncoming, ...ex }
        : { ...ex, ...matchedIncoming };

      merged.id = ex.id || matchedIncoming.id;

      for (const boolKey of ["isPurchased", "isAcquired", "completed", "isDone", "isPaid"] as const) {
        if (boolKey in ex || boolKey in matchedIncoming) {
          merged[boolKey] = existingIsNewer
            ? (ex[boolKey] ?? matchedIncoming[boolKey])
            : (matchedIncoming[boolKey] ?? ex[boolKey]);
        }
      }

      if (!existingIsNewer && ex.notes !== undefined && matchedIncoming.notes === undefined) {
        merged.notes = ex.notes;
      }
      if (!existingIsNewer && ex.note !== undefined && matchedIncoming.note === undefined) {
        merged.note = ex.note;
      }

      // Per-field merge for alignment topics (supports clearing answers to "" when timestamped)
      if ("groomAnswer" in ex || "groomAnswer" in matchedIncoming) {
        const exGroomTs = asNumber(ex.groomUpdatedAt) ?? exUpdatedAt;
        const incGroomTs = asNumber(matchedIncoming.groomUpdatedAt) ?? incUpdatedAt;
        if (exGroomTs !== null && incGroomTs !== null) {
          if (exGroomTs > incGroomTs) {
            merged.groomAnswer = ex.groomAnswer;
            merged.groomUpdatedAt = exGroomTs;
          } else {
            merged.groomAnswer = matchedIncoming.groomAnswer;
            merged.groomUpdatedAt = incGroomTs;
          }
        } else if (incGroomTs !== null) {
          merged.groomAnswer = matchedIncoming.groomAnswer;
          merged.groomUpdatedAt = incGroomTs;
        } else if (exGroomTs !== null) {
          merged.groomAnswer = ex.groomAnswer;
          merged.groomUpdatedAt = exGroomTs;
        } else {
          const exVal = typeof ex.groomAnswer === "string" ? ex.groomAnswer : "";
          const incVal = typeof matchedIncoming.groomAnswer === "string" ? matchedIncoming.groomAnswer : "";
          merged.groomAnswer = incVal.trim() !== "" ? incVal : exVal;
        }
      }
      if ("brideAnswer" in ex || "brideAnswer" in matchedIncoming) {
        const exBrideTs = asNumber(ex.brideUpdatedAt) ?? exUpdatedAt;
        const incBrideTs = asNumber(matchedIncoming.brideUpdatedAt) ?? incUpdatedAt;
        if (exBrideTs !== null && incBrideTs !== null) {
          if (exBrideTs > incBrideTs) {
            merged.brideAnswer = ex.brideAnswer;
            merged.brideUpdatedAt = exBrideTs;
          } else {
            merged.brideAnswer = matchedIncoming.brideAnswer;
            merged.brideUpdatedAt = incBrideTs;
          }
        } else if (incBrideTs !== null) {
          merged.brideAnswer = matchedIncoming.brideAnswer;
          merged.brideUpdatedAt = incBrideTs;
        } else if (exBrideTs !== null) {
          merged.brideAnswer = ex.brideAnswer;
          merged.brideUpdatedAt = exBrideTs;
        } else {
          const exVal = typeof ex.brideAnswer === "string" ? ex.brideAnswer : "";
          const incVal = typeof matchedIncoming.brideAnswer === "string" ? matchedIncoming.brideAnswer : "";
          merged.brideAnswer = incVal.trim() !== "" ? incVal : exVal;
        }
        if (
          typeof merged.groomAnswer === "string" &&
          typeof merged.brideAnswer === "string" &&
          merged.groomAnswer.trim() !== "" &&
          merged.brideAnswer.trim() !== "" &&
          merged.groomAnswer.trim().toLowerCase() === merged.brideAnswer.trim().toLowerCase()
        ) {
          merged.isAgreed = true;
        }
      }

      if (Array.isArray(ex.deposits) || Array.isArray(matchedIncoming.deposits)) {
        const mergedDeposits = mergeEntityList(
          asRecordArray(ex.deposits),
          asRecordArray(matchedIncoming.deposits),
          undefined,
          deletedIdsSet
        );
        merged.deposits = mergedDeposits;
        merged.currentAmount = mergedDeposits.reduce(
          (acc, d) => acc + (Number(d.amount) || 0),
          0
        );
      }

      if (Array.isArray(ex.requirements) || Array.isArray(matchedIncoming.requirements)) {
        merged.requirements = mergeEntityList(
          asRecordArray(ex.requirements),
          asRecordArray(matchedIncoming.requirements),
          "title",
          deletedIdsSet
        );
      }

      if (Array.isArray(ex.items) || Array.isArray(matchedIncoming.items)) {
        merged.items = mergeEntityList(
          asRecordArray(ex.items),
          asRecordArray(matchedIncoming.items),
          "name",
          deletedIdsSet
        );
      }

      if (Array.isArray(ex.stages) || Array.isArray(matchedIncoming.stages)) {
        merged.stages = mergeEntityList(
          asRecordArray(ex.stages),
          asRecordArray(matchedIncoming.stages),
          "name",
          deletedIdsSet
        );
      }

      result.push(merged as T);
      if (merged.id && typeof merged.id === "string") seenIds.add(merged.id);
      if (fk) seenFallbackKeys.add(fk);
    } else {
      result.push(ex);
      if (ex.id) seenIds.add(ex.id);
      if (fk) seenFallbackKeys.add(fk);
    }
  }

  for (const inc of incomingList) {
    if (!inc) continue;
    if (inc.id && isDeleted(inc.id)) continue;
    if (inc.id && seenIds.has(inc.id)) continue;
    const fk = getFallbackKey(inc);
    if (!inc.id && fk && seenFallbackKeys.has(fk)) continue;

    if (Array.isArray(inc.deposits) && deletedIdsSet && deletedIdsSet.size > 0) {
      const filteredDeposits = asRecordArray(inc.deposits).filter(
        (d) => !d.id || !deletedIdsSet.has(d.id)
      );
      const next: MergeableRecord = {
        ...inc,
        deposits: filteredDeposits,
        currentAmount: filteredDeposits.reduce((acc, d) => acc + (Number(d.amount) || 0), 0),
      };
      result.push(next as T);
    } else {
      result.push(inc);
    }
    if (inc.id) seenIds.add(inc.id);
    if (fk) seenFallbackKeys.add(fk);
  }

  return result;
}

export function mergeActivityLogs(
  existingLogs: MergeableRecord[] = [],
  incomingLogs: MergeableRecord[] = [],
  deletedIdsSet?: Set<string>
): MergeableRecord[] {
  return mergeEntityList(existingLogs, incomingLogs, undefined, deletedIdsSet)
    .sort((a, b) => (asNumber(b.timestamp) ?? 0) - (asNumber(a.timestamp) ?? 0))
    .slice(0, MAX_ACTIVITY_LOGS);
}

export function mergeAlignmentTopics(
  existingTopics: MergeableRecord[] = [],
  incomingTopics: MergeableRecord[] = [],
  deletedIdsSet?: Set<string>
): MergeableRecord[] {
  return mergeEntityList(existingTopics, incomingTopics, "question", deletedIdsSet);
}

/**
 * Bi-directional merge between existing DB PlanData and incoming client PlanData.
 */
export function mergePlanData(
  existingPlan: PlanData = {},
  incomingPlan: PlanData = {}
): PlanData {
  const existingResetAt = asNumber(existingPlan.resetAt) ?? 0;
  const incomingResetAt = asNumber(incomingPlan.resetAt) ?? 0;

  if (incomingResetAt > existingResetAt) {
    return {
      ...incomingPlan,
      resetAt: incomingResetAt,
      deletedItemIds: Array.isArray(incomingPlan.deletedItemIds)
        ? incomingPlan.deletedItemIds.slice(-MAX_TOMBSTONES)
        : [],
    };
  }
  if (existingResetAt > incomingResetAt) {
    return {
      ...existingPlan,
      resetAt: existingResetAt,
      deletedItemIds: Array.isArray(existingPlan.deletedItemIds)
        ? existingPlan.deletedItemIds.slice(-MAX_TOMBSTONES)
        : [],
    };
  }

  const deletedSet = new Set<string>();
  const addTombstones = (list?: string[]) => {
    if (!Array.isArray(list)) return;
    for (const id of list) {
      if (typeof id === "string" && id.trim()) {
        deletedSet.add(id.trim());
      }
    }
  };
  addTombstones(existingPlan.deletedItemIds);
  addTombstones(incomingPlan.deletedItemIds);

  const deletedList = Array.from(deletedSet);
  const cappedDeletedIds =
    deletedList.length > MAX_TOMBSTONES
      ? deletedList.slice(deletedList.length - MAX_TOMBSTONES)
      : deletedList;
  const effectiveDeletedSet = new Set(cappedDeletedIds);

  const mergedActivity = mergeEntityList(
    asRecordArray(existingPlan.activityLogs),
    asRecordArray(incomingPlan.activityLogs),
    undefined,
    effectiveDeletedSet
  )
    .sort((a, b) => (asNumber(b.timestamp) ?? 0) - (asNumber(a.timestamp) ?? 0))
    .slice(0, MAX_ACTIVITY_LOGS);

  const familyQuota = isPlainRecord(incomingPlan.familyQuota)
    ? isPlainRecord(existingPlan.familyQuota)
      ? { ...existingPlan.familyQuota, ...incomingPlan.familyQuota }
      : incomingPlan.familyQuota
    : existingPlan.familyQuota;

  return {
    ...(existingResetAt > 0 ? { resetAt: existingResetAt } : {}),
    savingContributions: mergeEntityList(
      asRecordArray(existingPlan.savingContributions),
      asRecordArray(incomingPlan.savingContributions),
      "label",
      effectiveDeletedSet
    ),
    checklist: mergeEntityList(
      asRecordArray(existingPlan.checklist),
      asRecordArray(incomingPlan.checklist),
      "title",
      effectiveDeletedSet
    ),
    seserahan: mergeEntityList(
      asRecordArray(existingPlan.seserahan),
      asRecordArray(incomingPlan.seserahan),
      "name",
      effectiveDeletedSet
    ),
    postWedding: mergeEntityList(
      asRecordArray(existingPlan.postWedding),
      asRecordArray(incomingPlan.postWedding),
      "name",
      effectiveDeletedSet
    ),
    guests: mergeEntityList(
      asRecordArray(existingPlan.guests),
      asRecordArray(incomingPlan.guests),
      "name",
      effectiveDeletedSet
    ),
    familyQuota,
    rundown: mergeEntityList(
      asRecordArray(existingPlan.rundown),
      asRecordArray(incomingPlan.rundown),
      "activity",
      effectiveDeletedSet
    ),
    budgetCategories: mergeEntityList(
      asRecordArray(existingPlan.budgetCategories),
      asRecordArray(incomingPlan.budgetCategories),
      "name",
      effectiveDeletedSet
    ),
    vendors: mergeEntityList(
      asRecordArray(existingPlan.vendors),
      asRecordArray(incomingPlan.vendors),
      "vendorName",
      effectiveDeletedSet
    ),
    alignmentTopics: mergeEntityList(
      asRecordArray(existingPlan.alignmentTopics),
      asRecordArray(incomingPlan.alignmentTopics),
      "question",
      effectiveDeletedSet
    ),
    adminSteps: mergeEntityList(
      asRecordArray(existingPlan.adminSteps),
      asRecordArray(incomingPlan.adminSteps),
      "stageName",
      effectiveDeletedSet
    ),
    activityLogs: mergedActivity,
    lifeGoals: mergeEntityList(
      asRecordArray(existingPlan.lifeGoals),
      asRecordArray(incomingPlan.lifeGoals),
      "title",
      effectiveDeletedSet
    ),
    deletedItemIds: cappedDeletedIds,
  };
}
