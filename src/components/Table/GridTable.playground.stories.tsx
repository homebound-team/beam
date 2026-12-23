import type { Meta } from "@storybook/react-vite";
import { observable } from "mobx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "src/components/Button";
import { DeprecatedChips } from "src/components/DeprecatedChips";
import { Icon } from "src/components/Icon";
import { IconButton } from "src/components/IconButton";
import { GridTableLayout, useGridTableLayoutState } from "src/components/Layout/GridTableLayout/GridTableLayout";
import {
  cardBadgeSlot,
  cardDataBlockSlot,
  cardEyebrowSlot,
  cardProgressSlot,
  cardTitleSlot,
} from "src/components/Table/cardSlots";
import { CollapseToggle } from "src/components/Table/components/CollapseToggle";
import type { GridRowCompanion } from "src/components/Table/components/CompanionRow";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import { useGridTableApi } from "src/components/Table/GridTableApi";
import { cardStyle } from "src/components/Table/TableStyles";
import type { GridColumn } from "src/components/Table/types";
import { collapseColumn, column, rowActionsColumn, selectColumn } from "src/components/Table/utils/columns";
import type { GridRowLookup } from "src/components/Table/utils/GridRowLookup";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { emptyCell } from "src/components/Table/utils/utils";
import { Css, Palette } from "src/Css";
import { useComputed } from "src/hooks/useComputed";
import { noop } from "src/utils/helpers";
import { newStory, withBeamDecorator, withRouter, zeroTo } from "src/utils/sb";
import {
  companionOptionCell,
  createPlanCardRows,
  planStatusCardSlot,
  TableCompanionBanner,
  TestProjectLayout,
  type GridTableNestedRow,
  type PlanCardRow,
} from "src/utils/sbComponents";
import { action } from "storybook/actions";

export default {
  title: "Playground/GridTable",
  component: GridTable,

  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
  },

  decorators: [withRouter()],
} as Meta;

type Data = { name: string | undefined; value: number | undefined };
type Row = SimpleHeaderAndData<Data>;
type ChildRow = { kind: "child"; id: string; data: { name: string } };
type NestedRow = GridTableNestedRow;

export function ClientSideSorting() {
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
  };
  const valueColumn: GridColumn<Row> = { id: "value", header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div>, clientSideSort: false };
  return (
    <GridTable
      columns={[nameColumn, valueColumn, actionColumn]}
      sorting={{ on: "client", initial: [valueColumn.id!, "ASC"] }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "B", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
    />
  );
}

export function ClientSideCsv() {
  const api = useGridTableApi<Row>();
  const columns: GridColumn<Row>[] = [
    // Given column one returns JSX, but defines a `sortValue`
    { header: "Name", data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }) },
    // And column two returns a number
    { header: "Value", data: ({ value }) => value },
    // And column three returns a string
    { header: "Value", data: ({ value }) => String(value) },
    // And column four returns JSX with nothing else
    { header: "Action", data: () => <div>Actions</div> },
  ];
  return (
    <div>
      <GridTable
        api={api}
        columns={columns}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "B", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
      />
      <Button label="Download" onClick={() => api.downloadToCsv("test.csv")} />
    </div>
  );
}

export function VirtualFiltering() {
  const rows: GridDataRow<Row>[] = useMemo(
    () => [
      simpleHeader,
      ...zeroTo(1_000).map((i) => ({ kind: "data" as const, id: String(i), data: { name: `ccc ${i}`, value: i } })),
    ],
    [],
  );
  const columns: GridColumn<Row>[] = useMemo(
    () => [
      { header: "Name", data: ({ name }) => name, w: "200px" },
      { header: "Value", data: ({ value }) => value, w: "10%" },
      { header: "Value", data: ({ value }) => `${value} `.repeat(10), w: "2fr" },
      { header: "Value", data: ({ value }) => value },
      { header: "Action", data: () => <div>Actions</div>, clientSideSort: false },
    ],
    [],
  );
  const rowLookup = useRef<GridRowLookup<Row> | undefined>(undefined);
  const [filter, setFilter] = useState<string | undefined>();
  return (
    <div css={Css.df.fdc.vh100.$}>
      <div>
        <input type="text" value={filter || ""} onChange={(e) => setFilter(e.target.value)} css={Css.ba.bcGray900.$} />
        <Button label="goto 500" onClick={() => rowLookup.current!.scrollTo("data", "500")} />
      </div>
      <div css={Css.fg1.$}>
        <GridTable
          as="virtual"
          columns={columns}
          sorting={{ on: "client" }}
          filter={filter}
          stickyHeader={true}
          rows={rows}
          rowLookup={rowLookup}
        />
      </div>
    </div>
  );
}

/** Demonstrates scroll position persistence - scroll to a position, reload the page, and the scroll position is restored. */
export function VirtualWithScrollPersistence() {
  const tableId = "scrollPersistenceDemo";
  const [filterEnabled, setFilterEnabled] = useState(false);
  const allRows: GridDataRow<Row>[] = useMemo(
    () => [
      simpleHeader,
      ...zeroTo(1_000).map((i) => {
        const index = i + 1;
        return { kind: "data" as const, id: String(index), data: { name: `Row ${index}`, value: index } };
      }),
    ],
    [],
  );
  // When filter is enabled, only show first 50 rows to test bounds validation
  const rows = useMemo(
    () => (filterEnabled ? [allRows[0], ...allRows.slice(1, 51)] : allRows),
    [allRows, filterEnabled],
  );
  const columns: GridColumn<Row>[] = useMemo(
    () => [
      { header: "Name", data: ({ name }) => name, w: "200px" },
      { header: "Value", data: ({ value }) => value, w: "100px" },
      { header: "Description", data: ({ value }) => `This is row number ${value}`, w: "2fr" },
    ],
    [],
  );
  return (
    <div css={Css.df.fdc.vh100.$}>
      <div css={Css.p1.bgGray100.mb1.df.gap1.aic.$}>
        <span>Scroll down, then reload the page. Your scroll position will be restored.</span>
        <Button
          label="Clear saved position"
          onClick={() => {
            // Clear all scroll positions for this table (any query param combination)
            const prefix = `scrollPosition_${window.location.pathname}`;
            const suffix = `_${tableId}`;
            Object.keys(sessionStorage)
              .filter((key) => key.startsWith(prefix) && key.endsWith(suffix))
              .forEach((key) => sessionStorage.removeItem(key));
            window.location.reload();
          }}
        />
        <Button
          label={filterEnabled ? "Show all 1000 rows" : "Filter to 50 rows"}
          onClick={() => setFilterEnabled(!filterEnabled)}
        />
        <span css={Css.sm.$}>
          {filterEnabled
            ? "Filtered: 50 rows. If scroll was beyond row 50, it will reset to top."
            : `Showing all ${allRows.length - 1} rows`}
        </span>
      </div>
      <div css={Css.fg1.$}>
        <GridTable id={tableId} as="virtual" columns={columns} stickyHeader={true} rows={rows} persistScrollPosition />
      </div>
    </div>
  );
}

