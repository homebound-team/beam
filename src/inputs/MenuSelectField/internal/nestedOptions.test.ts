import {
  menuOptionChildren,
  optionsHaveChildren,
  treeSelectResponse,
} from "src/inputs/MenuSelectField/internal/nestedOptions";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";

type Sport = NestedOption<{ id: string; name: string }>;

describe("nestedOptions", () => {
  describe("optionsHaveChildren", () => {
    it("returns false for flat arrays and options with empty children", () => {
      // Given flat options and an option with an empty children array
      const flat = [
        { id: "a", name: "A" },
        { id: "b", name: "B", children: [] },
      ];
      // When checking whether options have children
      const result = optionsHaveChildren(flat);
      // Then it returns false
      expect(result).toBe(false);
    });

    it("returns true when any option in an array has non-empty children", () => {
      // Given an array where one option has children
      const nested: Sport[] = [
        { id: "a", name: "A" },
        { id: "b", name: "B", children: [{ id: "b1", name: "B1" }] },
      ];
      // When checking whether options have children
      const result = optionsHaveChildren(nested);
      // Then it returns true
      expect(result).toBe(true);
    });

    it("checks loaded options and current values on a loader", () => {
      // Given loaders with nested options in `options`, array `current`, or single `current`
      const fromLoaded = {
        load: async () => ({ options: [] }),
        current: undefined,
        options: [{ id: "a", name: "A", children: [{ id: "a1", name: "A1" }] }],
      };
      const fromCurrentArray = {
        load: async () => ({ options: [] }),
        current: [{ id: "a", name: "A", children: [{ id: "a1", name: "A1" }] }],
        options: undefined,
      };
      const fromCurrentSingle = {
        load: async () => ({ options: [] }),
        current: { id: "a", name: "A", children: [{ id: "a1", name: "A1" }] },
        options: undefined,
      };
      const flatLoader = {
        load: async () => ({ options: [] }),
        current: [{ id: "a", name: "A" }],
        options: undefined,
      };
      // Then each loader reports whether any option has children
      expect(optionsHaveChildren(fromLoaded)).toBe(true);
      expect(optionsHaveChildren(fromCurrentArray)).toBe(true);
      expect(optionsHaveChildren(fromCurrentSingle)).toBe(true);
      expect(optionsHaveChildren(flatLoader)).toBe(false);
    });
  });

  describe("menuOptionChildren", () => {
    it("returns children for a NestedOption and undefined otherwise", () => {
      // Given a nested option and a flat option
      const child: Sport = { id: "nba", name: "NBA" };
      const parent: Sport = { id: "basketball", name: "Basketball", children: [child] };
      const flat = { id: "soccer", name: "Soccer" };
      // Then menuOptionChildren extracts the children array when present
      expect(menuOptionChildren(parent)).toBe(parent.children);
      expect(menuOptionChildren(flat)).toBeUndefined();
    });
  });

  describe("treeSelectResponse", () => {
    it("buckets selected options into all, leaf, and root with aligned values", () => {
      // Given a selected parent with two selected children plus a standalone leaf
      const nba: Sport = { id: "nba", name: "NBA" };
      const wnba: Sport = { id: "wnba", name: "WNBA" };
      const basketball: Sport = { id: "basketball", name: "Basketball", children: [nba, wnba] };
      const tennis: Sport = { id: "tennis", name: "Tennis" };
      // When building the TreeSelectResponse
      const response = treeSelectResponse(["basketball", "nba", "wnba", "tennis"], [basketball, nba, wnba, tennis]);
      // Then all, leaf, and root buckets have aligned values and options
      expect(response).toEqual({
        all: {
          values: ["basketball", "nba", "wnba", "tennis"],
          options: [basketball, nba, wnba, tennis],
        },
        leaf: {
          values: ["nba", "wnba", "tennis"],
          options: [nba, wnba, tennis],
        },
        root: {
          values: ["basketball", "tennis"],
          options: [basketball, tennis],
        },
      });
    });
  });
});
