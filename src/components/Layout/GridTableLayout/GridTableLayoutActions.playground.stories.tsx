import type { Meta } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import type { FilterDefs } from "src/components/Filters/types";
import type { HeaderAction } from "src/components/Headers/HeaderActions";
import type { GridDataRow } from "src/components/Table/components/Row";
import type { GridColumn } from "src/components/Table/types";
import { column, selectColumn } from "src/components/Table/utils/columns";
import { type SimpleHeaderAndData, simpleHeader } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import { newStory, withBeamDecorator, withRouter } from "src/utils/sb";
import { GridTableLayout, useGridTableLayoutState } from "./GridTableLayout";
import { GridTableLayoutActions } from "./GridTableLayoutActions";

type Data = { name: string; tag: string };
type Row = SimpleHeaderAndData<Data>;
type ViewMode = "cost" | "price";
type ResponsiveFilter = { needsRevision?: boolean; status?: string[]; archived?: boolean };

export default {
  title: "Playground/GridTableLayoutActions",
  component: GridTableLayoutActions,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "padded", chromatic: { disableSnapshot: true } },
} satisfies Meta;

type ResponsiveDisplayArgs = {
  hasSearch: boolean;
  filterCount: number;
  hasGroupBy: boolean;
  hasViewModeToggle: boolean;
  hasRowSelection: boolean;
  hasEditColumns: boolean;
  hasListCardView: boolean;
  hasOverflowActions: boolean;
};

/**
 * Inside a container too narrow for the full controls, the toolbar switches to its mobile format once
 * its left and right slots get within 40px of each other. Drag the bottom-right corner to resize, and use
 * the controls to try different combinations.
 */
export const ResponsiveDisplay = newStory(
  (args: ResponsiveDisplayArgs) => {
    const {
      hasSearch,
      filterCount,
      hasGroupBy,
      hasViewModeToggle,
      hasRowSelection,
      hasEditColumns,
      hasListCardView,
      hasOverflowActions,
    } = args;
    const [viewMode, setViewMode] = useState<ViewMode>("cost");
    const responsiveFilterDefs = useMemo(
      () =>
        Object.fromEntries(
          Object.entries(createResponsiveFilters()).slice(0, filterCount),
        ) as FilterDefs<ResponsiveFilter>,
      [filterCount],
    );
    const layoutState = useGridTableLayoutState<ResponsiveFilter>({
      filter: filterCount
        ? { filterDefs: responsiveFilterDefs, storageKey: `table-actions-responsive-${filterCount}` }
        : undefined,
      search: hasSearch ? "client" : undefined,
      groupBy: hasGroupBy ? { none: "None", tag: "Tag" } : undefined,
    });
    const tableColumns = useMemo(
      () => (hasRowSelection ? [selectColumn<Row>(), ...createColumns()] : createColumns()),
      [hasRowSelection],
    );
    const rows = useMemo(() => createRows(), []);
    const overflowMenu = useMemo(() => createOverflowMenu(), []);

    return (
      <div css={Css.w("600px").maxw("100%").hPx(360).add("resize", "horizontal").oa.ba.bcGray300.px2.$}>
        <GridTableLayout
          layoutState={layoutState}
          selectionSummary={hasRowSelection}
          hideEditColumns={!hasEditColumns}
          withCardView={hasListCardView}
          viewModeToggle={hasViewModeToggle ? viewModeButtons(viewMode, setViewMode) : undefined}
          actions={hasOverflowActions ? [overflowMenu] : undefined}
          tableProps={{ columns: tableColumns, rows }}
        />
      </div>
    );
  },
  {
    args: {
      hasSearch: true,
      filterCount: 2,
      hasGroupBy: false,
      hasViewModeToggle: true,
      hasRowSelection: true,
      hasEditColumns: true,
      hasListCardView: true,
      hasOverflowActions: true,
    },
    // Explicit controls, since `newStory` hides the render's args from Storybook's control inference
    argTypes: {
      hasSearch: { control: "boolean" },
      filterCount: { control: { type: "range", min: 0, max: 3, step: 1 } },
      hasGroupBy: { control: "boolean" },
      hasViewModeToggle: { control: "boolean" },
      hasRowSelection: { control: "boolean" },
      hasEditColumns: { control: "boolean" },
      hasListCardView: { control: "boolean" },
      hasOverflowActions: { control: "boolean" },
    },
  },
);

function createColumns(): GridColumn<Row>[] {
  return [
    column<Row>({ id: "name", name: "Name", header: "Name", data: (row) => row.name, canHide: true }),
    column<Row>({ id: "tag", name: "Tag", header: "Tag", data: (row) => row.tag, canHide: true }),
  ];
}

function createResponsiveFilters(): FilterDefs<ResponsiveFilter> {
  return {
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
  };
}

function createRows(): GridDataRow<Row>[] {
  return [
    simpleHeader,
    { kind: "data", id: "1", data: { name: "Kitchen", tag: "Interior" }, initSelected: true },
    { kind: "data", id: "2", data: { name: "Garage", tag: "Exterior" }, initSelected: true },
    { kind: "data", id: "3", data: { name: "Patio", tag: "Exterior" } },
  ];
}

function createOverflowMenu(): HeaderAction {
  return {
    kind: "menu",
    tooltip: "More actions",
    trigger: { icon: "verticalDots", variant: "outline" },
    items: [
      { label: "Export", onClick: () => {} },
      { label: "Archive", onClick: () => {} },
    ],
  };
}

function viewModeButtons(viewMode: ViewMode, setViewMode: (mode: ViewMode) => void) {
  return [
    { text: "Cost", active: viewMode === "cost", onClick: () => setViewMode("cost") },
    { text: "Price", active: viewMode === "price", onClick: () => setViewMode("price") },
  ];
}