export function VirtualFilteringWithFilterablePin() {
  const rows: GridDataRow<Row>[] = useMemo(
    () => [
      simpleHeader,
      {
        kind: "data",
        id: "1",
        data: { name: "first, filter true", value: 1 },
        fixedSort: { at: "first", filter: true },
      },
      {
        kind: "data",
        id: "2",
        data: { name: "first, filter false", value: 2 },
        fixedSort: { at: "first", filter: false },
      },
      { kind: "data", id: "3", data: { name: "first, no filter", value: 3 }, fixedSort: "first" },
    ],
    [],
  );
  const columns: GridColumn<Row>[] = useMemo(
    () => [
      { header: "Pin", data: ({ name }) => name },
      { header: "Value", data: ({ value }) => value },
    ],
    [],
  );
  const [filter, setFilter] = useState<string | undefined>();
  return (
    <div css={Css.df.fdc.vh100.$}>
      <div>
        <input type="text" value={filter || ""} onChange={(e) => setFilter(e.target.value)} css={Css.ba.bcGray900.$} />
      </div>
      <div css={Css.fg1.$}>
        <GridTable
          as="virtual"
          columns={columns}
          sorting={{ on: "client" }}
          filter={filter}
          stickyHeader={true}
          rows={rows}
        />
      </div>
    </div>
  );
}

export function InfiniteScroll() {
  const loadRows = useCallback((offset: number) => {
    return zeroTo(50).map((i) => ({
      kind: "data" as const,
      id: String(i + offset),
      data: { name: `row ${i + offset}`, value: i + offset },
    }));
  }, []);

  const [data, setData] = useState<GridDataRow<Row>[]>(() => loadRows(0));
  const rows: GridDataRow<Row>[] = useMemo(() => [simpleHeader, ...data], [data]);
  const columns: GridColumn<Row>[] = useMemo(
    () => [
      { header: "Name", data: ({ name }) => name, w: "200px" },
      { header: "Value", data: ({ value }) => value },
    ],
    [],
  );
  return (
    <div css={Css.df.fdc.vh100.$}>
      <div css={Css.fg1.$}>
        <GridTable
          as="virtual"
          columns={columns}
          sorting={{ on: "client", initial: ["id", "ASC"] }}
          stickyHeader={true}
          rows={rows}
          infiniteScroll={{
            onEndReached(index) {
              setData([...data, ...loadRows(index)]);
            },
          }}
        />
      </div>
    </div>
  );
}

export function ObservableRows() {
  const o = useMemo(() => observable({ a: 1 }), []);
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => (
      <div>
        {name} {o.a}
      </div>
    ),
  };

  return (
    <div>
      <IconButton onClick={() => (o.a = o.a + 1)} icon="plus" />
      <GridTable
        columns={[nameColumn]}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "a", value: 1 } },
          { kind: "data", id: "2", data: { name: "b", value: 2 } },
        ]}
      />
    </div>
  );
}

/** Interactive row pinning via a `rowActionsColumn` pin, including companions that hoist with their parent when pinned. */
export function InteractiveRowPinning() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const pinColumn = rowActionsColumn<Row>({ pinnable: true });
  return (
    <div css={Css.vh100.$}>
      some other top of page content
      <GridTable
        columns={[nameColumn, valueColumn, pinColumn]}
        stickyHeader
        rows={[
          simpleHeader,
          ...zeroTo(200).map((i) => ({
            kind: "data" as const,
            id: `${i}`,
            data: { name: `row ${i}`, value: i },
            // Pre-pin a couple rows so the sticky pinned section (and its separator) shows in the snapshot;
            // any row can be pinned/unpinned via its (hover-revealed) pin.
            ...(i === 3 || i === 8 ? { initPinned: true } : {}),
            // Row 8: pre-pinned trailing companion, which hoists with its parent.
            ...(i === 8 ? { companion: createPinningCompanion("Pre-pinned — companion hoists with parent.") } : {}),
            // Row 15: leading companion; pinning row 15 hoists it too.
            ...(i === 15
              ? { companion: createPinningCompanion("Leading companion — hoists with its row when pinned.", "leading") }
              : {}),
          })),
        ]}
      />
    </div>
  );
}

/** Same as InteractiveRowPinning but `as="virtual"`, exercising the react-virtuoso topItemCount path. */
export function InteractiveRowPinningVirtual() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const pinColumn = rowActionsColumn<Row>({ pinnable: true });
  return (
    <div css={Css.vh100.$}>
      <GridTable
        as="virtual"
        columns={[nameColumn, valueColumn, pinColumn]}
        stickyHeader
        rows={[
          simpleHeader,
          ...zeroTo(200).map((i) => ({
            kind: "data" as const,
            id: `${i}`,
            data: { name: `row ${i}`, value: i },
            ...(i === 3 || i === 8 ? { initPinned: true } : {}),
            ...(i === 8 ? { companion: createPinningCompanion("Pre-pinned — companion hoists with parent.") } : {}),
            ...(i === 15
              ? { companion: createPinningCompanion("Leading companion — hoists with its row when pinned.", "leading") }
              : {}),
          })),
        ]}
      />
    </div>
  );
}

