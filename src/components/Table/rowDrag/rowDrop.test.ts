import type { GridDataRow } from "src/components/Table/components/Row";
import {
  applyRowOrder,
  dropSlots,
  nearestSlot,
  rowOrderKey,
  rowsAfterDrop,
} from "src/components/Table/rowDrag/rowDrop";

describe("rowDrop", () => {
  it("reorders a row under the same parent and returns a full drop event", () => {
    // Given two siblings
    const rows = tree();
    // When the first child moves after the second
    const event = rowsAfterDrop(rows, "a", { overId: "b", place: "after" });
    // Then the event carries the moved row, flat order, and rebuilt tree
    expect(event).toEqual({
      row: { kind: "data", id: "a", data: { name: "A" } },
      order: [
        { id: "g1", parentId: undefined },
        { id: "b", parentId: "g1" },
        { id: "a", parentId: "g1" },
        { id: "g2", parentId: undefined },
        { id: "c", parentId: "g2" },
        { id: "g3", parentId: undefined },
      ],
      rows: [
        { kind: "header", id: "header", data: undefined },
        {
          kind: "group",
          id: "g1",
          data: { name: "g1" },
          children: [
            { kind: "data", id: "b", data: { name: "B" } },
            { kind: "data", id: "a", data: { name: "A" } },
          ],
        },
        {
          kind: "group",
          id: "g2",
          data: { name: "g2" },
          children: [{ kind: "data", id: "c", data: { name: "C" } }],
        },
        { kind: "group", id: "g3", data: { name: "g3" }, children: [] },
      ],
    });
  });

  it("moves a row into another group", () => {
    // Given a row in the first group
    const rows = tree();
    // When it is dropped before a row in the second group
    const event = rowsAfterDrop(rows, "a", { overId: "c", place: "before" });
    // Then it belongs to the second group, ahead of that row
    expect(event?.order).toEqual([
      { id: "g1", parentId: undefined },
      { id: "b", parentId: "g1" },
      { id: "g2", parentId: undefined },
      { id: "a", parentId: "g2" },
      { id: "c", parentId: "g2" },
      { id: "g3", parentId: undefined },
    ]);
  });

  it("moves a row into an empty group", () => {
    // Given an empty accepting group
    const rows = tree();
    // When a row is dropped into it
    const event = rowsAfterDrop(rows, "a", { overId: "g3", place: "into" });
    // Then the row is that group's first child
    expect(event?.order).toEqual([
      { id: "g1", parentId: undefined },
      { id: "b", parentId: "g1" },
      { id: "g2", parentId: undefined },
      { id: "c", parentId: "g2" },
      { id: "g3", parentId: undefined },
      { id: "a", parentId: "g3" },
    ]);
  });

  it("refuses a group when canDropInto returns false", () => {
    // Given a group that rejects drops
    const rows = tree();
    // When a row targets a child of that group
    const event = rowsAfterDrop(rows, "a", { overId: "c", place: "before" }, (row) => row.id !== "g2");
    // Then the drop is ignored
    expect(event).toBeUndefined();
  });

  it("refuses dragging a child out of or within a group when canDropInto returns false", () => {
    // Given a group locked by canDropInto
    const rows = tree();
    const canDropInto = (row: { id: string }) => row.id !== "g1";
    // When its child tries to reorder with a sibling, move into another group, or query legal slots
    const within = rowsAfterDrop(rows, "a", { overId: "b", place: "after" }, canDropInto);
    const out = rowsAfterDrop(rows, "a", { overId: "c", place: "before" }, canDropInto);
    const slots = dropSlots(rows, "a", new Set(), canDropInto);
    // Then both drops are ignored and no slots are offered
    expect(within).toBeUndefined();
    expect(out).toBeUndefined();
    expect(slots).toEqual([]);
  });

  it("leaves the tree unchanged when the row would not move", () => {
    // Given a row already ahead of the next sibling
    const rows = tree();
    // When it is dropped in that same place
    // Then nothing is returned
    expect(rowsAfterDrop(rows, "a", { overId: "b", place: "before" })).toBeUndefined();
  });

  it("moves a parent together with its children at the same level", () => {
    // Given a top-level group with two children
    const rows = tree();
    // When that group is dropped after the second top-level group
    const event = rowsAfterDrop(rows, "g1", { overId: "g2", place: "after" });
    // Then the children stay nested under the grabbed group
    expect(event?.order).toEqual([
      { id: "g2", parentId: undefined },
      { id: "c", parentId: "g2" },
      { id: "g1", parentId: undefined },
      { id: "a", parentId: "g1" },
      { id: "b", parentId: "g1" },
      { id: "g3", parentId: undefined },
    ]);
  });

  it("refuses drops that would change a row's hierarchy level", () => {
    // Given a three-level tree (groups -> subgroups -> items)
    const rows = threeLevelTree();
    // When a subgroup tries to drop into another subgroup, or an item tries to hoist under a group
    // Then both drops are refused
    expect(rowsAfterDrop(rows, "sg1", { overId: "sg2", place: "into" })).toBeUndefined();
    expect(rowsAfterDrop(rows, "sg1", { overId: "gA", place: "before" })).toBeUndefined();
    expect(rowsAfterDrop(rows, "i1", { overId: "sg2", place: "before" })).toBeUndefined();
    expect(rowsAfterDrop(rows, "gA", { overId: "sg3", place: "before" })).toBeUndefined();
  });

  it("refuses a group that canDropInto rejects for the dragged row", () => {
    // Given groups that accept only their own children
    const rows = tree();
    const canDropInto = (group: GridDataRow<DragKind>, draggedRow: GridDataRow<DragKind>) =>
      !!group.children?.some((child) => child.id === draggedRow.id);
    // When a row targets another group's child, or an empty group
    const beside = rowsAfterDrop(rows, "a", { overId: "c", place: "before" }, canDropInto);
    const into = rowsAfterDrop(rows, "a", { overId: "g3", place: "into" }, canDropInto);
    // Then both drops are ignored
    expect(beside).toBeUndefined();
    expect(into).toBeUndefined();
  });

  it("reorders a row within the group that canDropInto accepts for the dragged row", () => {
    // Given groups that accept only their own children
    const rows = tree();
    const canDropInto = (group: GridDataRow<DragKind>, draggedRow: GridDataRow<DragKind>) =>
      !!group.children?.some((child) => child.id === draggedRow.id);
    // When a row moves after its sibling
    const event = rowsAfterDrop(rows, "a", { overId: "b", place: "after" }, canDropInto);
    // Then the row is reordered within its own group
    expect(event?.order).toEqual([
      { id: "g1", parentId: undefined },
      { id: "b", parentId: "g1" },
      { id: "a", parentId: "g1" },
      { id: "g2", parentId: undefined },
      { id: "c", parentId: "g2" },
      { id: "g3", parentId: undefined },
    ]);
  });

  describe("dropSlots", () => {
    it("offers slots that skip a refusing group and duplicate neighbor slots, including home", () => {
      // Given a refusing group between an accepting group and an empty one
      const rows = tree();
      // When the slots for the first row are listed
      const slots = dropSlots(rows, "a", undefined, (row) => row.id !== "g2");
      // Then the home slot is included, while the duplicate neighbor and the refusing group are absent
      expect(slots).toEqual([
        { overId: "a", place: "before" },
        { overId: "b", place: "after" },
        { overId: "g3", place: "into" },
      ]);
    });

    it("keeps a collapsed group as a root-level slot while hiding its children", () => {
      // Given the first group is collapsed
      const rows = tree();
      // When the last top-level group is grabbed
      const slots = dropSlots(rows, "g3", new Set(["g1"]));
      // Then only same-level root slots are offered, including the collapsed group and home
      expect(slots).toEqual([
        { overId: "g1", place: "before" },
        { overId: "g2", place: "before" },
        { overId: "g3", place: "before" },
      ]);
    });

    it("offers the gap after the last top-level row for a top-level group", () => {
      // Given a grabbed group above the other top-level groups
      const rows = tree();
      // When the slots for the first group are listed
      const slots = dropSlots(rows, "g1");
      // Then only root-level slots are offered, including home and after the last top-level row
      expect(slots).toEqual([
        { overId: "g1", place: "before" },
        { overId: "g3", place: "before" },
        { overId: "g3", place: "after" },
      ]);
    });

    it("restricts each level in a three-level tree to its own depth", () => {
      // Given Group A (sg1, sg2) and Group B (sg3, sg4), each subgroup holding items
      const rows = threeLevelTree();
      // When slots are listed for a subgroup and for an item
      const subgroupSlots = dropSlots(rows, "sg1");
      const itemSlots = dropSlots(rows, "i1");
      // Then the subgroup only targets other subgroups (never root or inside a subgroup),
      // and the item only targets other items (never directly under Group A or B)
      expect(subgroupSlots).toEqual([
        { overId: "sg1", place: "before" },
        { overId: "sg2", place: "after" },
        { overId: "sg3", place: "before" },
        { overId: "sg4", place: "before" },
        { overId: "sg4", place: "after" },
      ]);
      expect(itemSlots).toEqual([
        { overId: "i1", place: "before" },
        { overId: "i2", place: "before" },
        { overId: "i2", place: "after" },
        { overId: "i3", place: "before" },
        { overId: "i3", place: "after" },
        { overId: "sg4", place: "into" },
      ]);
    });

    it("places the row's home slot between its neighbors without duplicating adjacent gaps", () => {
      // Given a row between two siblings
      const rows: GridDataRow<DragKind>[] = [
        group("g1", [
          { id: "a", name: "A" },
          { id: "b", name: "B" },
          { id: "c", name: "C" },
        ]),
      ];
      // When the slots for the middle row are listed
      const slots = dropSlots(rows, "b");
      // Then its home slot sits in visual order between the legal slots above and below it
      expect(slots).toEqual([
        { overId: "a", place: "before" },
        { overId: "b", place: "before" },
        { overId: "c", place: "after" },
      ]);
    });

    it("offers only the slots in the groups that canDropInto accepts for the dragged row", () => {
      // Given groups that accept only their own children
      const rows = tree();
      // When the slots for the first row are listed
      const slots = dropSlots(
        rows,
        "a",
        undefined,
        (group, draggedRow) => !!group.children?.some((child) => child.id === draggedRow.id),
      );
      // Then only the slots in the row's own group are offered
      expect(slots).toEqual([
        { overId: "a", place: "before" },
        { overId: "b", place: "after" },
      ]);
    });
  });

  describe("nearestSlot", () => {
    it("picks the slot whose gap is closest to the pointer", () => {
      // Given slots measured at y = 10, 50, and 90
      const slots = [
        { overId: "a", place: "before" as const },
        { overId: "b", place: "before" as const },
        { overId: "c", place: "before" as const },
      ];
      const gaps: Record<string, number> = { a: 10, b: 50, c: 90 };
      // When the pointer is at y = 60
      const slot = nearestSlot(slots, (s) => gaps[s.overId], 60);
      // Then the gap at y = 50 wins
      expect(slot).toEqual({ overId: "b", place: "before" });
    });

    it("skips slots without a measured gap", () => {
      // Given a slot that is off screen
      const slots = [
        { overId: "a", place: "before" as const },
        { overId: "b", place: "before" as const },
      ];
      // When the pointer is nearest to the unmeasured slot
      const slot = nearestSlot(slots, (s) => (s.overId === "a" ? undefined : 500), 0);
      // Then the measured slot is chosen
      expect(slot).toEqual({ overId: "b", place: "before" });
    });

    it("returns nothing when no slot is measured", () => {
      // Given no measurable slots
      // When the pointer moves
      const slot = nearestSlot([{ overId: "a", place: "before" }], () => undefined, 0);
      // Then there is no slot
      expect(slot).toBeUndefined();
    });
  });

  describe("optimistic order helpers", () => {
    it("produces the same rowOrderKey for equal data orders and a different key when order or parent changes", () => {
      // Given two fresh trees with the same order and a third with a moved row
      const initial = tree();
      const freshCopy = tree();
      const moved = rowsAfterDrop(initial, "a", { overId: "c", place: "before" })!.rows;

      // When computing keys
      // Then matching orders have the same key and a moved row produces a different key
      expect(rowOrderKey(freshCopy)).toBe(rowOrderKey(initial));
      expect(rowOrderKey(moved)).not.toBe(rowOrderKey(initial));
    });

    it("applies a flat order onto fresh row data while keeping header chrome in place", () => {
      // Given an order from a drop and a fresh copy of rows with updated data
      const event = rowsAfterDrop(tree(), "a", { overId: "c", place: "before" })!;
      const updated = tree();
      updated[1].children![0] = { kind: "data", id: "a", data: { name: "A updated" } };

      // When applying the order onto the updated rows
      const result = applyRowOrder(updated, event.order);

      // Then the header stays first and row "a" appears in g2 with its latest data
      expect(result[0].kind).toBe("header");
      expect(result[2].children).toEqual([
        { kind: "data", id: "a", data: { name: "A updated" } },
        { kind: "data", id: "c", data: { name: "C" } },
      ]);
    });

    it("keeps a trailing totals row at the end when rebuilding rows", () => {
      // Given a table with a leading header and a trailing totals row
      const rows: GridDataRow<DragKind | { kind: "totals"; id: string; data: undefined }>[] = [
        ...tree(),
        { kind: "totals", id: "totals", data: undefined },
      ];

      // When a row is reordered
      const event = rowsAfterDrop(rows, "a", { overId: "b", place: "after" })!;

      // Then header stays first and totals stays last
      expect(event.rows[0].kind).toBe("header");
      expect(event.rows[event.rows.length - 1].kind).toBe("totals");
    });
  });

  function tree(): GridDataRow<DragKind>[] {
    return [
      { kind: "header", id: "header", data: undefined },
      group("g1", [
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group("g2", [{ id: "c", name: "C" }]),
      group("g3", []),
    ];
  }

  function threeLevelTree(): GridDataRow<DragKind>[] {
    return [
      { kind: "header", id: "header", data: undefined },
      {
        kind: "group",
        id: "gA",
        data: { name: "Group A" },
        children: [group("sg1", [{ id: "i1", name: "Item 1" }]), group("sg2", [{ id: "i2", name: "Item 2" }])],
      },
      {
        kind: "group",
        id: "gB",
        data: { name: "Group B" },
        children: [group("sg3", [{ id: "i3", name: "Item 3" }]), group("sg4", [])],
      },
    ];
  }

  function group(id: string, children: { id: string; name: string }[]): GridDataRow<DragKind> {
    return {
      kind: "group",
      id,
      data: { name: id },
      children: children.map((child) => ({
        kind: "data" as const,
        id: child.id,
        data: { name: child.name },
      })),
    };
  }
});

type DragKind = { kind: "header" | "group" | "data" };
