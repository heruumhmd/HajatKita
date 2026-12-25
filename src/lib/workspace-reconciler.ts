import { mergePlanData, type MergeableRecord, type PlanData } from "@/lib/merge-plan-data";

export type PairMergeStrategy =
  | "AUTO"
  | "MERGE_RICHEST_PRIORITY"
  | "KEEP_RICHEST"
  | "KEEP_TARGET"
  | "KEEP_JOINER";

export type PairScenario =
  | "FIRST_PAIR"
  | "RECONNECT"
  | "NEW_PARTNER_ISOLATED"
  | "ALREADY_CONNECTED";

export interface WorkspaceModuleBreakdown {
  budget: number;
  savings: number;
  checklist: number;
  guests: number;
  vendors: number;
  seserahan: number;
  rundown: number;
  postWedding: number;
  lifeGoals: number;
  alignment: number;
  adminDone: number;
}

export interface WorkspaceScalarFields {
  title: string;
  groomName: string;
  brideName: string;
  weddingDate: string;
  city: string;
  targetBudget: number;
  currentSavings: number;
  slug: string;
  venueName: string;
  venueAddress: string;
  maharDetails: string;
  waliNikah: string;
  penghulu: string;
  saksiNikah: string;
}

export interface WorkspaceRichnessSummary {
  contentItemCount: number;
  profileFieldCount: number;
  richnessScore: number;
  hasMeaningfulData: boolean;
  updatedAtEpoch: number;
  breakdown: WorkspaceModuleBreakdown;
  weddingDate: string;
  city: string;
  targetBudget: number;
  venueName: string;
  slug: string;
}

export interface ReconcilePairParams {
  targetScalars: WorkspaceScalarFields;
  targetPlan: PlanData;
  targetUpdatedAt?: unknown;
  joinerScalars: WorkspaceScalarFields;
  joinerPlan: PlanData;
  joinerUpdatedAt?: unknown;
  strategy?: PairMergeStrategy;
  preserveSharedResetAt?: boolean;
  groomAccountName: string;
  brideAccountName: string;
}

export interface ReconcilePairResult {
  resolvedStrategy: Exclude<PairMergeStrategy, "AUTO">;
  richestSide: "TARGET" | "JOINER" | "TIE";
  mergedPlan: PlanData;
  mergedScalars: WorkspaceScalarFields;
  slugSource: "TARGET" | "JOINER" | "NONE";
  targetMetrics: WorkspaceRichnessSummary;
  joinerMetrics: WorkspaceRichnessSummary;
  mergedItemCount: number;
}

const PLACEHOLDER_NAMES = new Set([
  "",
  "calon suami",
  "calon istri",
  "calon pengantin",
  "saya",
  "mempelai pria",
  "mempelai wanita",
]);

function isMeaningfulName(name: string): boolean {
  const clean = name.trim().toLowerCase();
  return clean.length > 0 && !PLACEHOLDER_NAMES.has(clean);
}

function asArray(value: unknown): MergeableRecord[] {
  return Array.isArray(value) ? (value as MergeableRecord[]) : [];
}