/**
 * Pins on a nested table: pinning a parent brings its children with it (their pins show pinned and disabled).
 * `add` rows aren't listed in `pinnable`, so they get no pin.
 */
export function InteractiveGroupRowPinning() {
  const nameColumn: GridColumn<NestedRow> = {
    header: () => "Name",
    parent: (data) => data.name,
    child: (data) => data.name,
    grandChild: (data) => data.name,
    add: () => "Add item",
  };

  const rows: GridDataRow<NestedRow>[] = [
    simpleHeader,
    ...zeroTo(40).map((i) => ({
      kind: "parent" as const,
      id: `g${i}`,
      data: { name: `Group ${i}` },
      // Pre-pin one whole group so the pinned section shows in the snapshot.
      initPinned: i === 2,
      children: [
        {
          kind: "child" as const,
          id: `g${i}c1`,
          data: { name: `Group ${i} — detail row` },
          children: [{ kind: "grandChild" as const, id: `g${i}c1g1`, data: { name: `Group ${i} — sub detail` } }],
        },
        { kind: "add" as const, id: `g${i}add`, data: undefined },
      ],
    })),
  ];

  return (
    <div css={Css.vh100.$}>
      some other top of page content
      <GridTable
        columns={[
          collapseColumn<NestedRow>(),
          selectColumn<NestedRow>(),
          nameColumn,
          rowActionsColumn<NestedRow>({ pinnable: ["parent", "child", "grandChild"] }),
        ]}
        stickyHeader
        rows={rows}
      />
    </div>
  );
}

/**
 * Wide table in the document-scroll layout stack so horizontal overflow is a window scrollbar.
 * Sticky left/right columns and companion chrome (message / actions) should stay in the viewport.
 */
export const CompanionRowsWideDocumentScroll = newStory(
  () => {
    const layoutState = useGridTableLayoutState({ search: "client" });
    const columns = useMemo(() => createCompanionWideColumns(), []);
    const rows = useMemo(() => createCompanionWideRows(), []);
    return (
      <TestProjectLayout pageTitle="Option library">
        <GridTableLayout layoutState={layoutState} tableProps={{ as: "virtual", columns, rows }} />
      </TestProjectLayout>
    );
  },
  {
    decorators: [withBeamDecorator],
    parameters: { chromatic: { delay: 400 } },
    play: async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      window.scrollTo({ left: 420, top: 160 });
    },
  },
);

export function StickyColumnsAndHeaderVirtualized() {
  const nameColumn: GridColumn<RowWithTotals> = {
    header: "Name",
    totals: "Totals",
    data: ({ name }) => name,
    w: "200px",
    sticky: "left",
  };
  const valueColumn: GridColumn<RowWithTotals> = {
    header: "Value",
    totals: ({ value }) => value,
    data: ({ value }) => value,
    w: "200px",
  };
  const actionColumn: GridColumn<RowWithTotals> = { header: "Actions", totals: "", data: "Actions", w: "200px" };
  const rows: GridDataRow<RowWithTotals>[] = useMemo(
    () => [
      { kind: "totals", id: "totals", data: { value: 100 } },
      simpleHeader,
      ...zeroTo(50).map((i) => ({ kind: "data" as const, id: String(i), data: { name: `ccc ${i}`, value: i } })),
    ],
    [],
  );

  const api = useGridTableApi<RowWithTotals>();

  // Scroll the list prior to snapshot to ensure sticky header lays on top of sticky columns.
  useEffect(() => {
    api.scrollToIndex(5);
  });

  return (
    <div css={Css.sqPx(500).$}>
      <GridTable
        columns={[
          nameColumn,
          valueColumn,
          valueColumn,
          valueColumn,
          valueColumn,
          valueColumn,
          valueColumn,
          actionColumn,
        ]}
        rows={rows}
        stickyHeader
        as="virtual"
        api={api}
      />
    </div>
  );
}

/** Companions that add/remove/update via MobX without rebuilding `rows`. */
export function CompanionRowsReactive() {
  const pending = useMemo(() => observable({ show: true, message: "Review matches." }), []);
  const rows = useMemo<GridDataRow<Row>[]>(
    () => [
      simpleHeader,
      {
        kind: "data",
        id: "1",
        data: { name: "Suggested option", value: 1 },
        companion: () =>
          pending.show
            ? {
                content: () => (
                  <TableCompanionBanner
                    tone="warning"
                    message={pending.message}
                    actions={<Button label="Dismiss" variant="text" onClick={() => (pending.show = false)} />}
                  />
                ),
              }
            : undefined,
      },
      { kind: "data", id: "2", data: { name: "Normal", value: 2 } },
    ],
    [pending],
  );
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name, w: "200px" };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value, w: "200px" };
  return (
    <div css={Css.df.fdc.gap2.$}>
      <div css={Css.df.gap1.$}>
        <Button label="Show companion" onClick={() => (pending.show = true)} />
        <Button label="Change message" onClick={() => (pending.message = "Updated note.")} />
      </div>
      <GridTable columns={[nameColumn, valueColumn]} rows={rows} />
    </div>
  );
}

export function InteractiveCellAlignment() {
  const textCol: GridColumn<AlignmentRow> = {
    header: "As Text",
    data: ({ name, alignment }) => ({ content: name, alignment }),
    w: "160px",
  };
  const buttonCol: GridColumn<AlignmentRow> = {
    header: "As Button",
    data: ({ name, alignment }) => ({ content: name, onClick: action("Name column button clicked"), alignment }),
    w: "160px",
  };
  const relativeLinkCol: GridColumn<AlignmentRow> = {
    header: "As Link",
    data: ({ name, alignment }) => ({ content: <span>{name}</span>, onClick: "/relative/url", alignment }),
    w: "160px",
  };
  const externalLinkCol: GridColumn<AlignmentRow> = {
    header: "As External Link",
    data: ({ name, alignment }) => ({ content: <span>{name}</span>, onClick: "http://www.homebound.com", alignment }),
    w: "160px",
  };

  return (
    <GridTable
      columns={[textCol, buttonCol, relativeLinkCol, externalLinkCol]}
      style={{}}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "Left aligned ".repeat(3), alignment: "left" as const } },
        { kind: "data", id: "2", data: { name: "Center aligned ".repeat(3), alignment: "center" as const } },
        { kind: "data", id: "3", data: { name: "Right aligned ".repeat(3), alignment: "right" as const } },
      ]}
    />
  );
}

