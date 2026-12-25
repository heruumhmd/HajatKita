import test from "node:test";
import assert from "node:assert/strict";
import {
  CUTE_CARDS,
  LEGACY_AVATAR_ALIAS_MAP,
  getCuteCard,
  resolveAvatarCardId,
} from "../../src/lib/cute-cards.ts";

test("Cute Cards / Editorial Nusantara Emblems Suite", async (t) => {
  await t.test("provides exactly 12 unique editorial emblems without emojis", () => {
    assert.equal(CUTE_CARDS.length, 12);
    const ids = new Set(CUTE_CARDS.map((c) => c.id));
    assert.equal(ids.size, 12);

    const emojiRegex = /\p{Extended_Pictographic}/u;
    for (const card of CUTE_CARDS) {
      assert.equal(emojiRegex.test(card.name), false, `Name contains emoji: ${card.name}`);
      assert.equal(emojiRegex.test(card.roleLabel), false, `Role contains emoji: ${card.roleLabel}`);
      assert.equal(emojiRegex.test(card.personality), false, `Personality contains emoji: ${card.personality}`);
      assert.equal(emojiRegex.test(card.quote), false, `Quote contains emoji: ${card.quote}`);
      assert.ok(card.monogram.length >= 1 && card.monogram.length <= 3);
    }
  });

  await t.test("maps all legacy avatar IDs to valid editorial emblem IDs", () => {
    const validIds = new Set(CUTE_CARDS.map((c) => c.id));
    for (const [legacyId, targetId] of Object.entries(LEGACY_AVATAR_ALIAS_MAP)) {
      assert.ok(
        validIds.has(targetId),
        `Legacy alias ${legacyId} -> ${targetId} is not a valid emblem`
      );
      assert.equal(resolveAvatarCardId(legacyId), targetId);
      assert.equal(getCuteCard(legacyId).id, targetId);
    }
  });

  await t.test("falls back deterministically for empty or unknown IDs", () => {
    assert.equal(getCuteCard(undefined).id, CUTE_CARDS[0].id);
    assert.equal(getCuteCard(null).id, CUTE_CARDS[0].id);
    assert.equal(getCuteCard("non-existent-id").id, CUTE_CARDS[0].id);
  });
});