function toEpochMs(value: unknown): number {
  if (!value) return 0;
  const ms = new Date(String(value)).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function stripResetAt(plan: PlanData, preserve: boolean): PlanData {
  if (preserve || typeof plan.resetAt !== "number") return plan;
  const copy: PlanData = { ...plan };
  delete copy.resetAt;
  return copy;
}

export function extractScalarFieldsFromRow(
  row: Record<string, unknown> | null | undefined
): WorkspaceScalarFields {
  if (!row) {
    return {
      title: "Pernikahan Kita",
      groomName: "",
      brideName: "",
      weddingDate: "",
      city: "",
      targetBudget: 0,
      currentSavings: 0,
      slug: "",
      venueName: "",
      venueAddress: "",
      maharDetails: "",
      waliNikah: "",
      penghulu: "",
      saksiNikah: "",
    };
  }

  return {
    title: String(row.title || "Pernikahan Kita").trim() || "Pernikahan Kita",
    groomName: String(row.groom_name ?? row.groomName ?? "").trim(),
    brideName: String(row.bride_name ?? row.brideName ?? "").trim(),
    weddingDate: String(row.wedding_date ?? row.weddingDate ?? "").trim(),
    city: String(row.city || "").trim(),
    targetBudget: Number(row.target_budget ?? row.targetBudget ?? 0) || 0,
    currentSavings: Number(row.current_savings ?? row.currentSavings ?? 0) || 0,
    slug: String(row.slug || "").trim().toLowerCase(),
    venueName: String(row.venue_name ?? row.venueName ?? "").trim(),
    venueAddress: String(row.venue_address ?? row.venueAddress ?? "").trim(),
    maharDetails: String(row.mahar_details ?? row.maharDetails ?? "").trim(),
    waliNikah: String(row.wali_nikah ?? row.waliNikah ?? "").trim(),
    penghulu: String(row.penghulu || "").trim(),
    saksiNikah: String(row.saksi_nikah ?? row.saksiNikah ?? "").trim(),
  };
}

export function computeWorkspaceRichness(
  scalars: WorkspaceScalarFields,
  planData: PlanData | null | undefined,
  updatedAt?: unknown
): WorkspaceRichnessSummary {
  const plan = planData || {};
  const lifeGoalsList = asArray(plan.lifeGoals);
  const depositCount = lifeGoalsList.reduce(
    (sum, g) => sum + (Array.isArray(g.deposits) ? g.deposits.length : 0),
    0
  );

  const alignmentCount = asArray(plan.alignmentTopics).filter((topic) => {
    const groomAns = typeof topic.groomAnswer === "string" ? topic.groomAnswer.trim() : "";
    const brideAns = typeof topic.brideAnswer === "string" ? topic.brideAnswer.trim() : "";
    const id = typeof topic.id === "string" ? topic.id : "";
    const isCustom = id.length > 0 && !id.startsWith("top-");
    return groomAns.length > 0 || brideAns.length > 0 || isCustom;
  }).length;

  const adminDoneCount = asArray(plan.adminSteps).reduce((sum, step) => {
    const reqs = Array.isArray(step.requirements) ? (step.requirements as MergeableRecord[]) : [];
    return sum + reqs.filter((r) => r.isDone === true).length;
  }, 0);

  const breakdown: WorkspaceModuleBreakdown = {
    budget: asArray(plan.budgetCategories).length,
    savings: asArray(plan.savingContributions).length,
    checklist: asArray(plan.checklist).length,
    guests: asArray(plan.guests).length,
    vendors: asArray(plan.vendors).length,
    seserahan: asArray(plan.seserahan).length,
    rundown: asArray(plan.rundown).length,
    postWedding: asArray(plan.postWedding).length,
    lifeGoals: lifeGoalsList.length + depositCount,
    alignment: alignmentCount,
    adminDone: adminDoneCount,
  };

  // Deliberately exclude activityLogs and unchecked default adminSteps
  const contentItemCount = Object.values(breakdown).reduce((sum, n) => sum + n, 0);

  let profileFieldCount = 0;
  if (scalars.weddingDate) profileFieldCount++;
  if (scalars.city) profileFieldCount++;
  if (scalars.targetBudget > 0) profileFieldCount++;
  if (scalars.venueName) profileFieldCount++;
  if (scalars.venueAddress) profileFieldCount++;
  if (scalars.slug) profileFieldCount++;
  if (scalars.maharDetails) profileFieldCount++;
  if (scalars.waliNikah) profileFieldCount++;
  if (scalars.penghulu) profileFieldCount++;
  if (scalars.saksiNikah) profileFieldCount++;
  if (isMeaningfulName(scalars.groomName)) profileFieldCount++;
  if (isMeaningfulName(scalars.brideName)) profileFieldCount++;

  const richnessScore = contentItemCount * 10 + profileFieldCount * 3;
  const hasMeaningfulData = contentItemCount > 0 || profileFieldCount > 0;

  return {
    contentItemCount,
    profileFieldCount,
    richnessScore,
    hasMeaningfulData,
    updatedAtEpoch: toEpochMs(updatedAt),
    breakdown,
    weddingDate: scalars.weddingDate,
    city: scalars.city,
    targetBudget: scalars.targetBudget,
    venueName: scalars.venueName,
    slug: scalars.slug,
  };
}

export function compareWorkspaceRichness(
  target: WorkspaceRichnessSummary,
  joiner: WorkspaceRichnessSummary
): "TARGET" | "JOINER" | "TIE" {
  if (target.richnessScore !== joiner.richnessScore) {
    return joiner.richnessScore > target.richnessScore ? "JOINER" : "TARGET";
  }
  if (target.contentItemCount !== joiner.contentItemCount) {
    return joiner.contentItemCount > target.contentItemCount ? "JOINER" : "TARGET";
  }
  if (target.profileFieldCount !== joiner.profileFieldCount) {
    return joiner.profileFieldCount > target.profileFieldCount ? "JOINER" : "TARGET";
  }
  if (target.updatedAtEpoch !== joiner.updatedAtEpoch) {
    return joiner.updatedAtEpoch > target.updatedAtEpoch ? "JOINER" : "TARGET";
  }
  return "TIE";
}

export function decidePairingPreview(
  target: WorkspaceRichnessSummary,
  joiner: WorkspaceRichnessSummary
): {
  requiresChoice: boolean;
  richestSide: "TARGET" | "JOINER" | "TIE";
  recommendedStrategy: Exclude<PairMergeStrategy, "AUTO">;
} {
  const richestSide = compareWorkspaceRichness(target, joiner);

  if (target.hasMeaningfulData && joiner.hasMeaningfulData) {
    return {
      requiresChoice: true,
      richestSide,
      recommendedStrategy: "MERGE_RICHEST_PRIORITY",
    };
  }
  if (joiner.hasMeaningfulData && !target.hasMeaningfulData) {
    return {
      requiresChoice: false,
      richestSide: "JOINER",
      recommendedStrategy: "KEEP_JOINER",
    };
  }
  if (target.hasMeaningfulData && !joiner.hasMeaningfulData) {
    return {
      requiresChoice: false,
      richestSide: "TARGET",
      recommendedStrategy: "KEEP_TARGET",
    };
  }
  return {
    requiresChoice: false,
    richestSide: "TIE",
    recommendedStrategy: "MERGE_RICHEST_PRIORITY",
  };
}

function pickText(primary: string, secondary: string): string {
  return primary.trim() || secondary.trim();
}

function pickPositiveNum(primary: number, secondary: number): number {
  return primary > 0 ? primary : secondary > 0 ? secondary : 0;
}

export function reconcileWorkspacesForPairing(
  params: ReconcilePairParams
): ReconcilePairResult {
  const {
    targetScalars,
    targetPlan,
    targetUpdatedAt,
    joinerScalars,
    joinerPlan,
    joinerUpdatedAt,
    strategy = "AUTO",
    preserveSharedResetAt = false,
    groomAccountName,
    brideAccountName,
  } = params;

  const targetMetrics = computeWorkspaceRichness(targetScalars, targetPlan, targetUpdatedAt);
  const joinerMetrics = computeWorkspaceRichness(joinerScalars, joinerPlan, joinerUpdatedAt);
  const previewDecision = decidePairingPreview(targetMetrics, joinerMetrics);
  const richestSide = previewDecision.richestSide;
  const resolvedStrategy: Exclude<PairMergeStrategy, "AUTO"> =
    strategy === "AUTO" ? previewDecision.recommendedStrategy : strategy;

  const effectiveWinner: "TARGET" | "JOINER" =
    richestSide === "JOINER" ? "JOINER" : "TARGET";

  let mergedPlan: PlanData;
  let mergedScalars: WorkspaceScalarFields;
  let slugSource: "TARGET" | "JOINER" | "NONE" = "NONE";

  if (resolvedStrategy === "KEEP_TARGET") {
    mergedPlan = targetPlan;
    mergedScalars = { ...targetScalars };
    slugSource = targetScalars.slug ? "TARGET" : "NONE";
  } else if (resolvedStrategy === "KEEP_JOINER") {
    mergedPlan = joinerPlan;
    mergedScalars = { ...joinerScalars };
    slugSource =
      joinerScalars.slug && joinerScalars.slug !== targetScalars.slug
        ? "JOINER"
        : joinerScalars.slug
        ? "TARGET"
        : "NONE";
  } else if (resolvedStrategy === "KEEP_RICHEST") {
    const useJoiner = effectiveWinner === "JOINER";
    mergedPlan = useJoiner ? joinerPlan : targetPlan;
    mergedScalars = useJoiner ? { ...joinerScalars } : { ...targetScalars };
    if (useJoiner && joinerScalars.slug) {
      slugSource = joinerScalars.slug !== targetScalars.slug ? "JOINER" : "TARGET";
    } else if (targetScalars.slug) {
      slugSource = "TARGET";
    }
  } else {
    // MERGE_RICHEST_PRIORITY: richer side passed 2nd so it wins ties; unique items from both survive
    const tPlan = stripResetAt(targetPlan, preserveSharedResetAt);
    const jPlan = stripResetAt(joinerPlan, preserveSharedResetAt);
    mergedPlan =
      effectiveWinner === "JOINER"
        ? mergePlanData(tPlan, jPlan)
        : mergePlanData(jPlan, tPlan);

    const primary = effectiveWinner === "JOINER" ? joinerScalars : targetScalars;
    const secondary = effectiveWinner === "JOINER" ? targetScalars : joinerScalars;
    const chosenSlug = pickText(primary.slug, secondary.slug).toLowerCase();

    if (chosenSlug) {
      if (chosenSlug === joinerScalars.slug && chosenSlug !== targetScalars.slug) {
        slugSource = "JOINER";
      } else {
        slugSource = "TARGET";
      }
    }

    const primaryTitle =
      primary.title && primary.title !== "Pernikahan Kita" ? primary.title : "";
    const secondaryTitle =
      secondary.title && secondary.title !== "Pernikahan Kita" ? secondary.title : "";

    mergedScalars = {
      title: primaryTitle || secondaryTitle || "Pernikahan Kita",
      groomName: pickText(primary.groomName, secondary.groomName),
      brideName: pickText(primary.brideName, secondary.brideName),
      weddingDate: pickText(primary.weddingDate, secondary.weddingDate),
      city: pickText(primary.city, secondary.city),
      targetBudget: pickPositiveNum(primary.targetBudget, secondary.targetBudget),
      currentSavings: pickPositiveNum(primary.currentSavings, secondary.currentSavings),
      slug: chosenSlug,
      venueName: pickText(primary.venueName, secondary.venueName),
      venueAddress: pickText(primary.venueAddress, secondary.venueAddress),
      maharDetails: pickText(primary.maharDetails, secondary.maharDetails),
      waliNikah: pickText(primary.waliNikah, secondary.waliNikah),
      penghulu: pickText(primary.penghulu, secondary.penghulu),
      saksiNikah: pickText(primary.saksiNikah, secondary.saksiNikah),
    };
  }

  // Reconcile groomName & brideName from real account names if missing/placeholder/corrupted
  const safeGroomAcc = isMeaningfulName(groomAccountName) ? groomAccountName.trim() : "";
  const safeBrideAcc = isMeaningfulName(brideAccountName) ? brideAccountName.trim() : "";
  const namesMatchCorrupted =
    Boolean(mergedScalars.groomName && mergedScalars.brideName) &&
    mergedScalars.groomName.toLowerCase() === mergedScalars.brideName.toLowerCase();

  if (!isMeaningfulName(mergedScalars.groomName) || namesMatchCorrupted) {
    mergedScalars.groomName = safeGroomAcc || mergedScalars.groomName;
  }
  if (!isMeaningfulName(mergedScalars.brideName) || namesMatchCorrupted) {
    mergedScalars.brideName = safeBrideAcc || mergedScalars.brideName;
  }

  const mergedMetrics = computeWorkspaceRichness(mergedScalars, mergedPlan);

  return {
    resolvedStrategy,
    richestSide,
    mergedPlan,
    mergedScalars,
    slugSource,
    targetMetrics,
    joinerMetrics,
    mergedItemCount: mergedMetrics.contentItemCount,
  };
}