export function PrimaryColumnSorting() {
  type FavoriteData = { name: string; value: number; favorite: boolean };
  type FavoriteRow = SimpleHeaderAndData<FavoriteData>;

  const favNameColumn: GridColumn<FavoriteRow> = { header: () => "Name", data: ({ name }) => name };
  const favValueColumn: GridColumn<FavoriteRow> = { header: () => "Value", data: ({ value }) => value };
  const favoriteColumn: GridColumn<FavoriteRow> = {
    id: "favorite",
    header: () => "Favorite",
    data: ({ favorite }) => ({
      content: <Icon icon={favorite ? "starFilled" : "star"} color={favorite ? Palette.Yellow500 : Palette.Gray900} />,
      sortValue: favorite,
    }),
    clientSideSort: false,
  };

  const [filter, setFilter] = useState<string | undefined>();
  return (
    <div>
      <div>
        <input type="text" value={filter || ""} onChange={(e) => setFilter(e.target.value)} css={Css.ba.bcGray900.$} />
      </div>
      <GridTable
        filter={filter}
        columns={[favNameColumn, favValueColumn, favoriteColumn]}
        sorting={{ on: "client", primary: [favoriteColumn.id!, "DESC"] }}
        rows={[
          simpleHeader,
          // And the data is initially unsorted
          { kind: "data", id: "4", data: { name: "b", value: 2, favorite: true } },
          { kind: "data", id: "1", data: { name: "a", value: 3, favorite: false } },
          { kind: "data", id: "3", data: { name: "c", value: 1, favorite: false } },
          { kind: "data", id: "2", data: { name: "d", value: 1, favorite: true } },
          { kind: "data", id: "5", data: { name: "e", value: 3, favorite: false } },
          { kind: "data", id: "6", data: { name: "f", value: 1, favorite: false } },
        ]}
      />
    </div>
  );
}

export function SelectableRows() {
  const api = useGridTableApi<Row>();
  const selectedIds = useComputed(() => api.getSelectedRows().map((r) => r.id), [api]);

  const selectCol = selectColumn<Row>();

  const nameCol: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({ content: name }),
    mw: "160px",
  };

  return (
    <>
      <GridTable
        columns={[selectCol, nameCol]}
        style={{ rowHeight: "fixed" }}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "Tony Stark", value: 1 } },
          { kind: "data", id: "2", selectable: false, data: { name: "Natasha Romanova", value: 2 } },
          { kind: "data", id: "3", data: { name: "Thor Odinson", value: 3 } },
        ]}
        api={api}
      />
      <div>
        <strong>Selected Row Ids:</strong> {selectedIds.length > 0 ? selectedIds.join(", ") : "None"}
      </div>
    </>
  );
}

export function SelectableChildrenRows() {
  type ParentRow = { kind: "parent"; id: string; data: string };
  type ChildRow = { kind: "child"; id: string; data: string };
  type GrandChildRow = { kind: "grandChild"; id: string; data: string };
  type Row = ParentRow | ChildRow | GrandChildRow;

  const selectCol = selectColumn<Row>();

  const nameCol: GridColumn<Row> = {
    parent: (name) => name,
    child: (name) => name,
    grandChild: (name) => name,
    mw: "160px",
  };

  return (
    <>
      <GridTable
        columns={[collapseColumn<Row>(), selectCol, nameCol]}
        rows={
          [
            simpleHeader,
            {
              kind: "parent",
              id: "1",
              data: "Grandparent",
              initSelected: true,
              inferSelectedState: false,
              children: [
                {
                  kind: "child" as const,
                  id: "2",
                  data: "Parent, no children",
                  initSelected: false,
                  inferSelectedState: false,
                },
                {
                  kind: "child" as const,
                  id: "3",
                  data: "Parent with children",
                  initSelected: false,
                  inferSelectedState: false,
                  children: [
                    {
                      kind: "grandChild" as const,
                      id: "4",
                      data: "Child 1",
                      initSelected: true,
                    },
                    {
                      kind: "grandChild" as const,
                      id: "5",
                      data: "Child 2",
                      initSelected: false,
                    },
                  ],
                },
              ],
            },
          ] as GridDataRow<Row>[]
        }
      />
    </>
  );
}

export function CollapsibleRows() {
  type ParentRow = { kind: "parent"; id: string; data: string };
  type ChildRow = { kind: "child"; id: string; data: string };
  type GrandChildRow = { kind: "grandChild"; id: string; data: string };
  type Row = ParentRow | ChildRow | GrandChildRow;

  const nameCol: GridColumn<Row> = {
    parent: (name) => name,
    child: (name) => name,
    grandChild: (name) => name,
    mw: "160px",
  };

  return (
    <GridTable
      columns={[collapseColumn<Row>(), nameCol]}
      rows={
        [
          simpleHeader,
          {
            kind: "parent",
            id: "1",
            data: "Grandparent",
            children: [
              { kind: "child" as const, id: "2", data: "Parent, no children" },
              {
                kind: "child" as const,
                id: "3",
                data: "Parent with children",
                children: [
                  { kind: "grandChild" as const, id: "4", data: "Child 1" },
                  { kind: "grandChild" as const, id: "5", data: "Child 2" },
                ],
              },
            ],
          },
        ] as GridDataRow<Row>[]
      }
    />
  );
}

export function HierarchyTypeStrategy() {
  return (
    <div css={Css.df.fdc.gap3.p3.$}>
      {([1, 2, 3, 4] as const).map((levels) => (
        <section key={levels} css={Css.df.fdc.gap1.$}>
          <h2 css={Css.smSb.$}>
            {levels} {levels === 1 ? "level" : "levels"}
          </h2>
          <HierarchyTypeTable levels={levels} />
        </section>
      ))}
    </div>
  );
}

