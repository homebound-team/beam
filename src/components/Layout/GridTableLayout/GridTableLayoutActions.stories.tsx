import type { Meta } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import type { FilterDefs } from "src/components/Filters/types";
import type { TableView } from "src/components/Table/components/ViewToggleButton";
import { GridTableApiImpl } from "src/components/Table/GridTableApi";
import type { GridColumn } from "src/components/Table/types";
import { column } from "src/components/Table/utils/columns";
import type { SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { viewportModes, withBeamDecorator, withRouter } from "src/utils/sb";
import { GridTableLayoutActions } from "./GridTableLayoutActions";

type Data = { name: string; tag: string };
type Row = SimpleHeaderAndData<Data>;
type TestFilter = { needsRevision?: boolean; status?: string[] };
type ViewMode = "cost" | "price";

export default {
  title: "Components/Layout/GridTableLayout/GridTableLayoutActions",
  component: GridTableLayoutActions,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "padded" },
} satisfies Meta;

/** On mobile, the toggle moves to the top of the columns menu; it stays in the toolbar only when it's the sole item there. */
export function WithViewModeToggle() {
  const columns = useMemo(() => createColumns(), []);
  const api = useMemo(() => new GridTableApiImpl<Row>(), []);
  const [viewMode, setViewMode] = useState<ViewMode>("cost");
  return (
    <GridTableLayoutActions
      viewModeToggle={viewModeButtons(viewMode, setViewMode)}
      hasHideableColumns
      columns={columns}
      api={api}
      view="list"
      setView={() => {}}
    />
  );
}

WithViewModeToggle.parameters = { chromatic: { modes: viewportModes("desktop", "mobile1") } };

export function AllFeatures() {
  const columns = useMemo(() => createColumns(), []);
  const api = useMemo(() => new GridTableApiImpl<Row>(), []);
  const filterDefs = useMemo(() => createFilterDefs(), []);
  const [filter, setFilter] = useState<TestFilter>({ status: ["active"] });
  const [view, setView] = useState<TableView>("list");
  const [viewMode, setViewMode] = useState<ViewMode>("cost");
  return (
    <GridTableLayoutActions
      searchProps={{ value: "", onChange: () => {} }}
      filterDefs={filterDefs}
      filter={filter}
      setFilter={setFilter}
      hasHideableColumns={true}
      columns={columns}
      api={api}
      withCardView
      view={view}
      setView={setView}
      viewModeToggle={viewModeButtons(viewMode, setViewMode)}
      actions={[
        {
          kind: "menu",
          tooltip: "More actions",
          trigger: { icon: "verticalDots", variant: "outline" },
          items: [
            { label: "Export", onClick: () => {} },
            { label: "Import", onClick: () => {} },
            { label: "Archive", onClick: () => {} },
          ],
        },
      ]}
    />
  );
}

function createColumns(): GridColumn<Row>[] {
  return [
    column<Row>({ id: "name", name: "Name", header: "Name", data: (row) => row.name, canHide: true }),
    column<Row>({ id: "tag", name: "Tag", header: "Tag", data: (row) => row.tag, canHide: true }),
  ];
}

function createFilterDefs(): FilterDefs<TestFilter> {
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
  };
}

function viewModeButtons(viewMode: ViewMode, setViewMode: (mode: ViewMode) => void) {
  return [
    { text: "Cost", active: viewMode === "cost", onClick: () => setViewMode("cost") },
    { text: "Price", active: viewMode === "price", onClick: () => setViewMode("price") },
  ];
}
