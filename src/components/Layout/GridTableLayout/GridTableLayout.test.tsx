import { act } from "@testing-library/react";
import { Button } from "src/components/Button";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import { useRightPaneActions } from "src/components/Layout/RightPaneLayout/useRightPane";
import { documentScrollRightPaneWidth } from "src/components/Layout/RightPaneLayout/withRightPane";
import { ScrollableParent } from "src/components/Layout/ScrollableParent";
import { ModalProvider } from "src/components/Modal/ModalContext";
import { cardStatusSlot, cardTitleSlot } from "src/components/Table/cardSlots";
import { setRunningInJest } from "src/components/Table/GridTable";
import { GridTableApiImpl } from "src/components/Table/GridTableApi";
import {
  actionColumn,
  collapseColumn,
  column,
  layoutGutterLeftColumnId,
  layoutGutterRightColumnId,
  numericColumn,
  selectColumn,
} from "src/components/Table/utils/columns";
import { type SimpleHeaderAndData, simpleHeader } from "src/components/Table/utils/simpleHelpers";
import { CenteredLayout } from "src/layouts/CenteredLayout/CenteredLayout";
import { DocumentScrollLayoutProvider } from "src/layouts/DocumentScrollLayoutContext";
import { selfTopSpacedAttr } from "src/layouts/layoutSpacing";
import {
  beamFloatingRightOffsetVar,
  beamRightPaneWidthVar,
  beamTableActionsHeightVar,
  documentScrollRightPaneWidthCss,
  smPageContentPaddingXValue,
} from "src/layouts/layoutVars";
import { setViewport } from "src/tests/viewport";
import { noop } from "src/utils/helpers";
import { cell, click, clickAndWait, render, tableSnapshot, type, typeAndWait, withRouter } from "src/utils/rtl";
import { vi } from "vitest";
import {
  GridTableLayout as GridTableLayoutComponent,
  type GridTableLayoutProps,
  useGridTableLayoutState,
} from "./GridTableLayout";
import { getGridTableViewStorageKey } from "./usePersistedTableView";