export function MixedSelectableChildrenRows() {
  type ParentRow = { kind: "parent"; id: string; data: string };
  type ChildRow = { kind: "child"; id: string; data: string };
  type Row = ParentRow | ChildRow;

  const selectCol = selectColumn<Row>();

  const nameCol: GridColumn<Row> = {
    parent: (name) => name,
    child: (name) => name,
    mw: "160px",
  };

  return (
    <>
      <GridTable
        columns={[collapseColumn<Row>(), selectCol, nameCol]}
        rows={
          [
            simpleHeader,
            {
              kind: "parent",
              id: "1",
              data: "Howard Stark",
              children: [
                // Unselectable child
                {
                  kind: "child" as const,
                  id: "2",
                  data: "Tony Stark",
                  selectable: false,
                },
              ],
            },
            {
              kind: "parent",
              id: "3",
              data: "Odin",
              children: [
                // Mixed selectable/unselectable children
                {
                  kind: "child" as const,
                  id: "4",
                  data: "Thor",
                },
                {
                  kind: "child" as const,
                  id: "5",
                  data: "Loki",
                  selectable: false,
                },
              ],
            },
          ] as GridDataRow<Row>[]
        }
      />
    </>
  );
}

export function ToggleCustomCollapse() {
  const api = useGridTableApi<Row | ChildRow>();

  const collapseCol = collapseColumn<Row | ChildRow>({
    data: () => emptyCell,
  });

  const nameCol: GridColumn<Row | ChildRow> = {
    header: "Name",
    data: ({ name }, { row }) => {
      return (
        <>
          <Button label={name!} variant="text" onClick={() => api.toggleCollapsedRow(row.id)} />
          <CollapseToggle compact row={row} />
        </>
      );
    },
    child: ({ name }) => ({ content: name }),
    mw: "160px",
  };

  return (
    <>
      <GridTable
        columns={[collapseCol, nameCol]}
        style={{ rowHeight: "fixed" }}
        rows={[
          simpleHeader,
          {
            id: "p1",
            kind: "data",
            data: { name: "Parent", value: 1 },
            children: [
              {
                id: "c1",
                kind: "child",
                data: { name: "Child" },
              },
            ],
          },
        ]}
        api={api}
      />
      <div>
        <Button label={"Toggle Collpase"} variant="secondary" size="sm" onClick={() => api.toggleCollapsedRow("p1")} />
      </div>
    </>
  );
}

export function ExpandableColumnsWithSetTimeout() {
  const rows: GridDataRow<ExpandableRow>[] = useMemo(
    () => [
      // New reserved 'kind' "groupHeader" property for GridTable to position row correctly
      { kind: "header", id: "header", data: {} },
      { kind: "expandableHeader", id: "expandableHeader", data: {} },
      {
        kind: "data" as const,
        id: `user:1`,
        data: {
          firstName: "Brandon",
          lastName: "Dow",
          birthdate: "Jan 29, 1986",
          age: 36,
          favoriteSports: ["Basketball", "Football"],
          occupation: "Software Engineer",
          manager: "Steve Thompson",
        },
      },
    ],
    [],
  );

  const columns: GridColumn<ExpandableRow>[] = useMemo(
    () => [
      selectColumn<ExpandableRow>({ sticky: "left" }),
      column<ExpandableRow>({
        expandableHeader: () => "Address",
        header: emptyCell,
        data: () => "123 Sesame St",
        w: "200px",
        sticky: "left",
      }),
      column<ExpandableRow>({
        expandableHeader: () => "Employee",
        header: (data, { expanded }) => (expanded ? "First Name" : emptyCell),
        data: ({ firstName, lastName }, { expanded }) => (expanded ? firstName : `${firstName} ${lastName}`),
        expandColumns: async () =>
          await new Promise((resolve) =>
            setTimeout(
              () =>
                resolve([
                  column<ExpandableRow>({
                    expandableHeader: emptyCell,
                    header: "Last Name",
                    data: ({ lastName }) => lastName,
                    w: "250px",
                  }),
                  column<ExpandableRow>({
                    expandableHeader: emptyCell,
                    header: "Birthdate",
                    data: ({ birthdate }) => birthdate,
                    w: "150px",
                  }),
                  column<ExpandableRow>({
                    expandableHeader: emptyCell,
                    header: "Age",
                    data: ({ age }) => age,
                    w: "80px",
                  }),
                ]),
              2000,
            ),
          ),
        w: "250px",
      }),

      column<ExpandableRow>({
        expandableHeader: () => "Occupation",
        header: emptyCell,
        data: ({ occupation }) => occupation,
        w: "280px",
      }),
      column<ExpandableRow>({
        expandableHeader: () => "Manager",
        header: emptyCell,
        data: ({ manager }) => manager,
        w: "280px",
      }),
      column<ExpandableRow>({
        expandableHeader: () => "Favorite Sports",
        header: emptyCell,
        data: ({ favoriteSports = [] }, { expanded }) =>
          expanded ? <DeprecatedChips values={favoriteSports} /> : favoriteSports.length,
        w: "160px",
        expandedWidth: "280px",
      }),
    ],
    [],
  );
  return (
    <div css={Css.df.fdc.bgGray100.p2.h("100vh").mw("fit-content").$}>
      <GridTable stickyHeader columns={columns} rows={rows} style={{ allWhite: true }} as="div" />
    </div>
  );
}

/**
 * Shows how drag & drop reordering can be implemented with GridTable drag events
 */
export function DraggableRows() {
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
  };

  const actionColumn: GridColumn<Row> = {
    header: "Action",
    data: () => <div>Actions</div>,
    clientSideSort: false,
  };

  let rowArray: GridDataRow<Row>[] = new Array(26).fill(0);
  rowArray = rowArray.map((elem, idx) => ({
    kind: "data",
    id: "" + (idx + 1),
    data: { name: "" + (idx + 1), value: idx + 1 },
  }));

  const [rows, setRows] = useState<GridDataRow<Row>[]>([simpleHeader, ...rowArray]);

  // also works with as="table" and as="virtual"
  return (
    <GridTable columns={[nameColumn, actionColumn]} dragAndDrop={{ onDrop: ({ rows }) => setRows(rows) }} rows={rows} />
  );
}

