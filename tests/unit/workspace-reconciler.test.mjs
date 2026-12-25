import test from "node:test";
import assert from "node:assert/strict";
import {
  computeWorkspaceRichness,
  decidePairingPreview,
  extractScalarFieldsFromRow,
  reconcileWorkspacesForPairing,
} from "../../src/lib/workspace-reconciler.ts";
import { officialAdminSteps } from "../../src/lib/default-templates.ts";

test("Workspace Reconciler Unit Suite", async (t) => {
  await t.test("Ignores untouched default adminSteps and activityLogs in richness score", () => {
    const scalars = extractScalarFieldsFromRow({
      title: "Pernikahan Kita",
      groom_name: "Calon Suami",
      bride_name: "Calon Istri",
    });
    const metrics = computeWorkspaceRichness(scalars, {
      adminSteps: officialAdminSteps,
      activityLogs: [{ id: "a1", action: "Masuk akun" }],
    });
    assert.equal(metrics.contentItemCount, 0);
    assert.equal(metrics.profileFieldCount, 0);
    assert.equal(metrics.richnessScore, 0);
    assert.equal(metrics.hasMeaningfulData, false);
  });

  await t.test("Partner B richer vs empty Partner A auto-selects KEEP_JOINER without prompt", () => {
    const emptyA = extractScalarFieldsFromRow({ title: "Pernikahan Kita" });
    const richB = extractScalarFieldsFromRow({
      title: "Pernikahan Andi & Siti",
      city: "Surabaya",
      target_budget: 150000000,
      slug: "andi-siti",
    });
    const planB = {
      guests: [{ id: "g1", name: "Budi" }, { id: "g2", name: "Ani" }],
      budgetCategories: [{ id: "b1", name: "Catering" }],
    };

    const mA = computeWorkspaceRichness(emptyA, {}, "2026-01-01T00:00:00Z");
    const mB = computeWorkspaceRichness(richB, planB, "2026-01-02T00:00:00Z");
    const decision = decidePairingPreview(mA, mB);
    assert.equal(decision.requiresChoice, false);
    assert.equal(decision.richestSide, "JOINER");
    assert.equal(decision.recommendedStrategy, "KEEP_JOINER");

    const res = reconcileWorkspacesForPairing({
      targetScalars: emptyA,
      targetPlan: {},
      joinerScalars: richB,
      joinerPlan: planB,
      strategy: "AUTO",
      groomAccountName: "Andi",
      brideAccountName: "Siti",
    });
    assert.equal(res.resolvedStrategy, "KEEP_JOINER");
    assert.equal(res.slugSource, "JOINER");
    assert.equal(res.mergedScalars.city, "Surabaya");
    assert.equal(res.mergedScalars.slug, "andi-siti");
    assert.equal(res.mergedScalars.groomName, "Andi");
    assert.equal(res.mergedScalars.brideName, "Siti");
    assert.equal(res.mergedItemCount, 3);
  });

  await t.test("Both populated triggers requiresChoice and MERGE_RICHEST_PRIORITY keeps both unique items", () => {
    const scalarsA = extractScalarFieldsFromRow({
      city: "Bandung",
      wedding_date: "2026-12-12",
      target_budget: 120000000,
      slug: "a-slug",
    });
    const planA = {
      checklist: [
        { id: "c1", title: "Venue" },
        { id: "c2", title: "KUA" },
        { id: "c3", title: "MUA" },
      ],
      guests: [{ id: "g1", name: "Tamu A" }],
    };
    const scalarsB = extractScalarFieldsFromRow({
      city: "Jakarta",
      wedding_date: "2026-12-20",
      venue_name: "Balai Kartini",
      slug: "b-slug",
    });
    const planB = {
      seserahan: [{ id: "s1", name: "Mukena" }],
    };

    const mA = computeWorkspaceRichness(scalarsA, planA);
    const mB = computeWorkspaceRichness(scalarsB, planB);
    const decision = decidePairingPreview(mA, mB);
    assert.equal(decision.requiresChoice, true);
    assert.equal(decision.richestSide, "TARGET");
    assert.equal(decision.recommendedStrategy, "MERGE_RICHEST_PRIORITY");

    const merged = reconcileWorkspacesForPairing({
      targetScalars: scalarsA,
      targetPlan: planA,
      joinerScalars: scalarsB,
      joinerPlan: planB,
      strategy: "MERGE_RICHEST_PRIORITY",
      groomAccountName: "Raka",
      brideAccountName: "Dina",
    });
    assert.equal(merged.mergedScalars.city, "Bandung");
    assert.equal(merged.mergedScalars.weddingDate, "2026-12-12");
    assert.equal(merged.mergedScalars.venueName, "Balai Kartini");
    assert.equal(merged.mergedScalars.slug, "a-slug");
    assert.equal(merged.mergedItemCount, 5);
  });

  await t.test("Solo resetAt does not wipe the other partner's items on first pair", () => {
    const empty = extractScalarFieldsFromRow({});
    const res = reconcileWorkspacesForPairing({
      targetScalars: empty,
      targetPlan: { resetAt: 999999, checklist: [{ id: "t1", title: "Keep A" }] },
      joinerScalars: empty,
      joinerPlan: { guests: [{ id: "g1", name: "Keep B" }] },
      strategy: "MERGE_RICHEST_PRIORITY",
      preserveSharedResetAt: false,
      groomAccountName: "Raka",
      brideAccountName: "Dina",
    });
    assert.equal(res.mergedPlan.checklist?.length, 1);
    assert.equal(res.mergedPlan.guests?.length, 1);
  });
});