describe("GridTableLayout", () => {
  it("renders with static rows", async () => {
    // Given a GridTableLayout with static rows and search and filter config
    const r = await render(
      <TestWrapper
        layoutStateProps={{
          filter: {
            filterDefs: {
              needsRevision: checkboxFilter({
                label: "Needs Revision",
              }),
            },
            storageKey: "test",
          },
          search: "client",
        }}
        tableProps={{
          columns: getColumns(),
          rows: [simpleHeader, ...getRows()],
        }}
      />,
      withRouter(),
    );

    // Then the table actions are rendered (single filter is inline on desktop)
    expect(r.search).toHaveValue("");
    expect(r.filter_needsRevision).toBeInTheDocument();
    expect(r.query.gridTableLayoutActions_filterButton).toBeNull();
    expect(tableSnapshot(r)).toMatchInlineSnapshot(`
      "
      | Name  | Value | Action  |
      | ----- | ----- | ------- |
      | Alpha | 10    | Actions |
      | Beta  | 20    | Actions |
      | Gamma | 30    | Actions |
      "
    `);
  });

  it("renders with query table", async () => {
    // When the table is rendered with a query
    const r = await render(
      <TestWrapper
        layoutStateProps={{
          filter: {
            filterDefs: {
              needsRevision: checkboxFilter({
                label: "Needs Revision",
              }),
            },
            storageKey: "test",
          },
          // And no search config
        }}
        tableProps={{
          columns: getColumns(),
          query: {
            data: [
              { id: "1", name: "Delta", value: 100 },
              { id: "2", name: "Epsilon", value: 200 },
            ],
            loading: false,
          },
          createRows: (data) => [
            simpleHeader,
            ...(data?.map((row: Data & { id: string }) => ({ kind: "data", id: row.id, data: row })) ?? []),
          ],
        }}
      />,
      withRouter(),
    );

    // And the search to not be rended
    expect(r.query.search).not.toBeInTheDocument();
    // But the single filter is inline on desktop
    expect(r.filter_needsRevision).toBeInTheDocument();
    expect(r.query.gridTableLayoutActions_filterButton).toBeNull();

    // And the table content to be rendered
    expect(tableSnapshot(r)).toMatchInlineSnapshot(`
      "
      | Name    | Value | Action  |
      | ------- | ----- | ------- |
      | Delta   | 100   | Actions |
      | Epsilon | 200   | Actions |
      "
    `);
  });

  describe("column visibility", () => {
    it("does not render EditColumnsButton when hideEditColumns is true", async () => {
      // Given GridTableLayout with hideEditColumns=true
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          hideEditColumns={true}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      // Then EditColumnsButton is not rendered
      expect(r.query.editColumnsButton).not.toBeInTheDocument();
    });

    it("derives id and name from a string header when Edit Columns is enabled", async () => {
      // Given header-only columns with no id or name
      const api = new GridTableApiImpl<Row>();
      const columns = [
        column<Row>({ header: "Plan Code", data: (row) => row.name }),
        numericColumn<Row>({ header: "Sqft", data: (row) => row.value }),
      ];

      // When rendered in a GridTableLayout with Edit Columns
      const r = await render(
        <TestWrapper layoutStateProps={{}} tableProps={{ api, columns, rows: [simpleHeader, ...getRows()] }} />,
        withRouter(),
      );
      click(r.columns);

      // Then the ids come from the headers and Edit Columns labels the columns by header
      expect(api.getVisibleColumnIds()).toEqual(["planCode", "sqft"]);
      expect(r.getByRole("switch", { name: "Plan Code" })).toBeInTheDocument();
      // And toggling a column goes through its derived id
      click(r.columns_optionsqft);
      expect(api.getVisibleColumnIds()).toEqual(["planCode"]);
    });

    it("derives the id from an explicit name when the header is not a string", async () => {
      // Given a column with a function header and a name, but no id
      const api = new GridTableApiImpl<Row>();
      const columns = [column<Row>({ header: () => "Name", data: (row) => row.name, name: "Plan Code" })];

      // When rendered in a GridTableLayout with Edit Columns
      await render(
        <TestWrapper layoutStateProps={{}} tableProps={{ api, columns, rows: [simpleHeader, ...getRows()] }} />,
        withRouter(),
      );

      // Then the id comes from the name
      expect(api.getVisibleColumnIds()).toEqual(["planCode"]);
    });

    it("throws error when two headers derive the same id", async () => {
      // Given two columns whose headers both derive "price"
      const columns = [
        column<Row>({ header: "Price", data: (row) => row.name }),
        column<Row>({ header: "Price", data: (row) => row.value }),
      ];

      // When rendered in a GridTableLayout with Edit Columns
      const r = await render(
        <TestWrapper layoutStateProps={{}} tableProps={{ columns, rows: [simpleHeader, ...getRows()] }} />,
        withRouter(),
      );

      // Then it asks for an explicit id
      expect(r.baseElement).toHaveTextContent(
        'Column "Price" derives the id "price", which another column already uses',
      );
    });

    it("keeps generated ids for header-only columns when hideEditColumns is true", async () => {
      // Given header-only columns and hideEditColumns
      const api = new GridTableApiImpl<Row>();
      const columns = [column<Row>({ header: "Plan Code", data: (row) => row.name })];

      // When rendered in a GridTableLayout
      await render(
        <TestWrapper
          layoutStateProps={{}}
          hideEditColumns
          tableProps={{ api, columns, rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );

      // Then the id stays position-based, as before
      expect(api.getVisibleColumnIds()).toEqual(["beamColumn_0"]);
    });

    it("throws error when columns missing name and hideEditColumns is false", async () => {
      // Given columns without name property
      const columnsWithoutName = [column<Row>({ header: () => "Name", data: (row) => row.name, id: "name" })];

      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: columnsWithoutName,
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      expect(r.baseElement).toHaveTextContent(
        "Columns need an id and name when Edit Columns is enabled: use a string `header`, or set `name` (and `id`)",
      );
    });

    it("does not throw error when columns missing id/name and hideEditColumns is true", async () => {
      // Given columns without id/name but hideEditColumns=true
      const columnsWithoutId = [column<Row>({ header: () => "Name", data: (row) => row.name })];

      // Then it does not throw
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          hideEditColumns={true}
          tableProps={{
            columns: columnsWithoutId,
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      expect(r.gridTable).toBeInTheDocument();
    });
  });

  describe("view toggle", () => {
    it("should not display a view toggle if withCardView is undefined", async () => {
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      // Then ViewToggleButton is not rendered
      expect(r.query.viewToggleButton).not.toBeInTheDocument();
    });

    it("renders cards with defaultView=card without withCardView and without a toggle", async () => {
      setRunningInJest();
      // Given a layout locked to card via defaultView only (no toggle)
      type CardTestData = { name: string };
      type CardTestRow = SimpleHeaderAndData<CardTestData>;
      const cardCols = [
        column<CardTestRow>({
          id: "name",
          name: "Name",
          header: "Name",
          data: ({ name }) => ({ content: name, value: name, cardSlot: cardTitleSlot(name) }),
        }),
      ];
      // When rendered with defaultView="card" and no withCardView
      const r = await render(
        <GridTableLayoutComponent
          defaultView="card"
          hideEditColumns
          tableProps={{
            columns: cardCols,
            rows: [simpleHeader, { kind: "data" as const, id: "1", data: { name: "Alpha" } }],
          }}
        />,
        withRouter(),
      );
      // Then cards render and the view toggle is absent
      expect(r.tableCard_title).toHaveTextContent("Alpha");
      expect(r.query.viewToggleButton).not.toBeInTheDocument();
    });

    it("should display view toggle if withCardView is defined", async () => {
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
          withCardView
        />,
        withRouter(),
      );

      expect(r.viewToggleButton).toBeInTheDocument();
    });

    it("shows EditColumnsButton in list view and hides it in card view", async () => {
      // Given a GridTableLayout with hideable columns and card view enabled
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
          withCardView
        />,
        withRouter(),
      );

      // Then EditColumnsButton is visible in list view
      expect(r.columns).toBeInTheDocument();

      // When switching to card view
      click(r.viewToggleButton);
      click(r.viewToggleButton_card);

      // Then EditColumnsButton is hidden in card view
      expect(r.query.columns).not.toBeInTheDocument();
    });

    it("persists view selection to localStorage when toggled", async () => {
      const storageKey = getGridTableViewStorageKey("/");

      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
          withCardView
        />,
        withRouter(),
      );

      click(r.viewToggleButton);
      click(r.viewToggleButton_card);

      expect(localStorage.getItem(storageKey)).toBe("card");
    });

    it("restores view from localStorage on mount and trumps defaultView", async () => {
      localStorage.setItem(getGridTableViewStorageKey("/"), "card");

      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
          defaultView="list"
          withCardView
        />,
        withRouter(),
      );

      // Card view is restored from localStorage — EditColumnsButton is hidden in card view
      expect(r.query.kanban).not.toBeInTheDocument();
    });

    it("does not persist view when withCardView is undefined", async () => {
      const storageKey = getGridTableViewStorageKey("/");

      await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      expect(localStorage.getItem(storageKey)).toBeNull();
    });

    it("falls back to defaultView when localStorage has an invalid value", async () => {
      localStorage.setItem(getGridTableViewStorageKey("/"), "invalid");

      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          defaultView="list"
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
          withCardView
        />,
        withRouter(),
      );

      // Falls back to defaultView="list" — EditColumnsButton is visible in list view
      expect(r.columns).toBeInTheDocument();
    });

    it("renders card content using cardSlot columns when switched to card view", async () => {
      setRunningInJest();
      // Given a layout with cardSlot columns and a single data row
      type CardTestData = { name: string; status: string };
      type CardTestRow = SimpleHeaderAndData<CardTestData>;
      const cardCols = [
        column<CardTestRow>({
          id: "name",
          name: "Name",
          header: "Name",
          data: ({ name }) => ({ content: name, value: name, cardSlot: cardTitleSlot(name) }),
        }),
        column<CardTestRow>({
          id: "status",
          name: "Status",
          header: "Status",
          data: ({ status }) => ({
            content: status,
            value: status,
            cardSlot: cardStatusSlot({ text: status, type: "success" }),
          }),
        }),
      ];

      function CardViewWrapper() {
        const layoutState = useGridTableLayoutState({});
        return (
          <GridTableLayoutComponent
            layoutState={layoutState}
            withCardView
            tableProps={{
              columns: cardCols,
              rows: [
                simpleHeader,
                { kind: "data" as const, id: "row1", data: { name: "The Conroy", status: "Active" } },
              ],
            }}
          />
        );
      }

      const r = await render(<CardViewWrapper />, withRouter());

      // When switching to card view
      click(r.viewToggleButton);
      click(r.viewToggleButton_card);

      // Then the card shows the title and status
      expect(r.tableCard_title).toHaveTextContent("The Conroy");
      expect(r.tableCard_tag).toHaveTextContent("Active");
    });
  });

  describe("actions", () => {
    it("renders actions in table actions", async () => {
      // Given a GridTableLayout with only actions configured
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          hideEditColumns
          actions={[
            {
              kind: "menu",
              trigger: { icon: "verticalDots", variant: "outline" },
              items: [{ label: "First Action", onClick: noop }],
            },
          ]}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      // Then the action menu trigger is rendered in table actions
      expect(r.verticalDots).toBeInTheDocument();
    });
  });

  describe("selection summary", () => {
    it("counts selected rows before the columns selector, and hides with none selected", async () => {
      // Given a selectable table with the selection summary
      const r = await render(
        <GridTableLayoutComponent
          selectionSummary
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      // Then nothing shows while nothing is selected
      expect(r.query.selectionSummaryPill).toBeNull();

      // When selecting a row
      click(r.select_1);
      // Then the pill counts it
      expect(r.selectionSummaryPill).toHaveTextContent("1 Row SelectedClear");

      // And when selecting a second
      click(r.select_2);
      // Then it counts both, ahead of the columns selector
      expect(r.selectionSummaryPill).toHaveTextContent("2 Rows SelectedClear");
      expect(r.selectionSummaryPill.compareDocumentPosition(r.columns)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it("shows just the count on small screens", async () => {
      // Given a selectable table with the selection summary on a phone
      setViewport("sm");
      const r = await render(
        <GridTableLayoutComponent
          selectionSummary
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );

      // When selecting two rows
      click(r.select_1);
      click(r.select_2);

      // Then the pill shows just the count beside its ×
      expect(r.selectionSummaryPill.textContent).toBe("2");
    });

    it("deselects every row on Clear", async () => {
      // Given two selected rows
      const r = await render(
        <GridTableLayoutComponent
          selectionSummary
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);

      // When clicking the pill
      click(r.selectionSummaryPill);

      // Then nothing is selected and the pill is gone
      expect(r.select_0).not.toBeChecked();
      expect(r.select_1).not.toBeChecked();
      expect(r.select_2).not.toBeChecked();
      expect(r.query.selectionSummaryPill).toBeNull();
    });

    it("counts a checked group's rows, not the group", async () => {
      // Given a group of three rows
      const r = await render(
        <GridTableLayoutComponent<any, GroupedRow, any, any>
          selectionSummary
          tableProps={{
            columns: getGroupedColumns(),
            rows: [
              simpleHeader,
              {
                kind: "group",
                id: "g1",
                data: { name: "Framing" },
                children: [
                  { kind: "data", id: "1", data: { name: "Alpha", value: 10 } },
                  { kind: "data", id: "2", data: { name: "Beta", value: 20 } },
                  { kind: "data", id: "3", data: { name: "Gamma", value: 30 } },
                ],
              },
            ],
          }}
        />,
        withRouter(),
      );

      // When checking the group
      click(r.select_1);

      // Then its three rows count, and the group doesn't add a fourth
      expect(r.selectionSummaryPill).toHaveTextContent("3 Rows SelectedClear");
    });

    it("counts a row's childrenCount in place of its children", async () => {
      // Given a group whose 12 rows haven't loaded, so it's selectable on its own over a placeholder child
      // And a loaded group of two rows that also says how many it stands for
      const r = await render(
        <GridTableLayoutComponent<any, GroupedRow, any, any>
          selectionSummary
          tableProps={{
            columns: getGroupedColumns(),
            rows: [
              simpleHeader,
              {
                kind: "group",
                id: "g1",
                data: { name: "Plumbing" },
                childrenCount: 12,
                inferSelectedState: false,
                children: [{ kind: "data", id: "g1-loading", data: { name: "Loading", value: 0 }, selectable: false }],
              },
              {
                kind: "group",
                id: "g2",
                data: { name: "Framing" },
                childrenCount: 2,
                children: [
                  { kind: "data", id: "1", data: { name: "Alpha", value: 10 } },
                  { kind: "data", id: "2", data: { name: "Beta", value: 20 } },
                ],
              },
            ],
          }}
        />,
        withRouter(),
      );

      // When checking the unloaded group
      click(r.select_1);
      // Then it counts as its 12 rows
      expect(r.selectionSummaryPill).toHaveTextContent("12 Rows SelectedClear");

      // And when checking one of the loaded group's rows
      click(r.select_4);
      // Then the partly checked group counts only that row
      expect(r.selectionSummaryPill).toHaveTextContent("13 Rows SelectedClear");

      // And when checking its other row, which fills the group
      click(r.select_5);
      // Then the group counts as its 2, without its rows counting again
      expect(r.selectionSummaryPill).toHaveTextContent("14 Rows SelectedClear");
    });

    it("counts a partly loaded row's childrenCount once it's checked", async () => {
      // Given a group of 12 rows with only 2 loaded, ahead of a placeholder for the rest
      const r = await render(
        <GridTableLayoutComponent<any, GroupedRow, any, any>
          selectionSummary
          tableProps={{
            columns: getGroupedColumns(),
            rows: [
              simpleHeader,
              {
                kind: "group",
                id: "g1",
                data: { name: "Framing" },
                childrenCount: 12,
                children: [
                  { kind: "data", id: "1", data: { name: "Alpha", value: 10 } },
                  { kind: "data", id: "2", data: { name: "Beta", value: 20 } },
                  { kind: "data", id: "g1-loading", data: { name: "Loading", value: 0 }, selectable: false },
                ],
              },
            ],
          }}
        />,
        withRouter(),
      );

      // When checking one of its loaded rows
      click(r.select_2);
      // Then the partly checked group counts only that row
      expect(r.selectionSummaryPill).toHaveTextContent("1 Row SelectedClear");

      // And when checking its other loaded row, which checks the group
      click(r.select_3);
      // Then the group counts as all 12, without its loaded rows counting again
      expect(r.selectionSummaryPill).toHaveTextContent("12 Rows SelectedClear");
    });

    it("keeps counting a selected row after it leaves the rows", async () => {
      // Given a selected row
      const columns = [selectColumn<Row>(), ...getColumns()];
      const r = await render(
        <GridTableLayoutComponent selectionSummary tableProps={{ columns, rows: [simpleHeader, ...getRows()] }} />,
        withRouter(),
      );
      click(r.select_1);

      // When a server-side filter drops it from the rows
      r.rerender(
        <GridTableLayoutComponent
          selectionSummary
          tableProps={{ columns, rows: [simpleHeader, ...getRows().filter((row) => row.id !== "1")] }}
        />,
      );

      // Then it still counts, since it's still selected
      expect(r.selectionSummaryPill).toHaveTextContent("1 Row SelectedClear");
    });

    it("keeps counting a selected row after it leaves a group that has a childrenCount", async () => {
      // Given a checked group of two rows with a childrenCount
      const columns = getGroupedColumns();
      const r = await render(
        <GridTableLayoutComponent<any, GroupedRow, any, any>
          selectionSummary
          tableProps={{
            columns,
            rows: [
              simpleHeader,
              {
                kind: "group",
                id: "g1",
                data: { name: "Framing" },
                childrenCount: 2,
                children: [
                  { kind: "data", id: "1", data: { name: "Alpha", value: 10 } },
                  { kind: "data", id: "2", data: { name: "Beta", value: 20 } },
                ],
              },
            ],
          }}
        />,
        withRouter(),
      );
      click(r.select_1);

      // When a server-side filter drops Beta, and the group's count follows
      r.rerender(
        <GridTableLayoutComponent<any, GroupedRow, any, any>
          selectionSummary
          tableProps={{
            columns,
            rows: [
              simpleHeader,
              {
                kind: "group",
                id: "g1",
                data: { name: "Framing" },
                childrenCount: 1,
                children: [{ kind: "data", id: "1", data: { name: "Alpha", value: 10 } }],
              },
            ],
          }}
        />,
      );

      // Then Beta still counts on top of the group's one row
      expect(r.selectionSummaryPill).toHaveTextContent("2 Rows SelectedClear");
    });
  });

  describe("bulkCta", () => {
    it("counts selected rows before the columns selector, and hides with none selected", async () => {
      // Given a selectable table with a bulk action
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ onClick: noop }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      // Then nothing shows while nothing is selected
      expect(r.query.bulkActionButton).toBeNull();

      // When selecting a row
      click(r.select_1);
      // Then the action defaults to Edit and counts it
      expect(r.bulkActionButton_action).toHaveTextContent("Edit 1 Row");

      // And when selecting a second
      click(r.select_2);
      // Then it counts both, ahead of the columns selector
      expect(r.bulkActionButton_action).toHaveTextContent("Edit 2 Rows");
      expect(r.bulkActionButton.compareDocumentPosition(r.columns)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it("passes the selected rows to onClick", async () => {
      // Given an Assign action with two selected rows
      const onClick = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ label: "Assign", onClick }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);
      expect(r.bulkActionButton_action).toHaveTextContent("Assign 2 Rows");

      // When clicking the action
      click(r.bulkActionButton_action);

      // Then it gets both rows and their ids
      expect(onClick).toHaveBeenCalledWith(
        [expect.objectContaining({ id: "1" }), expect.objectContaining({ id: "2" })],
        ["1", "2"],
      );
    });

    it("passes every selected id to onClick, including rows that aren't loaded", async () => {
      // Given an Assign action over four selectable rows, with three loaded
      const onClick = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ label: "Assign", onClick }}
          allRowIds={["1", "2", "3", "4"]}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      // When selecting all via the header
      click(r.select_0);
      expect(r.bulkActionButton_action).toHaveTextContent("Assign 4 Rows");
      // And clicking the action
      click(r.bulkActionButton_action);
      // Then it gets the loaded rows, and every id including the unloaded one
      expect(onClick).toHaveBeenCalledWith(
        [
          expect.objectContaining({ id: "1" }),
          expect.objectContaining({ id: "2" }),
          expect.objectContaining({ id: "3" }),
        ],
        ["1", "2", "3", "4"],
      );
    });

    it("deselects every row on Clear, then calls onClear", async () => {
      // Given two selected rows
      const onClear = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ onClick: noop, onClear }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);

      // When clicking Clear
      click(r.bulkActionButton_clear);

      // Then nothing is selected, the button is gone, and the consumer is told
      expect(r.select_1).not.toBeChecked();
      expect(r.select_2).not.toBeChecked();
      expect(r.query.bulkActionButton).toBeNull();
      expect(onClear).toHaveBeenCalledOnce();
    });

    it("blocks a disabled action with its reason in a tooltip, but still clears", async () => {
      // Given a bulk action disabled with a reason, and two selected rows
      const onClick = vi.fn();
      const onClear = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ onClick, onClear, disabled: "Version is published" }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);

      // When clicking the action
      click(r.bulkActionButton_action);
      // Then onClick isn't called, and the action is marked disabled with the reason on its tooltip
      expect(onClick).not.toHaveBeenCalled();
      expect(r.bulkActionButton_action).toBeDisabled();
      expect(r.bulkActionButton_action_tooltip).toHaveAttribute("title", "Version is published");

      // And when clicking Clear
      click(r.bulkActionButton_clear);
      // Then it still deselects every row and calls onClear
      expect(r.select_1).not.toBeChecked();
      expect(r.select_2).not.toBeChecked();
      expect(onClear).toHaveBeenCalledOnce();
    });

    it("replaces the selection summary pill", async () => {
      // Given both the selection summary and a bulk action
      const r = await render(
        <GridTableLayoutComponent
          selectionSummary
          bulkCta={{ onClick: noop }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );

      // When selecting a row
      click(r.select_1);

      // Then only the bulk action shows
      expect(r.bulkActionButton).toBeVisible();
      expect(r.query.selectionSummaryPill).toBeNull();
    });

    it.each([
      ["false", () => false],
      ["a promise of false", async () => false],
    ])("keeps the selection when onBeforeClear returns %s", async (_, onBeforeClearResult) => {
      // Given two selected rows, and an onBeforeClear that declines
      const onBeforeClear = vi.fn(onBeforeClearResult);
      const onClear = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ onClick: noop, onBeforeClear, onClear }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);

      // When clicking Clear
      await clickAndWait(r.bulkActionButton_clear);

      // Then it asks once, the rows stay selected, and onClear isn't called
      expect(onBeforeClear).toHaveBeenCalledOnce();
      expect(r.select_1).toBeChecked();
      expect(r.select_2).toBeChecked();
      expect(onClear).not.toHaveBeenCalled();
    });

    it.each([
      ["true", () => true],
      ["nothing", () => {}],
      ["a promise of nothing", async () => {}],
    ])("clears when onBeforeClear returns %s, then calls onClear", async (_, onBeforeClearResult) => {
      // Given two selected rows, and an onBeforeClear that doesn't decline
      const onBeforeClear = vi.fn(onBeforeClearResult);
      const onClear = vi.fn();
      const r = await render(
        <GridTableLayoutComponent
          bulkCta={{ onClick: noop, onBeforeClear, onClear }}
          tableProps={{ columns: [selectColumn<Row>(), ...getColumns()], rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );
      click(r.select_1);
      click(r.select_2);

      // When clicking Clear
      await clickAndWait(r.bulkActionButton_clear);

      // Then it asks once, the rows are deselected, and onClear is called
      expect(onBeforeClear).toHaveBeenCalledOnce();
      expect(r.select_1).not.toBeChecked();
      expect(r.select_2).not.toBeChecked();
      expect(onClear).toHaveBeenCalledOnce();
    });
  });

  describe("document scroll layout", () => {
    afterEach(() => {
      document.documentElement.style.removeProperty(beamFloatingRightOffsetVar);
    });

    it("sets table actions height CSS var inside DocumentScrollLayoutProvider", async () => {
      const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        height: 40,
        width: 800,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        bottom: 40,
        right: 800,
        toJSON: () => ({}),
      } as DOMRect);

      try {
        // Given a GridTableLayout with filters inside a document-scroll layout
        // When the layout mounts
        const r = await render(
          <DocumentScrollLayoutProvider>
            <TestWrapper
              layoutStateProps={getFilterLayoutStateProps("document-scroll-test")}
              hideEditColumns
              tableProps={{
                columns: getColumns(),
                rows: [simpleHeader, ...getRows()],
              }}
            />
          </DocumentScrollLayoutProvider>,
          withRouter(),
        );

        // Then the table actions height var is set for sticky column header coordination
        expect(r.tableWrapper.style.getPropertyValue(beamTableActionsHeightVar)).toBe("40px");
      } finally {
        rectSpy.mockRestore();
      }
    });

    it("does not set table actions height CSS var outside DocumentScrollLayoutProvider", async () => {
      // Given a GridTableLayout with filters but no document-scroll layout
      // When the layout mounts
      const r = await render(
        <TestWrapper
          layoutStateProps={getFilterLayoutStateProps("legacy-layout-test")}
          hideEditColumns
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      // Then the table actions height var is not set
      expect(r.tableWrapper.style.getPropertyValue(beamTableActionsHeightVar)).toBe("");
    });

    it("marks the wrapper as self-spaced when the actions toolbar renders", async () => {
      // Given a GridTableLayout with filters, so the actions toolbar (and its own top padding) renders
      // When the layout mounts
      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            layoutStateProps={getFilterLayoutStateProps("self-spaced-test")}
            hideEditColumns
            tableProps={{
              columns: getColumns(),
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then a page header body will skip its first-child spacing for us
      expect(r.tableWrapper).toHaveAttribute(selfTopSpacedAttr);
    });

    it("does not mark the wrapper when there is no actions toolbar", async () => {
      // Given a GridTableLayout with no filters, search, or actions
      // When the layout mounts
      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            layoutStateProps={{}}
            hideEditColumns
            tableProps={{
              columns: getColumns(),
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then the page header body still supplies the top spacing
      expect(r.tableWrapper).not.toHaveAttribute(selfTopSpacedAttr);
    });

    it("injects layout gutter columns inside DocumentScrollLayoutProvider", async () => {
      const api = new GridTableApiImpl<Row>();

      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            hideEditColumns
            layoutStateProps={{}}
            tableProps={{
              api,
              columns: [collapseColumn<Row>(), selectColumn<Row>(), ...getColumns()],
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      expect(api.getVisibleColumnIds()[0]).toBe(layoutGutterLeftColumnId);
      expect(api.getVisibleColumnIds().at(-1)).toBe(layoutGutterRightColumnId);
      expect(r.gridTable).toBeInTheDocument();
    });

    it("does not inject layout gutter columns outside DocumentScrollLayoutProvider", async () => {
      const api = new GridTableApiImpl<Row>();

      await render(
        <TestWrapper
          hideEditColumns
          layoutStateProps={{}}
          tableProps={{
            api,
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      expect(api.getVisibleColumnIds()[0]).toBe("name");
    });

    it("renders the right pane beside the table when useRightPane opens it", async () => {
      // Given a GridTableLayout inside a document-scroll layout
      const r = await render(
        <DocumentScrollLayoutProvider>
          <OpenPaneButton />
          <TestWrapper
            hideEditColumns
            withRightPane
            layoutStateProps={{}}
            tableProps={{
              columns: getColumns(),
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then overlay layout is ready while the pane is closed (spacer width is 0)
      expect(r.documentScrollRightPaneLayout).toBeInTheDocument();
      expect(r.documentScrollRightPaneLayout_spacer).toBeInTheDocument();
      expect(r.documentScrollRightPaneLayout_spacer).toHaveStyle({ width: "0px" });
      expect(r.query.rightPaneContent).toBeNull();

      // When the pane is opened
      await clickAndWait(r.openPaneBtn);

      // Then the pane renders in flow after the table column
      expect(r.rightPaneContent).toBeInTheDocument();
      expect(r.documentScrollRightPaneLayout_spacer).toHaveStyle({
        width: documentScrollRightPaneWidthCss(documentScrollRightPaneWidth),
      });
      expect(r.documentScrollRightPaneLayout.style.getPropertyValue(beamRightPaneWidthVar)).toBe(
        documentScrollRightPaneWidthCss(documentScrollRightPaneWidth),
      );
      expect(document.documentElement.style.getPropertyValue(beamFloatingRightOffsetVar)).toBe(
        documentScrollRightPaneWidthCss(documentScrollRightPaneWidth),
      );
    });

    it("does not wrap in DocumentScrollOverlayRightPaneLayout without withRightPane", async () => {
      // Given a document-scroll GridTableLayout that did not opt into the right pane
      const r = await render(
        <DocumentScrollLayoutProvider>
          <OpenPaneButton />
          <TestWrapper
            hideEditColumns
            layoutStateProps={{}}
            tableProps={{
              columns: getColumns(),
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // When the pane context is opened
      await clickAndWait(r.openPaneBtn);

      // Then GridTableLayout does not host the document-scroll pane wrapper
      expect(r.query.documentScrollRightPaneLayout).toBeNull();
      expect(r.query.rightPaneContent).toBeNull();
    });

    it("does not render the document-scroll right pane outside DocumentScrollLayoutProvider", async () => {
      // Given a GridTableLayout outside document-scroll, even with withRightPane opted in
      const r = await render(
        <>
          <OpenPaneButton />
          <TestWrapper
            hideEditColumns
            withRightPane
            layoutStateProps={{}}
            tableProps={{
              columns: getColumns(),
              rows: [simpleHeader, ...getRows()],
            }}
          />
        </>,
        withRouter(),
      );

      // When opening the right pane context
      await clickAndWait(r.openPaneBtn);

      // Then GridTableLayout does not host the document-scroll pane or its column
      expect(r.query.rightPaneContent).toBeNull();
    });

    // `pageContentPaddingX` is a media query (12px below `md`, 24px above); jsdom never matches
    // `@media`, so these assert the base rule. The `mdAndUp` value is covered by Chromatic.
    it("insets the actions toolbar by default in a document-scroll layout", async () => {
      // Given a GridTableLayout in a document-scroll page body (not inside CenteredLayout)
      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            layoutStateProps={getFilterLayoutStateProps("toolbar-padding-test")}
            hideEditColumns
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then the toolbar insets from the viewport edge
      expect(r.gridTableLayoutActions_toolbar).toHaveStyle({
        paddingLeft: smPageContentPaddingXValue,
        paddingRight: smPageContentPaddingXValue,
      });
    });

    it("does not inset the actions toolbar inside CenteredLayout, which already insets children", async () => {
      // Given a GridTableLayout inside CenteredLayout on a document-scroll page
      const r = await render(
        <DocumentScrollLayoutProvider>
          <CenteredLayout size="lg">
            <TestWrapper
              layoutStateProps={getFilterLayoutStateProps("toolbar-centered-test")}
              hideEditColumns
              tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
            />
          </CenteredLayout>
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then the toolbar does not double up on the inset
      expect(r.gridTableLayoutActions_toolbar).toHaveStyle({ paddingLeft: "", paddingRight: "" });
    });

    it("does not inject layout gutter columns inside CenteredLayout", async () => {
      // Given a GridTableLayout inside CenteredLayout on a document-scroll page
      const api = new GridTableApiImpl<Row>();
      await render(
        <DocumentScrollLayoutProvider>
          <CenteredLayout size="lg">
            <TestWrapper
              hideEditColumns
              layoutStateProps={{}}
              tableProps={{ api, columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
            />
          </CenteredLayout>
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // Then the table aligns with the shell padding instead of its own gutters
      expect(api.getVisibleColumnIds()[0]).toBe("name");
    });

    function getFilterLayoutStateProps(storageKey: string) {
      return {
        filter: {
          filterDefs: {
            needsRevision: checkboxFilter({
              label: "Needs Revision",
            }),
          },
          storageKey,
        },
        search: "client" as const,
      };
    }
  });

  describe("filters", () => {
    it("removes the filter value when a pill is clicked", async () => {
      // Given three filters so controls nest behind the Filter toggle (pills show when closed)
      const storageKey = "pill-click-test";
      sessionStorage.setItem(storageKey, JSON.stringify({ needsRevision: true }));

      type ChipFilter = { needsRevision?: boolean; status?: string[]; archived?: boolean };
      let capturedFilter: ChipFilter = {};

      function FilterChipWrapper() {
        const layoutState = useGridTableLayoutState<ChipFilter>({
          filter: {
            filterDefs: {
              needsRevision: checkboxFilter({ label: "Needs Revision" }),
              status: multiFilter({
                options: [
                  { label: "Active", value: "active" },
                  { label: "Inactive", value: "inactive" },
                ],
                getOptionLabel: (o) => o.label,
                getOptionValue: (o) => o.value,
                label: "Status",
              }),
              archived: checkboxFilter({ label: "Archived" }),
            },
            storageKey: storageKey,
          },
        });
        capturedFilter = layoutState.filter;
        return (
          <GridTableLayoutComponent
            layoutState={layoutState}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        );
      }

      const r = await render(<FilterChipWrapper />, withRouter());
      expect(r.filter_pill_needsRevision).toBeInTheDocument();
      expect(capturedFilter).toEqual({ needsRevision: true });

      // When the pill is clicked
      click(r.filter_pill_needsRevision);

      // Then the pill is removed and the filter state is cleared
      expect(r.query.filter_pill_needsRevision).toBeNull();
      expect(capturedFilter).toEqual({});
    });

    it("keeps the filter panel closed by default", async () => {
      // Given three filters so controls nest behind the Filter toggle
      // When rendered without defaultFiltersExpanded
      const r = await render(
        <TestWrapper
          layoutStateProps={{ filter: { filterDefs: getThreeFilterDefs() } }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );

      // Then the filter controls are hidden
      expect(r.query.filter_needsRevision).toBeNull();
    });

    it("opens the filter panel when defaultFiltersExpanded is set", async () => {
      // Given three filters so controls nest behind the Filter toggle
      // When rendered with defaultFiltersExpanded
      const r = await render(
        <TestWrapper
          defaultFiltersExpanded
          layoutStateProps={{ filter: { filterDefs: getThreeFilterDefs() } }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter(),
      );

      // Then the filter controls are visible without clicking Filter
      expect(r.filter_needsRevision).toBeInTheDocument();
    });

    it("keeps filters in component state without a storageKey", async () => {
      // Given a filter with no storageKey
      let capturedFilter: Record<string, unknown> = {};
      function LocalFilterWrapper() {
        const layoutState = useGridTableLayoutState({ filter: { filterDefs: getThreeFilterDefs() } });
        capturedFilter = layoutState.filter;
        return (
          <GridTableLayoutComponent
            defaultFiltersExpanded
            layoutState={layoutState}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        );
      }
      const r = await render(<LocalFilterWrapper />, withRouter());
      expect(capturedFilter).toEqual({});

      // When a filter is toggled
      click(r.filter_needsRevision);

      // Then the filter state updates, and no shared fallback key is written to session storage
      expect(capturedFilter).toEqual({ needsRevision: true });
      expect(sessionStorage.getItem("unset-filter")).toBeNull();
    });
  });

  describe("scrollToTopOnFilterChange", () => {
    // jsdom doesn't implement `scrollIntoView` or element `scrollTo`
    const scrollIntoView = vi.fn();
    const scrollTo = vi.fn();
    beforeEach(() => {
      HTMLElement.prototype.scrollIntoView = scrollIntoView;
      HTMLElement.prototype.scrollTo = scrollTo;
    });
    afterEach(() => {
      scrollIntoView.mockReset();
      scrollTo.mockReset();
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo;
    });

    it("scrolls the ScrollableParent scroller to the top when a filter changes", async () => {
      // Given a nested-scroll GridTableLayout that opts into scrolling on filter changes
      const r = await render(
        <ScrollableParent>
          <TestWrapper
            layoutStateProps={getModalFilterProps("scrollable-parent-scroll-test")}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
            scrollToTopOnFilterChange
          />
        </ScrollableParent>,
        withRouter(),
      );

      // When a filter changes
      click(r.filter_needsRevision);

      // Then the scroller holding the portaled table body is scrolled to the top, not the whole wrapper
      expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: "smooth" });
      const scroller = scrollTo.mock.contexts[0] as HTMLElement;
      expect(scroller).toContainElement(r.getByText("Alpha"));
      expect(scroller).not.toContainElement(r.tableWrapper);
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("scrolls to the top of the table when a filter changes, but not on mount", async () => {
      // Given a document-scroll GridTableLayout that opts into scrolling on filter changes
      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            layoutStateProps={getModalFilterProps("scroll-on-filter-test")}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
            scrollToTopOnFilterChange
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );
      // Then mounting does not scroll
      expect(scrollIntoView).not.toHaveBeenCalled();

      // When a filter changes
      click(r.filter_needsRevision);

      // Then the table wrapper is scrolled to the top
      expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", block: "start", inline: "start" });
      expect(scrollIntoView.mock.contexts[0]).toBe(r.tableWrapper);
    });

    it("does not scroll when not opted in", async () => {
      // Given a GridTableLayout without scrollToTopOnFilterChange
      const r = await render(
        <DocumentScrollLayoutProvider>
          <TestWrapper
            layoutStateProps={getModalFilterProps("no-scroll-on-filter-test")}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );

      // When a filter changes
      click(r.filter_needsRevision);

      // Then the page does not scroll
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("waits for the query to load before scrolling", async () => {
      // Given a query table whose query refetches when the filter changes
      let loading = false;
      function QueryWrapper() {
        const layoutState = useGridTableLayoutState(getModalFilterProps("scroll-on-query-test"));
        return (
          <GridTableLayoutComponent
            layoutState={layoutState}
            scrollToTopOnFilterChange
            tableProps={{
              columns: getColumns(),
              query: { data: getRows(), loading },
              createRows: (data) => [simpleHeader, ...(data ?? [])],
            }}
          />
        );
      }
      const r = await render(<QueryWrapper />, withRouter());

      // When a filter changes while the query is loading
      loading = true;
      click(r.filter_needsRevision);
      // Then the page does not scroll yet
      expect(scrollIntoView).not.toHaveBeenCalled();

      // And when the query finishes loading
      loading = false;
      r.rerender(<QueryWrapper />);
      // Then the table is scrolled to the top
      expect(scrollIntoView).toHaveBeenCalledOnce();
    });

    it("does not scroll again for a refetch or an equal filter", async () => {
      // Given a query table that already scrolled for a filter change
      let loading = false;
      let layoutState: ReturnType<typeof useGridTableLayoutState<{ needsRevision: boolean }>>;
      function QueryWrapper() {
        layoutState = useGridTableLayoutState(getModalFilterProps("no-rescroll-test"));
        return (
          <GridTableLayoutComponent
            layoutState={layoutState}
            scrollToTopOnFilterChange
            tableProps={{
              columns: getColumns(),
              query: { data: getRows(), loading },
              createRows: (data) => [simpleHeader, ...(data ?? [])],
            }}
          />
        );
      }
      const r = await render(<QueryWrapper />, withRouter());
      click(r.filter_needsRevision);
      expect(scrollIntoView).toHaveBeenCalledOnce();

      // When the query refetches with the same filter
      loading = true;
      r.rerender(<QueryWrapper />);
      loading = false;
      r.rerender(<QueryWrapper />);
      // And an equal filter is set as a new object
      act(() => layoutState.setFilter({ ...layoutState.filter }));

      // Then the page does not scroll again
      expect(scrollIntoView).toHaveBeenCalledOnce();
    });
  });

  describe("empty state", () => {
    it("shows default empty state when there are no data rows and no emptyFallback", async () => {
      // Given a layout with only a header row and no emptyFallback
      // When the layout renders
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader],
          }}
        />,
        withRouter(),
      );

      // Then the default structured empty state replaces the table
      expect(r.gridTableEmptyState_title).toHaveTextContent("No results found");
      expect(r.query.gridTable).toBeNull();
      expect(r.query.gridTableEmptyState_description).toBeNull();
      expect(r.query.gridTableEmptyState_actions).toBeNull();
    });

    it("shows empty state instead of the table when there are no data rows", async () => {
      // Given a layout with emptyFallback and only a header row (no data rows)
      // When the layout renders
      const r = await render(
        <TestWrapper
          layoutStateProps={{}}
          emptyFallback="No product offerings found"
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader],
          }}
        />,
        withRouter(),
      );

      // Then the empty state is shown instead of the table
      expect(r.gridTableEmptyState_title).toHaveTextContent("No product offerings found");
      expect(r.query.gridTable).toBeNull();
    });

    it("shows filter description and clear action when client search filters out all rows", async () => {
      // Given a layout with client search, filters, and data rows
      const r = await render(
        <TestWrapper
          layoutStateProps={{
            filter: {
              filterDefs: {
                needsRevision: checkboxFilter({ label: "Needs Revision" }),
              },
              storageKey: "empty-state-test",
            },
            search: "client",
          }}
          emptyFallback="No product offerings found"
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      // When the search string filters out all rows
      await typeAndWait(r.search, "zzz-no-match");
      expect(r.gridTableEmptyState_title).toBeInTheDocument();

      // Then the empty state shows filter guidance and a clear action
      expect(r.gridTableEmptyState_title).toHaveTextContent("No product offerings found");
      expect(r.gridTableEmptyState_description).toHaveTextContent("Try adjusting your search or filters.");
      expect(r.gridTableEmptyState_actions).toHaveTextContent("Clear Filters");
    });

    it("passes the tableProps emptyState illustration through with the filter defaults", async () => {
      // Given a layout with client search and an emptyState illustration on the table props
      const r = await render(
        <TestWrapper
          layoutStateProps={{
            filter: {
              filterDefs: {
                needsRevision: checkboxFilter({ label: "Needs Revision" }),
              },
              storageKey: "empty-state-illustration-test",
            },
            search: "client",
          }}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
            emptyState: { title: "No documents found", illustration: <svg /> },
          }}
        />,
        withRouter(),
      );

      // When the search string filters out all rows
      await typeAndWait(r.search, "zzz-no-match");

      // Then the illustration renders and the filter description and clear action still apply
      expect(r.gridTableEmptyState_illustration).toBeInTheDocument();
      expect(r.gridTableEmptyState_title).toHaveTextContent("No documents found");
      expect(r.gridTableEmptyState_description).toHaveTextContent("Try adjusting your search or filters.");
      expect(r.gridTableEmptyState_actions).toHaveTextContent("Clear Filters");
    });

    it("clears filters from the empty state clear action", async () => {
      // Given a layout with client search, filters, and data rows
      const r = await render(
        <TestWrapper
          layoutStateProps={{
            filter: {
              filterDefs: {
                needsRevision: checkboxFilter({ label: "Needs Revision" }),
              },
              storageKey: "empty-state-clear-test",
            },
            search: "client",
          }}
          emptyFallback="No product offerings found"
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />,
        withRouter(),
      );

      await typeAndWait(r.search, "zzz-no-match");
      expect(r.clearFilters).toBeInTheDocument();

      // When the clear-filters action is clicked
      click(r.clearFilters);
      expect(r.gridTable).toBeInTheDocument();

      // Then the search input is also reset, not just the underlying search string
      expect(r.search).toHaveValue("");

      // Then the table shows the data rows again
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value | Action  |
        | ----- | ----- | ------- |
        | Alpha | 10    | Actions |
        | Beta  | 20    | Actions |
        | Gamma | 30    | Actions |
        "
      `);
    });
  });

  it("lets a style def opt out of the top border", async () => {
    // Given a GridTableLayout whose style def turns off the top border
    const r = await render(
      <TestWrapper
        layoutStateProps={{}}
        tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()], style: { bordered: "none" } }}
      />,
      withRouter(),
    );
    // Then the header cells have no top border
    expect(cell(r, 0, 0)).not.toHaveStyle({ borderTopWidth: "1px" });
  });

  it("passes infiniteScroll prop to the underlying table", async () => {
    setRunningInJest();
    // Given a GridTableLayout with infiniteScroll configured
    const onEndReached = vi.fn();
    const r = await render(
      <TestWrapper
        layoutStateProps={{ search: "client" as const }}
        tableProps={{
          as: "virtual",
          columns: getColumns(),
          rows: [simpleHeader, ...getRows()],
          infiniteScroll: { onEndReached },
        }}
      />,
      withRouter(),
    );
    // When the table renders, it should display the rows without error
    expect(tableSnapshot(r)).toMatchInlineSnapshot(`
      "
      | Name  | Value | Action  |
      | ----- | ----- | ------- |
      | Alpha | 10    | Actions |
      | Beta  | 20    | Actions |
      | Gamma | 30    | Actions |
      "
    `);
    // And onEndReached can be called as Virtuoso would call it at runtime
    act(() => {
      onEndReached(3);
    });
    expect(onEndReached).toHaveBeenCalledWith(3);
  });

  it("applies layout gutters in a modal and publishes the actions height", async () => {
    // Given a document-scroll page with the table inside a modal
    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      height: 40,
      width: 800,
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      bottom: 40,
      right: 800,
      toJSON: () => ({}),
    } as DOMRect);
    const api = new GridTableApiImpl<Row>();

    try {
      const r = await render(
        <DocumentScrollLayoutProvider>
          <ModalProvider>
            <TestWrapper
              hideEditColumns
              layoutStateProps={getModalFilterProps("modal-chrome")}
              tableProps={{
                api,
                columns: getColumns(),
                rows: [simpleHeader, ...getRows()],
              }}
            />
          </ModalProvider>
        </DocumentScrollLayoutProvider>,
        withRouter(),
      );
      // Then the modal table gets layout gutters, and the actions height is published so the header sticks below them.
      expect(api.getVisibleColumnIds()[0]).toBe(layoutGutterLeftColumnId);
      expect(api.getVisibleColumnIds().at(-1)).toBe(layoutGutterRightColumnId);
      expect(r.tableWrapper.style.getPropertyValue(beamTableActionsHeightVar)).toBe("40px");
    } finally {
      rectSpy.mockRestore();
    }
  });

  it("pins actions to the modal scroller", async () => {
    // Given a modal table
    const r = await render(
      <ModalProvider>
        <TestWrapper
          hideEditColumns
          layoutStateProps={getModalFilterProps("modal-scroll")}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />
      </ModalProvider>,
      withRouter(),
    );
    // Then the actions stick inside the modal instead of owning a separate scroller
    expect(r.stickyContent).toHaveStyle({ position: "sticky" });
    expect(r.query.scroll).toBeNull();
  });

  it("pins actions for a virtualized modal table", async () => {
    // Given a virtualized table in a modal. jsdom cannot mount Virtuoso, so this stays a div table.
    setRunningInJest();
    const r = await render(
      <ModalProvider>
        <TestWrapper
          hideEditColumns
          layoutStateProps={getModalFilterProps("modal-virtual-scroll")}
          tableProps={{
            as: "virtual",
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />
      </ModalProvider>,
      withRouter(),
    );
    // Then the actions still stick, and the table renders in the modal flow
    expect(r.stickyContent).toHaveStyle({ position: "sticky" });
    expect(r.gridTable).toBeInTheDocument();
  });

  it("does not adopt a filter from the page query", async () => {
    // Given the page already has a filter query param and nothing stored for the modal
    const storageKey = "modal-filter";
    sessionStorage.removeItem(storageKey);
    const r = await render(
      <ModalProvider>
        <TestWrapper
          hideEditColumns
          layoutStateProps={{
            filter: {
              filterDefs: {
                needsRevision: checkboxFilter({ label: "Needs Revision" }),
              },
              storageKey,
            },
          }}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />
      </ModalProvider>,
      withRouter(`/?filter=${encodeURIComponent(JSON.stringify({ needsRevision: true }))}`),
    );
    // Then the modal table ignores the page filter
    expect(r.query.filter_pill_needsRevision).toBeNull();
  });

  it("keeps group by off the page query param", async () => {
    // Given the page groupBy query param and a modal table
    const r = await render(
      <ModalProvider>
        <TestWrapper
          hideEditColumns
          layoutStateProps={{
            groupBy: { none: "None", status: "Status" },
            filter: {
              filterDefs: {
                needsRevision: checkboxFilter({ label: "Needs Revision" }),
              },
              storageKey: "modal-group-by",
            },
          }}
          tableProps={{
            columns: getColumns(),
            rows: [simpleHeader, ...getRows()],
          }}
        />
      </ModalProvider>,
      withRouter("/?groupBy=status"),
    );
    // When the consolidated filter panel is opened
    click(r.gridTableLayoutActions_filterButton);
    // Then group by starts at the first option instead of the page param
    expect(r.groupBy).toHaveTextContent("None");
  });

  describe("search query param", () => {
    it("applies the search query param on mount", async () => {
      // Given the page already has a search query param
      const r = await render(
        <TestWrapper
          layoutStateProps={{ search: "client" }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        withRouter("/?search=alpha"),
      );
      // Then the search box shows it
      expect(r.search).toHaveValue("alpha");
      // And the rows are filtered by it without typing
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value | Action  |
        | ----- | ----- | ------- |
        | Alpha | 10    | Actions |
        "
      `);
    });

    it("returns the search query param as the initial server search string", async () => {
      // Given the page already has a search query param and a server search
      const searchStrings: (string | undefined)[] = [];
      function ServerSearchWrapper() {
        const layoutState = useGridTableLayoutState({ search: "server" });
        searchStrings.push(layoutState.searchString);
        return (
          <GridTableLayoutComponent
            layoutState={layoutState}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        );
      }
      await render(<ServerSearchWrapper />, withRouter("/?search=alpha"));
      // Then every render has the restored value, so no query runs with an empty search
      expect(new Set(searchStrings)).toEqual(new Set(["alpha"]));
    });

    it("writes the typed search to the search query param", async () => {
      // Given a page with no search yet
      const router = withRouter();
      const r = await render(
        <TestPage
          layoutStateProps={{ search: "client" }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        router,
      );
      // When the user types
      await typeAndWait(r.search, "beta");
      // Then the page query param holds the search, so a reload restores it
      expect(router.location.search).toBe("?search=beta");
    });

    it("empties the search box when the search is cleared from outside the layout", async () => {
      // Given a page searching for "alpha"
      const router = withRouter("/?search=alpha");
      const r = await render(
        <TestPage
          layoutStateProps={{ search: "client" }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        router,
      );
      expect(r.search).toHaveValue("alpha");
      // When something outside the layout clears the filters, e.g. a toast's action
      click(r.outsideClear);
      // Then the search box empties and the page drops the search query param
      expect(r.search).toHaveValue("");
      expect(router.location.search).toBe("");
      // And every row shows
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value | Action  |
        | ----- | ----- | ------- |
        | Alpha | 10    | Actions |
        | Beta  | 20    | Actions |
        | Gamma | 30    | Actions |
        "
      `);
    });

    it("drops typing that hasn't searched yet when the search is cleared from outside the layout", async () => {
      // Given a page with no search yet, and typing whose debounced search hasn't run
      const router = withRouter();
      const r = await render(
        <TestPage
          layoutStateProps={{ search: "client" }}
          tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
        />,
        router,
      );
      type(r.search, "beta");
      // When something outside the layout clears the filters, and the debounce would have run
      await clickAndWait(r.outsideClear);
      // Then the typed text never searches
      expect(r.search).toHaveValue("");
      expect(router.location.search).toBe("");
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        | Name  | Value | Action  |
        | ----- | ----- | ------- |
        | Alpha | 10    | Actions |
        | Beta  | 20    | Actions |
        | Gamma | 30    | Actions |
        "
      `);
    });

    it("does not read or write the page search query param in a modal", async () => {
      // Given a page search query param but the table is used in a modal
      // When the table is mounted
      const router = withRouter("/?search=alpha");
      const r = await render(
        <ModalProvider>
          <TestWrapper
            layoutStateProps={{ search: "client" }}
            tableProps={{ columns: getColumns(), rows: [simpleHeader, ...getRows()] }}
          />
        </ModalProvider>,
        router,
      );
      // Then the search box is empty and all rows are shown in the table
      expect(r.search).toHaveValue("");
      expect(tableSnapshot(r)).toMatchInlineSnapshot(`
        "
        |  | Name  | Value | Action  |  |
        |  | ----- | ----- | ------- |  |
        |  | Alpha | 10    | Actions |  |
        |  | Beta  | 20    | Actions |  |
        |  | Gamma | 30    | Actions |  |
        "
      `);
      // When the user types
      await typeAndWait(r.search, "beta");
      // Then the page query param is unchanged
      expect(router.location.search).toBe("?search=alpha");
    });
  });
});

function getModalFilterProps(storageKey: string) {
  return {
    filter: {
      filterDefs: {
        needsRevision: checkboxFilter({ label: "Needs Revision" }),
      },
      storageKey,
    },
  };
}

type Data = { name: string | undefined; value: number | undefined };
type HeaderRow = { kind: "header"; id: string; data: undefined };
type DataRow = { kind: "data"; id: string; data: Data };
type Row = HeaderRow | DataRow;
type GroupRow = { kind: "group"; id: string; data: { name: string } };
type GroupedRow = HeaderRow | GroupRow | DataRow;

// Because we also want to test the use of the useGridTableLayoutState hook, we need create a wrapper component
type TestWrapperProps = Omit<GridTableLayoutProps<any, Row, any, any>, "layoutState"> & {
  layoutStateProps: Parameters<typeof useGridTableLayoutState>[0];
};
function TestWrapper(props: TestWrapperProps) {
  const layoutState = useGridTableLayoutState(props.layoutStateProps);
  return <GridTableLayoutComponent {...props} layoutState={layoutState} />;
}

/** The layout on a page, with a clear button outside it. */
function TestPage(props: TestWrapperProps) {
  const layoutState = useGridTableLayoutState(props.layoutStateProps);
  return (
    <>
      <Button label="Clear" onClick={() => layoutState.clearFilters()} data-testid="outsideClear" />
      <GridTableLayoutComponent {...props} layoutState={layoutState} />
    </>
  );
}

function getThreeFilterDefs() {
  return {
    needsRevision: checkboxFilter({ label: "Needs Revision" }),
    archived: checkboxFilter({ label: "Archived" }),
    flagged: checkboxFilter({ label: "Flagged" }),
  };
}

function OpenPaneButton() {
  const { openRightPane } = useRightPaneActions();
  return (
    <Button data-testid="openPaneBtn" label="Open pane" onClick={() => openRightPane({ content: <div>Detail</div> })} />
  );
}

function getColumns() {
  return [
    column<Row>({ header: () => "Name", data: (row) => row.name, id: "name", name: "Name", canHide: true }),
    numericColumn<Row>({ header: () => "Value", data: (row) => row.value, id: "value", name: "Value", canHide: true }),
    actionColumn<Row>({ header: () => "Action", data: () => <div>Actions</div>, id: "action", name: "Action" }),
  ];
}

function getGroupedColumns() {
  return [
    selectColumn<GroupedRow>(),
    column<GroupedRow>({
      header: () => "Name",
      group: (row) => row.name,
      data: (row) => row.name,
      id: "name",
      name: "Name",
      canHide: true,
    }),
  ];
}

function getRows(): Row[] {
  return [
    { kind: "data", id: "1", data: { name: "Alpha", value: 10 } },
    { kind: "data", id: "2", data: { name: "Beta", value: 20 } },
    { kind: "data", id: "3", data: { name: "Gamma", value: 30 } },
  ];
}