/** Drag & drop reordering inside a virtualized (`as="virtual"` / react-virtuoso) table. */
export function DraggableVirtualRows() {
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
  };

  const actionColumn: GridColumn<Row> = {
    header: "Action",
    data: () => <div>Actions</div>,
    clientSideSort: false,
  };

  const [rows, setRows] = useState<GridDataRow<Row>[]>(() => [
    simpleHeader,
    ...zeroTo(100).map((i) => ({
      kind: "data" as const,
      id: `${i + 1}`,
      data: { name: `Row ${i + 1}`, value: i + 1 },
    })),
  ]);

  return (
    <div css={Css.vh100.$}>
      <GridTable
        as="virtual"
        stickyHeader
        columns={[nameColumn, actionColumn]}
        dragAndDrop={{ onDrop: ({ rows }) => setRows(rows) }}
        rows={rows}
      />
    </div>
  );
}

export function DraggableNestedRows() {
  const nameColumn: GridColumn<NestedRow> = {
    header: () => "Name",
    parent: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    child: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    grandChild: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    add: () => "Add",
  };

  const [rows, setRows] = useState<GridDataRow<NestedRow>[]>(() => [simpleHeader, ...createDraggableGroupRows()]);

  return (
    <GridTable
      columns={[collapseColumn<NestedRow>(), nameColumn]}
      rows={rows}
      dragAndDrop={{ onDrop: ({ rows }) => setRows(rows), canDrag: (row) => row.kind !== "add" }}
    />
  );
}

/** Top-level groups are fixed; subgroups and items can be reordered within their own level. */
export function DraggableNestedRowsFixedGroups() {
  const nameColumn: GridColumn<NestedRow> = {
    header: () => "Name",
    parent: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    child: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    grandChild: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    add: () => "Add",
  };

  const [rows, setRows] = useState<GridDataRow<NestedRow>[]>(() => [simpleHeader, ...createDraggableGroupRows()]);

  return (
    <GridTable
      columns={[collapseColumn<NestedRow>(), nameColumn]}
      rows={rows}
      dragAndDrop={{
        onDrop: ({ rows }) => setRows(rows),
        canDrag: (row) => row.kind !== "parent" && row.kind !== "add",
      }}
    />
  );
}

/** Top-level groups are fixed; subgroups and items can be reordered only within their own parent. */
export function DraggableNestedRowsLockedToTheirParent() {
  const nameColumn: GridColumn<NestedRow> = {
    header: () => "Name",
    parent: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    child: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    grandChild: (row) => ({ content: <div>{row.name}</div>, value: row.name }),
    add: () => "Add",
  };

  const [rows, setRows] = useState<GridDataRow<NestedRow>[]>(() => [simpleHeader, ...createDraggableGroupRows()]);

  return (
    <GridTable
      columns={[collapseColumn<NestedRow>(), nameColumn]}
      rows={rows}
      dragAndDrop={{
        onDrop: ({ rows }) => setRows(rows),
        canDrag: (row) => row.kind !== "parent" && row.kind !== "add",
        canDropInto: (group, draggedRow) => !!group.children?.some((row) => row.id === draggedRow.id),
      }}
    />
  );
}

export function DraggableCardRows() {
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
  };

  const actionColumn: GridColumn<Row> = {
    header: "Action",
    data: () => <div>Actions</div>,
    clientSideSort: false,
  };

  let rowArray: GridDataRow<Row>[] = new Array(26).fill(0);
  rowArray = rowArray.map((elem, idx) => ({
    kind: "data",
    id: "" + (idx + 1),
    data: { name: "" + (idx + 1), value: idx + 1 },
  }));

  const [rows, setRows] = useState<GridDataRow<Row>[]>([simpleHeader, ...rowArray]);

  // also works with as="table" and as="virtual"
  return (
    <GridTable
      columns={[nameColumn, actionColumn]}
      dragAndDrop={{ onDrop: ({ rows }) => setRows(rows) }}
      rows={rows}
      style={cardStyle}
    />
  );
}

