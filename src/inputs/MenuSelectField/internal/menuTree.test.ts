import {
  buildMenuTree,
  expandedForSelection,
  initialExpandedKeys,
  normalizeTreeSelection,
  partiallySelectedKeys,
  selectedTreeOptions,
  toggleTreeSelection,
} from "src/inputs/MenuSelectField/internal/menuTree";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";

type NodeOption = NestedOption<{ id: string; name: string }>;

describe("menuTree", () => {
  describe("buildMenuTree", () => {
    it("indexes nodes in pre-order and disambiguates repeated values", () => {
      // Given a tree where "shared" appears under two parents and twice under the same parent
      const roots: NodeOption[] = [
        {
          id: "a",
          name: "A",
          children: [
            { id: "shared", name: "Shared 1" },
            { id: "shared", name: "Shared 2" },
          ],
        },
        {
          id: "b",
          name: "B",
          children: [{ id: "shared", name: "Shared 3" }],
        },
      ];
      // When building the menu tree
      const tree = buildMenuTree(
        roots,
        (o) => o.id,
        (o) => o.children,
      );
      // Then orderedKeys is pre-order with unique occurrence keys and nodesByValueKey groups copies
      expect(tree.orderedKeys).toEqual(["a", "a/shared", "a/shared#2", "b", "b/shared"]);
      expect(tree.nodesByValueKey.get("shared")?.map((n) => n.key)).toEqual(["a/shared", "a/shared#2", "b/shared"]);
    });
  });

  describe("normalizeTreeSelection", () => {
    it("expands selected parents to enabled descendants and promotes fully selected parents", () => {
      // Given a tree with a disabled leaf under "a" and two enabled leaves under "b"
      const tree = buildTree([
        {
          id: "a",
          name: "A",
          children: [
            { id: "a1", name: "A1" },
            { id: "a2", name: "A2" },
          ],
        },
        {
          id: "b",
          name: "B",
          children: [
            { id: "b1", name: "B1" },
            { id: "b2", name: "B2" },
          ],
        },
      ]);
      // When normalizing with parent "a" selected, "a2" disabled, and both "b1" and "b2" selected
      const selected = normalizeTreeSelection(tree, ["a", "b1", "b2", "missing"], new Set(["a2"]));
      // Then "a" expands to enabled "a1" only, "b" is promoted, and unknown keys are ignored
      expect([...selected].sort()).toEqual(["a", "a1", "b", "b1", "b2"]);
    });

    it("promotes a parent when all enabled children are selected and remaining children are disabled", () => {
      // Given a parent with one enabled child and one disabled child
      const tree = buildTree([
        {
          id: "a",
          name: "A",
          children: [
            { id: "a1", name: "A1" },
            { id: "a2", name: "A2" },
          ],
        },
      ]);
      // When only the enabled child is selected
      const selected = normalizeTreeSelection(tree, ["a1"], new Set(["a2"]));
      // Then the parent is promoted to selected
      expect([...selected].sort()).toEqual(["a", "a1"]);
    });
  });

  describe("toggleTreeSelection", () => {
    it("cascades selection down to enabled descendants and up to ancestors", () => {
      // Given a 3-level tree with one disabled leaf
      const tree = buildTree([
        {
          id: "root",
          name: "Root",
          children: [
            {
              id: "group",
              name: "Group",
              children: [
                { id: "leaf1", name: "Leaf 1" },
                { id: "leaf2", name: "Leaf 2" },
              ],
            },
          ],
        },
      ]);
      // When selecting "group" with "leaf2" disabled
      const afterSelect = toggleTreeSelection(tree, new Set(), "group", true, new Set(["leaf2"]));
      // Then enabled descendant "leaf1" and ancestor "root" are selected, while disabled "leaf2" is not
      expect([...afterSelect].sort()).toEqual(["group", "leaf1", "root"]);

      // When deselecting "leaf1"
      const afterDeselect = toggleTreeSelection(tree, afterSelect, "leaf1", false, new Set(["leaf2"]));
      // Then "group" and "root" are also deselected
      expect([...afterDeselect]).toEqual([]);
    });

    it("updates ancestors of every copy when a repeated value is toggled", () => {
      // Given a value "shared" under two single-child parents
      const tree = buildTree([
        { id: "a", name: "A", children: [{ id: "shared", name: "Shared" }] },
        { id: "b", name: "B", children: [{ id: "shared", name: "Shared" }] },
      ]);
      // When selecting "shared"
      const selected = toggleTreeSelection(tree, new Set(), "shared", true, new Set());
      // Then both parents become selected
      expect([...selected].sort()).toEqual(["a", "b", "shared"]);
    });
  });

  describe("partiallySelectedKeys", () => {
    it("marks ancestors with some but not all descendants selected", () => {
      // Given a 3-level tree where one leaf is selected
      const tree = buildTree([
        {
          id: "root",
          name: "Root",
          children: [
            {
              id: "group",
              name: "Group",
              children: [
                { id: "leaf1", name: "Leaf 1" },
                { id: "leaf2", name: "Leaf 2" },
              ],
            },
            { id: "other", name: "Other" },
          ],
        },
      ]);
      // When computing partial keys for only "leaf1" selected
      const partial = partiallySelectedKeys(tree, new Set(["leaf1"]));
      // Then both "group" and "root" are partially selected
      expect([...partial].sort()).toEqual(["root", "root/group"]);
    });
  });

  describe("initialExpandedKeys and expandedForSelection", () => {
    it("expands all parents when defaultExpanded is true, or only ancestors of selected nodes otherwise", () => {
      // Given two groups where only a child of the first is selected
      const tree = buildTree([
        { id: "a", name: "A", children: [{ id: "a1", name: "A1" }] },
        { id: "b", name: "B", children: [{ id: "b1", name: "B1" }] },
      ]);
      const selected = new Set(["a1"]);
      // Then defaultExpanded opens every group, while collapsed mode opens only "a"
      expect([...initialExpandedKeys(tree, selected, true)].sort()).toEqual(["a", "b"]);
      expect([...initialExpandedKeys(tree, selected, false)]).toEqual(["a"]);
      expect([...expandedForSelection(tree, selected)]).toEqual(["a"]);
    });
  });

  describe("selectedTreeOptions", () => {
    it("returns the first option per selected value in pre-order", () => {
      // Given a tree with a repeated value "shared"
      const shared1: NodeOption = { id: "shared", name: "Shared 1" };
      const shared2: NodeOption = { id: "shared", name: "Shared 2" };
      const tree = buildTree([
        { id: "a", name: "A", children: [shared1] },
        { id: "b", name: "B", children: [shared2] },
      ]);
      // When reading selected options
      const opts = selectedTreeOptions(tree, new Set(["shared", "b"]));
      // Then "shared" is returned once using its first occurrence, in tree order
      expect(opts.map((o) => o.name)).toEqual(["Shared 1", "B"]);
    });
  });
});

function buildTree(roots: NodeOption[]) {
  return buildMenuTree(
    roots,
    (o) => o.id,
    (o) => o.children,
  );
}
