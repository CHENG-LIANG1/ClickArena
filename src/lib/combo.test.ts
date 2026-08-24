import { describe, expect, it } from "vitest";

import { getComboTier, keepFrozenOrder } from "./combo";

describe("getComboTier", () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [4, 1],
    [5, 2],
    [11, 2],
    [12, 3],
    [24, 3],
    [25, 4],
    [100, 4],
  ])("maps %i clicks to tier %i", (count, tier) => {
    expect(getComboTier(count)).toBe(tier);
  });
});

describe("keepFrozenOrder", () => {
  it("keeps existing cards still while preserving live values", () => {
    const live = [
      { id: "second", boosts: 12 },
      { id: "first", boosts: 11 },
    ];

    expect(keepFrozenOrder(live, ["first", "second"])).toEqual([
      { id: "first", boosts: 11 },
      { id: "second", boosts: 12 },
    ]);
  });

  it("appends listings that appeared during a frozen combo", () => {
    const live = [{ id: "new" }, { id: "second" }, { id: "first" }];

    expect(keepFrozenOrder(live, ["first", "second"]).map((item) => item.id)).toEqual([
      "first",
      "second",
      "new",
    ]);
  });
});