export function CardViewInfiniteScroll() {
  const offeringNames = ["The Prescott", "The Rosalind", "The Winslow", "The Sutton", "The Hartley"];
  const statuses = ["Active", "Draft", "Archived"];

  const makeRows = useCallback(
    (offset: number, count: number): GridDataRow<PlanCardRow>[] =>
      zeroTo(count).map((i) => {
        const n = offset + i;
        return {
          kind: "data" as const,
          id: String(n),
          imgSrc: "plan-exterior.png",
          data: {
            offeringName: `${offeringNames[n % offeringNames.length]} ${n}`,
            planCode: `SFH-${String(100 + n).padStart(3, "0")}`,
            version: `v${1 + (n % 5)}.${n % 10}`,
            sqft: String(1_500 + (n % 20) * 100),
            beds: String(2 + (n % 4)),
            baths: String(1 + (n % 3)),
            elevations: String(1 + (n % 5)),
            width: `${30 + (n % 40)}`,
            depth: `${50 + (n % 40)}`,
            bidOut: (n * 7) % 100,
            status: statuses[n % statuses.length],
          },
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [data, setData] = useState<GridDataRow<PlanCardRow>[]>(() => [...createPlanCardRows(), ...makeRows(0, 50)]);
  const rows = useMemo(() => [simpleHeader, ...data], [data]);

  const columns: GridColumn<PlanCardRow>[] = useMemo(
    () => [
      {
        header: "Offering Name",
        data: ({ offeringName }) => ({
          content: offeringName,
          value: offeringName,
          cardSlot: cardTitleSlot(offeringName),
        }),
      },
      {
        header: "Plan Code",
        data: ({ planCode }) => ({ content: planCode, value: planCode, cardSlot: cardEyebrowSlot(planCode) }),
      },
      {
        header: "Version",
        data: ({ version }) => ({ content: version, value: version, cardSlot: cardBadgeSlot(version) }),
      },
      {
        header: "Sqft",
        name: "Sqft",
        data: ({ sqft }) => ({
          content: sqft,
          value: sqft,
          cardSlot: cardDataBlockSlot({ label: "Sqft", value: sqft }),
        }),
      },
      {
        header: "Beds",
        name: "Beds",
        data: ({ beds }) => ({
          content: beds,
          value: beds,
          cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }),
        }),
      },
      {
        header: "Baths",
        name: "Baths",
        data: ({ baths }) => ({
          content: baths,
          value: baths,
          cardSlot: cardDataBlockSlot({ label: "Baths", value: baths }),
        }),
      },
      {
        header: "Elevations",
        name: "Elevations",
        data: ({ elevations }) => ({
          content: elevations,
          value: elevations,
          cardSlot: cardDataBlockSlot({ label: "Elevations", value: elevations }),
        }),
      },
      {
        header: "Width",
        name: "Width",
        data: ({ width }) => ({
          content: width,
          value: width,
          cardSlot: cardDataBlockSlot({ label: "Width", value: width }),
        }),
      },
      {
        header: "Depth",
        name: "Depth",
        data: ({ depth }) => ({
          content: depth,
          value: depth,
          cardSlot: cardDataBlockSlot({ label: "Depth", value: depth }),
        }),
      },
      {
        header: "Bid out",
        name: "Bid out",
        data: ({ bidOut }) => ({ content: bidOut, value: bidOut, cardSlot: cardProgressSlot(bidOut) }),
      },
      {
        header: "Status",
        data: ({ status }) => ({ content: status, value: status, cardSlot: planStatusCardSlot(status) }),
      },
    ],
    [],
  );

  return (
    <div css={Css.df.fdc.vh100.$}>
      <div css={Css.fg1.$}>
        <GridTable
          as="card"
          columns={columns}
          rows={rows}
          infiniteScroll={{
            onEndReached() {
              setData((prev) => [...prev, ...makeRows(prev.length - createPlanCardRows().length, 50)]);
            },
          }}
        />
      </div>
    </div>
  );
}

type RowWithTotals = SimpleHeaderAndData<Data> | { kind: "totals"; id: "totals"; data: { value: number | undefined } };

type AlignmentData = { name: string | undefined; alignment: "left" | "right" | "center" };

type AlignmentRow = SimpleHeaderAndData<AlignmentData>;

type ExpandHeader = { id: "expandableHeader"; kind: "expandableHeader" };

type Header = { id: "header"; kind: "header" };

type ExpandableData = {
  kind: "data";
  data: {
    firstName: string | undefined;
    lastName: string | undefined;
    birthdate: string | undefined;
    age: number | undefined;
    favoriteSports: string[] | undefined;
    occupation: string | undefined;
    manager: string | undefined;
  };
};

type ExpandableRow = ExpandHeader | Header | ExpandableData;

type CompanionOptionData = {
  code: string;
  name: string;
  type: string;
  location: string;
  finish: string;
  vendor: string;
  leadTime: string;
  notes: string;
  cost: string;
  suggestion?: "add" | "remove";
};

type CompanionOptionRow = SimpleHeaderAndData<CompanionOptionData>;

/** Companion content for the InteractiveRowPinning stories; the row's own pin (in the actions column) pins both. */
function createPinningCompanion(message: string, position?: "leading" | "trailing"): GridRowCompanion {
  const content = () => <div css={Css.xs.px1.$}>{message}</div>;
  return position ? { position, content } : content;
}

function createCompanionWideColumns(): GridColumn<CompanionOptionRow>[] {
  return [
    selectColumn<CompanionOptionRow>({ sticky: "left" }),
    column<CompanionOptionRow>({
      id: "code",
      name: "Option Code",
      header: "Option Code",
      data: ({ code, suggestion }) => companionOptionCell(code, suggestion),
      w: "140px",
      sticky: "left",
    }),
    column<CompanionOptionRow>({
      id: "name",
      name: "Option Name",
      header: "Option Name",
      data: ({ name, suggestion }) => companionOptionCell(name, suggestion),
      w: "280px",
    }),
    column<CompanionOptionRow>({
      id: "type",
      name: "Type",
      header: "Type",
      data: ({ type, suggestion }) => companionOptionCell(type, suggestion),
      w: "160px",
    }),
    column<CompanionOptionRow>({
      id: "location",
      name: "Location",
      header: "Location",
      data: ({ location, suggestion }) => companionOptionCell(location, suggestion),
      w: "220px",
    }),
    column<CompanionOptionRow>({
      id: "finish",
      name: "Finish",
      header: "Finish",
      data: ({ finish }) => finish,
      w: "200px",
    }),
    column<CompanionOptionRow>({
      id: "vendor",
      name: "Vendor",
      header: "Vendor",
      data: ({ vendor }) => vendor,
      w: "220px",
    }),
    column<CompanionOptionRow>({
      id: "leadTime",
      name: "Lead Time",
      header: "Lead Time",
      data: ({ leadTime }) => leadTime,
      w: "160px",
    }),
    column<CompanionOptionRow>({ id: "notes", name: "Notes", header: "Notes", data: ({ notes }) => notes, w: "280px" }),
    column<CompanionOptionRow>({ id: "cost", name: "Cost", header: "Cost", data: ({ cost }) => cost, w: "140px" }),
    column<CompanionOptionRow>({
      id: "actions",
      name: "Actions",
      header: "Actions",
      data: () => "Actions",
      w: "140px",
      sticky: "right",
      clientSideSort: false,
    }),
  ];
}

function createCompanionWideRows(): GridDataRow<CompanionOptionRow>[] {
  const extra = zeroTo(12).map((i) => {
    const row: GridDataRow<CompanionOptionRow> = {
      kind: "data",
      id: String(i + 5),
      data: {
        code: `OPT${String(i + 100).padStart(4, "0")}`,
        name: `Additional Option ${i + 1}`,
        type: i % 2 === 0 ? "ADD-ON" : "BASE",
        location: `Kitchen ${109 + (i % 3)}`,
        finish: i % 2 === 0 ? "Stained Oak" : "Matte White",
        vendor: i % 2 === 0 ? "West Elm Millwork" : "Homebound Supply",
        leadTime: `${4 + (i % 5)} weeks`,
        notes: "Shown to force horizontal overflow in document scroll.",
        cost: `$${(1200 + i * 85).toLocaleString()}`,
      },
      ...(i % 4 === 0
        ? {
            companion: () => (
              <TableCompanionBanner
                tone="warning"
                message={`Referenced by ${i + 1} takeoff line${i === 0 ? "" : "s"}.`}
                actions={
                  <>
                    <Button label="Keep" variant="text" onClick={noop} />
                    <Button label="Remove" variant="text" onClick={noop} />
                  </>
                }
              />
            ),
          }
        : {}),
    };
    return row;
  });

  return [
    simpleHeader,
    {
      kind: "data",
      id: "1",
      data: {
        code: "—",
        name: "Add Stained Wood Ceiling",
        type: "—",
        location: "Kitchen 109",
        finish: "Stained Oak",
        vendor: "—",
        leadTime: "—",
        notes: "Not in the option library.",
        cost: "—",
        suggestion: "add",
      },
      companion: {
        position: "leading",
        content: () => (
          <TableCompanionBanner
            tone="error"
            message="Add Stained Wood Ceiling was not found in the option library. Review 2 Possible matches."
            actions={<Button label="Review Matches" variant="text" onClick={noop} />}
          />
        ),
      },
    },
    {
      kind: "data",
      id: "2",
      data: {
        code: "TRMCLG0004",
        name: "Slab Backsplash Upgrade",
        type: "ADD-ON",
        location: "Kitchen 109",
        finish: "Calacatta Gold",
        vendor: "Stone Yard",
        leadTime: "6 weeks",
        notes: "Referenced by takeoff lines in this room.",
        cost: "$4,200",
        suggestion: "remove",
      },
      companion: () => (
        <TableCompanionBanner
          tone="warning"
          message="Referenced by 1 takeoff line."
          actions={
            <>
              <Button label="Keep" variant="text" onClick={noop} />
              <Button label="Remove" variant="text" onClick={noop} />
            </>
          }
        />
      ),
    },
    {
      kind: "data",
      id: "3",
      data: {
        code: "CAB001",
        name: "Upper Cabinet Extension",
        type: "ADD-ON",
        location: "Kitchen 109",
        finish: "Matte White",
        vendor: "Cabinetworks",
        leadTime: "8 weeks",
        notes: "Used as a requirement for other options.",
        cost: "$1,850",
        suggestion: "remove",
      },
      companion: () => (
        <TableCompanionBanner
          tone="warning"
          message="Used as a requirement for 2 other options."
          actions={
            <>
              <Button label="Keep" variant="text" onClick={noop} />
              <Button label="Remove" variant="text" onClick={noop} />
            </>
          }
        />
      ),
    },
    {
      kind: "data",
      id: "4",
      data: {
        code: "FLR100",
        name: "Standard Vinyl Plank",
        type: "BASE",
        location: "Kitchen 109",
        finish: "Oak",
        vendor: "Homebound Supply",
        leadTime: "2 weeks",
        notes: "No companion on this row.",
        cost: "$980",
      },
    },
    ...extra,
  ];
}

type HierarchyTypeRow = SimpleHeaderAndData<{ name: string }>;

function HierarchyTypeTable({ levels }: { levels: 1 | 2 | 3 | 4 }) {
  const nameColumn: GridColumn<HierarchyTypeRow> = {
    header: "Name",
    data: ({ name }) => name,
    mw: "240px",
  };
  return (
    <GridTable
      columns={[collapseColumn<HierarchyTypeRow>(), selectColumn<HierarchyTypeRow>(), nameColumn]}
      rows={[simpleHeader, ...createHierarchyTypeRows(levels)]}
      style={{ allWhite: true, bordered: true, roundedHeader: true }}
    />
  );
}

function createHierarchyTypeRows(levels: 1 | 2 | 3 | 4): GridDataRow<HierarchyTypeRow>[] {
  const typeAt = (level: number) => (level === levels - 1 ? "Lowest" : level === 0 ? "Highest" : "Middle");
  const leafAt = (level: number): GridDataRow<HierarchyTypeRow> => ({
    kind: "data",
    id: `${levels}-${level}-leaf`,
    data: { name: `${typeAt(level)} level — no children` },
  });
  const branchAt = (level: number): GridDataRow<HierarchyTypeRow> => ({
    kind: "data",
    id: `${levels}-${level}-branch`,
    data: { name: `${typeAt(level)} level${level === levels - 1 ? "" : " — with children"}` },
    ...(level < levels - 1 ? { children: [leafAt(level + 1), branchAt(level + 1)] } : {}),
  });
  return [leafAt(0), branchAt(0)];
}

function createDraggableGroupRows(): GridDataRow<NestedRow>[] {
  const item = (id: string, name: string): GridDataRow<NestedRow> => ({
    kind: "grandChild",
    id,
    data: { name },
  });
  const subgroup = (id: string, name: string, items: GridDataRow<NestedRow>[]): GridDataRow<NestedRow> => ({
    kind: "child",
    id,
    data: { name },
    children: items,
  });
  return [
    {
      kind: "parent",
      id: "group-a",
      data: { name: "Group A" },
      children: [
        subgroup("sg-1", "Subgroup 1", [item("i-1", "Item 1"), item("i-2", "Item 2")]),
        subgroup("sg-2", "Subgroup 2", [item("i-3", "Item 3"), item("i-4", "Item 4")]),
      ],
    },
    {
      kind: "parent",
      id: "group-b",
      data: { name: "Group B" },
      children: [
        subgroup("sg-3", "Subgroup 3", [item("i-5", "Item 5"), item("i-6", "Item 6")]),
        subgroup("sg-4", "Subgroup 4", [item("i-7", "Item 7")]),
      ],
    },
  ];
}
