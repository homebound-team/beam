import type { Meta } from "@storybook/react-vite";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiBanner } from "src/components/AiBanner";
import { Button } from "src/components/Button";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import { PageHeader } from "src/components/Headers/PageHeader";
import { RightPanePanel } from "src/components/Layout/RightPaneLayout/RightPanePanel";
import { useRightPaneActions } from "src/components/Layout/RightPaneLayout/useRightPane";
import { ModalBody, ModalFooter, ModalHeader } from "src/components/Modal/Modal";
import { useModal } from "src/components/Modal/useModal";
import {
  cardBadgeSlot,
  cardDataBlockSlot,
  cardEyebrowSlot,
  cardProgressSlot,
  cardStatusSlot,
  cardTitleSlot,
} from "src/components/Table/cardSlots";
import type { GridDataRow } from "src/components/Table/components/Row";
import { columnWidthKeyVersion } from "src/components/Table/hooks/useSetupColumnSizes";
import type { GridColumn } from "src/components/Table/types";
import {
  collapseColumn,
  column,
  groupColumns,
  numericColumn,
  rowActionsColumn,
  selectColumn,
} from "src/components/Table/utils/columns";
import type { SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { simpleExpandableHeader, simpleGroupHeader, simpleHeader } from "src/components/Table/utils/simpleHelpers";
import { emptyCell } from "src/components/Table/utils/utils";
import { Css, Palette } from "src/Css";
import { AiTableIllustration } from "src/illustrations/AiTableIllustration";
import { DocumentUploadIllustration } from "src/illustrations/DocumentUploadIllustration";
import { TextField } from "src/inputs/TextField";
import { noop } from "src/utils/helpers";
import { LabeledExamples, viewportModes, withBeamDecorator, withRouter, zeroTo } from "src/utils/sb";
import { TestProjectLayout } from "src/utils/sbComponents";
import { action } from "storybook/actions";
import { GridTableLayout as GridTableLayoutComponent, useGridTableLayoutState } from "./GridTableLayout";

export default {
  title: "Components/Layout/GridTableLayout/GridTableLayout",
  component: GridTableLayoutComponent,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

type Data = { name: string | undefined; value: number | undefined; status: string; priority: number };
type HeaderRow = { kind: "header"; id: string; data: undefined };
type ParentRow = { kind: "parent"; id: string; data: Data; children: GridDataRow<Row>[] };
type DataRow = { kind: "data"; id: string; data: Data };
type Row = HeaderRow | ParentRow | DataRow;

export function GridTableLayout() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const { openModal, closeModal } = useModal();
  const columns = useMemo(
    () =>
      getColumns(false).map((c) => {
        if (c.id === "status-col") return { ...c, tooltip: "Whether this row is active." };
        if (c.id === "priority-col") {
          return { ...c, tooltip: () => openModal({ content: <PriorityModal onDone={closeModal} /> }) };
        }
        return c;
      }),
    [openModal, closeModal],
  );

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey: "grid-table-layout",
    },
    search: "client",
  });

  return (
    <TestProjectLayout>
      <PageHeader
        title="Grid Table Layout Example"
        breadcrumbs={{
          breadcrumbs: [
            { href: "/", label: "Home" },
            { href: "/", label: "Sub Page" },
          ],
        }}
        rightSlot={
          <div css={Css.df.fwr.jcfe.gap1.aic.$}>
            <Button label="Tertiary Action" variant="tertiary" tooltip="I am tertiary" onClick={noop} />
            <Button label="Secondary Action" variant="secondary" onClick={noop} />
            <Button label="Primary Action" onClick={noop} />
          </div>
        }
      />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          rows: [simpleHeader, ...makeNestedRows(3)],
          sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
        }}
        actions={[
          { label: "Add", onClick: noop },
          {
            kind: "menu",
            tooltip: "I am the action menu",
            trigger: { icon: "verticalDots", variant: "outline" },
            items: [
              { label: "First Action", onClick: noop },
              { label: "Second Action", onClick: noop },
              { label: "Third Action", onClick: noop },
            ],
          },
        ]}
      />
    </TestProjectLayout>
  );
}

/** Right pane starts open. `AiBanner` sits above the table, in the page column. */
export function WithOpenRightPane() {
  const columns = useMemo(() => getColumns(false), []);
  const { openRightPane, closeRightPane } = useRightPaneActions();
  const openPane = useCallback(() => openRightPane({ content: <OpenRightPaneDetail /> }), [openRightPane]);
  const rows = useMemo(() => [simpleHeader, ...withOnClick(makeNestedRows(3), openPane)], [openPane]);

  useEffect(() => {
    openPane();
    return closeRightPane;
  }, [openPane, closeRightPane]);

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout with an open right pane" />
      <AiBanner
        title="Review changes to your plan found in your latest document capture."
        message="Review the changes highlighted below including 4 warnings."
        secondaryAction={{ label: "Ignore All", onClick: noop }}
        primaryAction={{ label: "Accept All", onClick: noop }}
      />
      <GridTableLayoutComponent
        withRightPane
        tableProps={{
          columns,
          rows,
          sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
        }}
      />
    </TestProjectLayout>
  );
}

/** The `loading` spinner floats over the table's content area, clear of the side nav and sticky chrome. */
export function Loading() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(false), []);

  const layoutState = useGridTableLayoutState({
    filter: { filterDefs, storageKey: "grid-table-layout-loading" },
    search: "client",
  });

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout while loading" />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{ columns, rows: [simpleHeader, ...makeNestedRows(3)], loading: true }}
      />
    </TestProjectLayout>
  );
}

/** Pinned rows (and a pinned parent's children) with client-side search and row actions, to see how pins react to filtered rows. */
export function WithRowPinning() {
  const columns = useMemo(() => {
    const config = {
      actions: [
        { icon: "pencil" as const, label: "Edit", onClick: noop },
        { icon: "trash" as const, label: "Delete", onClick: noop, destructive: true },
      ],
    };
    return [...getColumns(false), rowActionsColumn<Row>({ pinnable: true, parent: config, data: config })];
  }, []);
  // Pre-pin one parent so the pinned section shows in the snapshot
  const rows = useMemo(
    () => [simpleHeader, ...makeNestedRows(3).map((row) => (row.id === "p1" ? { ...row, initPinned: true } : row))],
    [],
  );
  const layoutState = useGridTableLayoutState({ search: "client" });

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout with row pinning" />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          rows,
        }}
      />
    </TestProjectLayout>
  );
}

export function WithSelectionSummary() {
  const columns = useMemo(() => getColumns(false), []);
  const rows = useMemo(() => [simpleHeader, ...makeSelectedRows()], []);

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout with selection summary" />
      <GridTableLayoutComponent
        selectionSummary
        tableProps={{ columns, rows }}
        actions={[
          {
            kind: "menu",
            trigger: { icon: "verticalDots", variant: "outline" },
            items: [{ label: "Bulk Edit", onClick: noop }],
          },
        ]}
      />
    </TestProjectLayout>
  );
}

WithSelectionSummary.parameters = { chromatic: { modes: viewportModes("desktop", "mobile1") } };

/** Assign opens a right pane; type in it, then Clear asks before discarding the edit. */
export function WithBulkCta() {
  const columns = useMemo(() => getColumns(false), []);
  const rows = useMemo(() => [simpleHeader, ...makeSelectedRows()], []);
  const { openRightPane, closeRightPane } = useRightPaneActions();
  // Closes the pane when leaving the story
  useEffect(() => closeRightPane, [closeRightPane]);

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout with bulk action" />
      <GridTableLayoutComponent
        withRightPane
        bulkCta={{
          label: "Assign",
          onClick: (selected) => {
            action("onClick")(selected);
            // `selected` includes the checked parent, so count the leaf rows to match the button
            const count = selected.filter((row) => !row.children?.length).length;
            openRightPane({ content: <AssignRowsPanel count={count} /> });
          },
          // The pane edits the selection, so close it along with the selection
          onClear: () => {
            action("onClear")();
            closeRightPane();
          },
        }}
        tableProps={{ columns, rows }}
      />
    </TestProjectLayout>
  );
}

WithBulkCta.parameters = { chromatic: { modes: viewportModes("desktop", "mobile1") } };

export function ManyFilters() {
  const filterDefs = useMemo(() => getManyFilterDefs(), []);
  const columns = useMemo(() => getColumns(), []);

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey: "grid-table-layout-many-filters",
    },
    search: "client",
  });

  return (
    <TestProjectLayout>
      <PageHeader
        title="Grid Table Layout with Many Filters"
        breadcrumbs={{
          breadcrumbs: [
            { href: "/", label: "Home" },
            { href: "/", label: "Sub Page" },
          ],
        }}
        rightSlot={<Button label="Primary Action" onClick={noop} />}
      />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          rows: [simpleHeader, ...makeNestedRows(3)],
          sorting: { on: "client", initial: [columns[3].id!, "ASC"] },
        }}
      />
    </TestProjectLayout>
  );
}

export function WithCheckboxFilter() {
  const filterDefs = useMemo(() => getCheckboxFilterDefs(), []);
  const columns = useMemo(() => getColumns(), []);

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey: "grid-table-layout-checkbox",
    },
    search: "client",
  });

  return (
    <TestProjectLayout>
      <PageHeader
        title="Grid Table Layout with Checkbox Filter"
        breadcrumbs={{
          breadcrumbs: [
            { href: "/", label: "Home" },
            { href: "/", label: "Sub Page" },
          ],
        }}
        rightSlot={<Button label="Primary Action" onClick={noop} />}
      />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          rows: [simpleHeader, ...makeNestedRows(3)],
          sorting: { on: "client", initial: [columns[3].id!, "ASC"] },
        }}
      />
    </TestProjectLayout>
  );
}

export function QueryTableLayout() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(false), []);

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey: "grid-table-layout",
    },
    search: "server",
  });

  const query = useExampleQuery({
    filter: { ...layoutState.filter, search: layoutState.searchString },
  });

  return (
    <TestProjectLayout>
      <PageHeader
        title="Query Table Layout Example"
        breadcrumbs={{
          breadcrumbs: [
            { href: "/", label: "Home" },
            { href: "/", label: "Sub Page A" },
            { href: "/", label: "Sub Page B" },
          ],
        }}
        rightSlot={<Button label="Primary Action" onClick={noop} />}
      />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          query,
          createRows: (data) => [
            simpleHeader,
            ...(data?.map((row) => ({ kind: "data" as const, id: row.id, data: row })) ?? []),
          ],
          sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
        }}
      />
    </TestProjectLayout>
  );
}

/** All-white table with no page shell, so the default is not coming from document scroll. */
export function OutsidePageLayout() {
  const columns = useMemo(() => getColumns(false), []);

  return (
    <div css={Css.bgGray100.p3.h("100vh").$}>
      <GridTableLayoutComponent
        tableProps={{
          columns,
          rows: [simpleHeader, ...makeNestedRows(1)],
        }}
      />
    </div>
  );
}

/** Empty states: no rows at all, no search matches, and with illustrations. */
export function EmptyStateVariants() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default empty state", children: <DefaultEmptyStateExample /> },
        { label: "No matches", children: <NoMatchesEmptyStateExample /> },
        { label: "With illustration", children: <IllustratedEmptyStateExample /> },
        { label: "With AI illustration", children: <AiIllustratedEmptyStateExample /> },
      ]}
    />
  );
}

export function GridTableLayoutWithColor() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(true), []);
  const storageKey = "with-session-storage-test";

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey,
    },
    search: "client",
  });

  useEffect(() => {
    // This table has select and collapse, so its widths are stored under the v2 key.
    const columnWidthsKey = `columnWidths_${storageKey}__v${columnWidthKeyVersion}`;
    if (!sessionStorage.getItem(columnWidthsKey)) {
      sessionStorage.setItem(
        columnWidthsKey,
        JSON.stringify({
          "name-col": 300,
          "value-col": 150,
          "status-col": 120,
          "priority-col": 120,
          "action-col": 100,
        }),
      );
    }
  }, [storageKey]);

  return (
    <TestProjectLayout>
      <PageHeader
        title="Grid Table Layout with Color for clearer column manipulation"
        breadcrumbs={{
          breadcrumbs: [
            { href: "/", label: "Home" },
            { href: "/", label: "Sub Page" },
          ],
        }}
        rightSlot={
          <div css={Css.df.fwr.jcfe.gap1.aic.$}>
            <Button label="Tertiary Action" variant="tertiary" onClick={noop} />
            <Button label="Secondary Action" variant="secondary" onClick={noop} />
            <Button label="Primary Action" onClick={noop} />
          </div>
        }
      />
      <GridTableLayoutComponent
        layoutState={layoutState}
        tableProps={{
          columns,
          rows: [simpleHeader, ...makeNestedRows(3)],
          sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
          visibleColumnsStorageKey: storageKey,
        }}
      />
    </TestProjectLayout>
  );
}

/** Group header spans, with Edit Columns. Shared leaf names use one visibility switch; hiding a group reflows the stripe. */
export function GroupedColumns() {
  const columns = useMemo(() => getGroupedColumns(), []);
  const rows = useMemo(() => [simpleGroupHeader, simpleHeader, ...getGroupedRows()], []);

  const layoutState = useGridTableLayoutState({
    persistedColumns: { storageKey: "grid-table-layout-grouped-columns-2" },
  });

  return (
    <TestProjectLayout pageTitle="Grouped columns">
      <GridTableLayoutComponent
        shareColumnVisibility
        layoutState={layoutState}
        tableProps={{
          columns,
          rows,
          style: { columnStriping: Palette.Gray100 },
        }}
      />
    </TestProjectLayout>
  );
}

/** An expandable header row over the columns. Expanding a header reveals its `expandColumns` beside it. */
export function ExpandableColumns() {
  const columns = useMemo(() => getExpandableColumns(), []);
  const rows = useMemo(() => [simpleExpandableHeader, simpleHeader, ...getExpandableRows()], []);

  return (
    <TestProjectLayout pageTitle="Expandable columns">
      <GridTableLayoutComponent tableProps={{ columns, rows }} />
    </TestProjectLayout>
  );
}

export function WithViewToggle() {
  type PlanData = {
    offeringName: string;
    planCode: string;
    version: string;
    sqft: string;
    beds: string;
    baths: string;
    elevations: string;
    width: string;
    depth: string;
    bidOut: number;
    status: string;
  };
  type PlanRow = SimpleHeaderAndData<PlanData>;

  return (
    <TestProjectLayout pageTitle="With View Toggle">
      <GridTableLayoutComponent
        tableProps={{
          as: "virtual",
          columns: [
            column<PlanRow>({
              id: "offering-name",
              name: "Offering Name",
              header: "Offering Name",
              data: ({ offeringName }) => ({
                content: offeringName,
                value: offeringName,
                cardSlot: cardTitleSlot(offeringName),
              }),
            }),
            column<PlanRow>({
              id: "plan-code",
              name: "Plan Code",
              header: "Plan Code",
              data: ({ planCode }) => ({ content: planCode, value: planCode, cardSlot: cardEyebrowSlot(planCode) }),
            }),
            column<PlanRow>({
              id: "version",
              name: "Version",
              header: "Version",
              data: ({ version }) => ({ content: version, value: version, cardSlot: cardBadgeSlot(version) }),
            }),
            column<PlanRow>({
              id: "sqft",
              name: "Sqft",
              header: "Sqft",
              data: ({ sqft }) => ({
                content: sqft,
                value: sqft,
                cardSlot: cardDataBlockSlot({ label: "Sqft", value: sqft }),
              }),
            }),
            column<PlanRow>({
              id: "beds",
              name: "Beds",
              header: "Beds",
              data: ({ beds }) => ({
                content: beds,
                value: beds,
                cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }),
              }),
            }),
            column<PlanRow>({
              id: "baths",
              name: "Baths",
              header: "Baths",
              data: ({ baths }) => ({
                content: baths,
                value: baths,
                cardSlot: cardDataBlockSlot({ label: "Baths", value: baths }),
              }),
            }),
            column<PlanRow>({
              id: "elevations",
              name: "Elevations",
              header: "Elevations",
              data: ({ elevations }) => ({
                content: elevations,
                value: elevations,
                cardSlot: cardDataBlockSlot({ label: "Elevations", value: elevations }),
              }),
            }),
            column<PlanRow>({
              id: "width",
              name: "Width",
              header: "Width",
              data: ({ width }) => ({
                content: width,
                value: width,
                cardSlot: cardDataBlockSlot({ label: "Width", value: width }),
              }),
            }),
            column<PlanRow>({
              id: "depth",
              name: "Depth",
              header: "Depth",
              data: ({ depth }) => ({
                content: depth,
                value: depth,
                cardSlot: cardDataBlockSlot({ label: "Depth", value: depth }),
              }),
            }),
            column<PlanRow>({
              id: "bid-out",
              name: "Bid out",
              header: "Bid out",
              data: ({ bidOut }) => ({
                content: bidOut,
                value: bidOut,
                cardSlot: cardProgressSlot(bidOut),
              }),
            }),
            column<PlanRow>({
              id: "status",
              name: "Status",
              header: "Status",
              data: ({ status }) => ({
                content: status,
                value: status,
                cardSlot: cardStatusSlot({
                  text: status,
                  type: status === "Active" ? "success" : status === "Archived" ? "warning" : "neutral",
                }),
              }),
            }),
          ],
          rows: [
            simpleHeader,
            {
              kind: "data",
              id: "emerson-houston",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Emerson Houston",
                planCode: "226",
                version: "v23",
                sqft: "4,274 - 4,496",
                beds: "5",
                baths: "4",
                elevations: "3",
                width: "39 - 39.92",
                depth: "70.46 - 71",
                bidOut: 72,
                status: "Draft",
              },
            },
            {
              kind: "data",
              id: "carriage-house-eaton-adu",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "Carriage House - Eaton ADU",
                planCode: "526",
                version: "v16",
                sqft: "526",
                beds: "1",
                baths: "1",
                elevations: "3",
                width: "30",
                depth: "26.25",
                bidOut: 69,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "the-conroy",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Conroy",
                planCode: "001",
                version: "v2",
                sqft: "4,435 - 5,091",
                beds: "5 - 6",
                baths: "5.5",
                elevations: "2",
                width: "49 - 69",
                depth: "76 - 79",
                bidOut: 24,
                status: "Archived",
              },
            },
            {
              kind: "data",
              id: "plan-5-the-echo",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "Plan 5 - The Echo",
                planCode: "2733",
                version: "v180",
                sqft: "2,845 - 2,877",
                beds: "3 - 5",
                baths: "3 - 3.5",
                elevations: "3",
                width: "40",
                depth: "55 - 60.5",
                bidOut: 74,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "the-ryan-houston-pof2",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Ryan - Houston (POF2)",
                planCode: "418",
                version: "v4",
                sqft: "4,189 - 4,214",
                beds: "4 - 5",
                baths: "5",
                elevations: "4",
                width: "39.9 - 79.8",
                depth: "74.46 - 161.65",
                bidOut: 54,
                status: "Archived",
              },
            },
            {
              kind: "data",
              id: "1",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Conroy",
                planCode: "SFH-001",
                version: "v2.1",
                sqft: "2,400",
                beds: "4",
                baths: "3",
                elevations: "3",
                width: "52",
                depth: "68",
                bidOut: 75,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "2",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Aldridge",
                planCode: "SFH-002",
                version: "v1.4",
                sqft: "3,100",
                beds: "5",
                baths: "4",
                elevations: "2",
                width: "58",
                depth: "72",
                bidOut: 30,
                status: "Draft",
              },
            },
            {
              kind: "data",
              id: "3",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Waverly",
                planCode: "TH-003",
                version: "v3.0",
                sqft: "1,850",
                beds: "3",
                baths: "2",
                elevations: "4",
                width: "44",
                depth: "60",
                bidOut: 90,
                status: "Archived",
              },
            },
            {
              kind: "data",
              id: "4",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Pemberton",
                planCode: "SFH-004",
                version: "v1.0",
                sqft: "2,750",
                beds: "4",
                baths: "3.5",
                elevations: "2",
                width: "54",
                depth: "70",
                bidOut: 55,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "5",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Harlow",
                planCode: "TH-005",
                version: "v2.3",
                sqft: "1,620",
                beds: "2",
                baths: "2",
                elevations: "3",
                width: "38",
                depth: "56",
                bidOut: 10,
                status: "Draft",
              },
            },
            {
              kind: "data",
              id: "6",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Stanton",
                planCode: "SFH-006",
                version: "v4.1",
                sqft: "3,400",
                beds: "5",
                baths: "4",
                elevations: "2",
                width: "62",
                depth: "76",
                bidOut: 80,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "7",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Meridian",
                planCode: "TH-007",
                version: "v1.2",
                sqft: "2,100",
                beds: "3",
                baths: "2.5",
                elevations: "5",
                width: "46",
                depth: "64",
                bidOut: 45,
                status: "Archived",
              },
            },
            {
              kind: "data",
              id: "8",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Calloway With a way longer title",
                planCode: "SFH-008",
                version: "v2.0",
                sqft: "2,950",
                beds: "4",
                baths: "3",
                elevations: "3",
                width: "56",
                depth: "74",
                bidOut: 65,
                status: "Draft",
              },
            },
            {
              kind: "data",
              id: "9",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Ashford",
                planCode: "SFH-009",
                version: "v3.2",
                sqft: "3,250",
                beds: "5",
                baths: "4.5",
                elevations: "2",
                width: "60",
                depth: "80",
                bidOut: 95,
                status: "Active",
              },
            },
            {
              kind: "data",
              id: "10",
              imgSrc: "plan-exterior.png",
              onClick: "https://www.homebound.com",
              data: {
                offeringName: "The Ellison",
                planCode: "TH-010",
                version: "v1.8",
                sqft: "1,980",
                beds: "3",
                baths: "2",
                elevations: "4",
                width: "42",
                depth: "62",
                bidOut: 20,
                status: "Archived",
              },
            },
          ],
        }}
        withCardView
        defaultView="card"
      />
    </TestProjectLayout>
  );
}

type ExampleRow = { id: string; name: string; value: number; status: string; priority: number };

// Mimics Apollo: a new filter clears `data` while it loads, and the last result moves to `previousData`.
function useExampleQuery({ filter }: { filter: Record<string, unknown> }) {
  const filterString = JSON.stringify(filter);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ExampleRow[]>();
  const [previousData, setPreviousData] = useState<ExampleRow[]>();
  const latestData = useRef<ExampleRow[]>(undefined);

  useEffect(() => {
    setLoading(true);
    setPreviousData(latestData.current);
    setData(undefined);
    const timer = setTimeout(() => {
      latestData.current = [
        { id: "1", name: "a", value: 1, status: "active", priority: 1 },
        { id: "2", name: "b", value: 2, status: "inactive", priority: 2 },
        { id: "3", name: "c", value: 3, status: "active", priority: 3 },
      ];
      setData(latestData.current);
      setLoading(false);
    }, 1500);

    return () => clearTimeout(timer);
  }, [filterString]);

  return { data, previousData, loading };
}

function getFilterDefs() {
  return {
    primary: multiFilter({
      options: [
        { value: "primary", label: "Primary" },
        { value: "secondary", label: "Secondary" },
      ],
      getOptionLabel: (tp) => tp.label,
      getOptionValue: (tp) => tp.value,
      label: "Preference",
    }),
    status: multiFilter({
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getOptionLabel: (cs) => cs.label,
      getOptionValue: (cs) => cs.value,
      label: "Status",
    }),
    needsRevision: checkboxFilter({
      label: "Needs Revision",
    }),
  };
}

function getCheckboxFilterDefs() {
  return {
    primary: multiFilter({
      options: [
        { value: "primary", label: "Primary" },
        { value: "secondary", label: "Secondary" },
      ],
      getOptionLabel: (tp) => tp.label,
      getOptionValue: (tp) => tp.value,
      label: "Preference",
    }),
    status: multiFilter({
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getOptionLabel: (cs) => cs.label,
      getOptionValue: (cs) => cs.value,
      label: "Status",
    }),
    isUrgent: checkboxFilter({
      label: "Urgent",
    }),
    priority: multiFilter({
      options: [
        { label: "High", value: "high" },
        { label: "Medium", value: "medium" },
        { label: "Low", value: "low" },
      ],
      getOptionLabel: (p) => p.label,
      getOptionValue: (p) => p.value,
      label: "Priority",
    }),
    needsRevision: checkboxFilter({
      label: "Needs Revision",
    }),
  };
}

function getManyFilterDefs() {
  return {
    primary: multiFilter({
      options: [
        { value: "primary", label: "Primary" },
        { value: "secondary", label: "Secondary" },
      ],
      getOptionLabel: (tp) => tp.label,
      getOptionValue: (tp) => tp.value,
      label: "Preference",
    }),
    status: multiFilter({
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
        { label: "Pending", value: "pending" },
      ],
      getOptionLabel: (cs) => cs.label,
      getOptionValue: (cs) => cs.value,
      label: "Status",
    }),
    priority: multiFilter({
      options: [
        { label: "High", value: "high" },
        { label: "Medium", value: "medium" },
        { label: "Low", value: "low" },
      ],
      getOptionLabel: (p) => p.label,
      getOptionValue: (p) => p.value,
      label: "Priority",
    }),
    category: multiFilter({
      options: [
        { label: "TypeA", value: "type:1" },
        { label: "TypeB", value: "type:2" },
        { label: "TypeC", value: "type:3" },
      ],
      getOptionLabel: (c) => c.label,
      getOptionValue: (c) => c.value,
      label: "Category",
    }),
    region: multiFilter({
      options: [
        { label: "North", value: "region:north" },
        { label: "South", value: "region:south" },
        { label: "East", value: "region:east" },
        { label: "West", value: "region:west" },
      ],
      getOptionLabel: (r) => r.label,
      getOptionValue: (r) => r.value,
      label: "Region",
    }),
    department: multiFilter({
      options: [
        { label: "Engineering", value: "department:engineering" },
        { label: "Sales", value: "department:sales" },
        { label: "Marketing", value: "department:marketing" },
      ],
      getOptionLabel: (d) => d.label,
      getOptionValue: (d) => d.value,
      label: "Department",
    }),
    source: multiFilter({
      options: [
        { label: "Web", value: "source:web" },
        { label: "Mobile", value: "source:mobile" },
        { label: "API", value: "source:api" },
        { label: "Import", value: "source:import" },
      ],
      getOptionLabel: (s) => s.label,
      getOptionValue: (s) => s.value,
      label: "Source",
    }),
    assignee: multiFilter({
      options: [
        { label: "John Doe", value: "u:1" },
        { label: "Jane Smith", value: "u:2" },
        { label: "Bob Johnson", value: "u:3" },
      ],
      getOptionLabel: (a) => a.label,
      getOptionValue: (a) => a.value,
      label: "Assignee",
    }),
    projectType: multiFilter({
      options: [
        { label: "Internal", value: "pt:1" },
        { label: "External", value: "pt:2" },
        { label: "Partner", value: "pt:3" },
      ],
      getOptionLabel: (pt) => pt.label,
      getOptionValue: (pt) => pt.value,
      label: "Project Type",
    }),
    needsRevision: checkboxFilter({
      label: "Needs Revision",
    }),
  };
}

function getColumns(showColor: boolean = false) {
  const nameColumn = column<Row>({
    id: "name-col",
    name: "Name",
    header: () => ({ content: "Name", css: Css.if(showColor).bgRed500.$ }),
    parent: (row) => ({ content: row.name, value: row.name, css: Css.if(showColor).bgRed500.$ }),
    data: (row) => ({ content: row.name, css: Css.if(showColor).bgRed500.$ }),
    mw: "200px",
  });
  const valueColumn = numericColumn<Row>({
    id: "value-col",
    name: "Value",
    header: () => ({ content: "Value", css: Css.if(showColor).bgBlue500.$ }),
    parent: (row) => ({ content: row.value, value: row.value, css: Css.if(showColor).bgBlue500.$ }),
    data: (row) => ({ content: row.value, css: Css.if(showColor).bgBlue500.$ }),
    mw: "100px",
  });
  const statusColumn = column<Row>({
    id: "status-col",
    name: "Status",
    header: () => ({ content: "Status", css: Css.if(showColor).bgGreen500.$ }),
    parent: (row) => ({ content: row.status, value: row.status, css: Css.if(showColor).bgGreen500.$ }),
    data: (row) => ({ content: row.status, css: Css.if(showColor).bgGreen500.$ }),
    w: "20%",
    mw: "100px",
  });
  const priorityColumn = numericColumn<Row>({
    id: "priority-col",
    name: "Priority",
    header: () => ({ content: "Priority", css: Css.if(showColor).bgYellow500.$ }),
    parent: (row) => ({ content: row.priority, value: row.priority, css: Css.if(showColor).bgYellow500.$ }),
    data: (row) => ({ content: row.priority, css: Css.if(showColor).bgYellow500.$ }),
    // Room for the label, the reserved sort icon, and the column info icon.
    mw: "120px",
  });
  const actionColumn = column<Row>({
    id: "action-col",
    name: "Action",
    header: () => ({ content: "Action", css: Css.if(showColor).bgPurple500.$ }),
    parent: () => ({ content: <div>Actions</div>, value: "", css: Css.if(showColor).bgPurple500.$ }),
    data: () => ({ content: <div>Actions</div>, css: Css.if(showColor).bgPurple500.$ }),
    clientSideSort: false,
    w: "100px",
    mw: "80px",
  });

  return [
    collapseColumn<Row>(),
    selectColumn<Row>(),
    nameColumn,
    valueColumn,
    statusColumn,
    priorityColumn,
    actionColumn,
  ];
}

function PriorityModal(props: { onDone: VoidFunction }) {
  return (
    <>
      <ModalHeader>Priority</ModalHeader>
      <ModalBody>How urgently this row should be worked.</ModalBody>
      <ModalFooter>
        <Button label="Done" onClick={props.onDone} />
      </ModalFooter>
    </>
  );
}

/** Copies `rows`, and their children, with `onClick` on each one. */
function withOnClick(rows: GridDataRow<Row>[], onClick: VoidFunction): GridDataRow<Row>[] {
  return rows.map((row) => ({
    ...row,
    onClick,
    ...(row.children ? { children: withOnClick(row.children, onClick) } : {}),
  }));
}

function makeNestedRows(repeat: number = 1): GridDataRow<Row>[] {
  let parentId = 0;
  return zeroTo(repeat).flatMap((i) => {
    const p1 = `p${parentId++}`;
    const p2 = `p${parentId++}`;
    const p3 = `p${parentId++}`;
    const prefix = i === 0 ? "" : `${i}.`;
    return [
      {
        kind: "parent",
        id: p1,
        data: { name: `parent ${prefix}1`, value: 100, status: "active", priority: 1 },
        children: [
          {
            kind: "data",
            id: `${p1}c1`,
            data: { name: `child ${prefix}p1c1`, value: 50, status: "active", priority: 2 },
          },
          {
            kind: "data",
            id: `${p1}c2`,
            data: { name: `child ${prefix}p1c2`, value: 30, status: "inactive", priority: 1 },
          },
        ],
      },
      {
        kind: "parent",
        id: p2,
        data: { name: `parent ${prefix}2`, value: 200, status: "inactive", priority: 2 },
        children: [
          {
            kind: "data",
            id: `${p2}c1`,
            data: { name: `child ${prefix}p2c1`, value: 100, status: "active", priority: 3 },
          },
        ],
      },
      {
        kind: "parent",
        id: p3,
        data: { name: `parent ${prefix}3`, value: 150, status: "active", priority: 3 },
        children: [],
      },
    ];
  });
}

/** p1's children start selected, so the pill shows without interaction. */
function makeSelectedRows(): GridDataRow<Row>[] {
  return [
    {
      kind: "parent",
      id: "p1",
      data: { name: "parent 1", value: 100, status: "active", priority: 1 },
      children: [
        {
          kind: "data",
          id: "p1c1",
          data: { name: "child p1c1", value: 50, status: "active", priority: 2 },
          initSelected: true,
        },
        {
          kind: "data",
          id: "p1c2",
          data: { name: "child p1c2", value: 30, status: "inactive", priority: 1 },
          initSelected: true,
        },
      ],
    },
    {
      kind: "parent",
      id: "p2",
      data: { name: "parent 2", value: 200, status: "inactive", priority: 2 },
      children: [{ kind: "data", id: "p2c1", data: { name: "child p2c1", value: 100, status: "active", priority: 3 } }],
    },
  ];
}

type GroupedPlan = {
  name: string;
  offeringsRange: string;
  offeringsAverage: string;
  sycamoreRange: string;
  sycamoreAverage: string;
  sycamoreCost: string;
  magnoliaRange: string;
  magnoliaAverage: string;
  magnoliaCost: string;
};
type GroupedPlanRow =
  | { kind: "groupHeader"; id: string; data: undefined }
  | { kind: "header"; id: string; data: undefined }
  | { kind: "data"; id: string; data: GroupedPlan };

function getGroupedColumns() {
  return [
    selectColumn<GroupedPlanRow>({ name: "Select", canHide: false, sticky: "left" }),
    column<GroupedPlanRow>({
      id: "name",
      name: "Name",
      groupHeader: emptyCell,
      header: "Name",
      data: ({ name }) => name,
      mw: "220px",
      sticky: "left",
    }),
    ...groupColumns<GroupedPlanRow>({
      id: "offerings",
      header: "All Product Offerings",
      columns: [
        numericColumn<GroupedPlanRow>({
          id: "offerings-range",
          name: "Range",
          groupHeader: emptyCell,
          header: "Range",
          data: ({ offeringsRange }) => offeringsRange,
          mw: "160px",
        }),
        numericColumn<GroupedPlanRow>({
          id: "offerings-average",
          name: "Average",
          groupHeader: emptyCell,
          header: "Average",
          data: ({ offeringsAverage }) => offeringsAverage,
          mw: "120px",
        }),
      ],
    }),
    ...groupColumns<GroupedPlanRow>({
      id: "sycamore",
      header: "The Sycamore",
      columns: [
        numericColumn<GroupedPlanRow>({
          id: "sycamore-range",
          name: "Range",
          groupHeader: emptyCell,
          header: "Range",
          data: ({ sycamoreRange }) => sycamoreRange,
          mw: "160px",
        }),
        numericColumn<GroupedPlanRow>({
          id: "sycamore-average",
          name: "Average",
          groupHeader: emptyCell,
          header: "Average",
          data: ({ sycamoreAverage }) => sycamoreAverage,
          mw: "120px",
        }),
        numericColumn<GroupedPlanRow>({
          id: "sycamore-cost",
          name: "Cost",
          groupHeader: emptyCell,
          header: "Cost",
          data: ({ sycamoreCost }) => sycamoreCost,
          mw: "120px",
        }),
      ],
    }),
    ...groupColumns<GroupedPlanRow>({
      id: "magnolia",
      header: "The Magnolia",
      columns: [
        numericColumn<GroupedPlanRow>({
          id: "magnolia-range",
          name: "Range",
          groupHeader: emptyCell,
          header: "Range",
          data: ({ magnoliaRange }) => magnoliaRange,
          mw: "160px",
        }),
        numericColumn<GroupedPlanRow>({
          id: "magnolia-average",
          name: "Average",
          groupHeader: emptyCell,
          header: "Average",
          data: ({ magnoliaAverage }) => magnoliaAverage,
          mw: "120px",
        }),
        numericColumn<GroupedPlanRow>({
          id: "magnolia-cost",
          name: "Cost",
          groupHeader: emptyCell,
          header: "Cost",
          data: ({ magnoliaCost }) => magnoliaCost,
          mw: "120px",
        }),
      ],
    }),
  ];
}

function getGroupedRows(): GridDataRow<GroupedPlanRow>[] {
  return [
    {
      kind: "data",
      id: "plan-1",
      data: {
        name: "Add Bedroom",
        offeringsRange: "$24,203–$37,745",
        offeringsAverage: "$30,753",
        sycamoreRange: "$22,100–$31,400",
        sycamoreAverage: "$26,500",
        sycamoreCost: "$23,846",
        magnoliaRange: "$25,400–$36,200",
        magnoliaAverage: "$31,100",
        magnoliaCost: "$27,400",
      },
    },
    {
      kind: "data",
      id: "plan-2",
      data: {
        name: "Add Bath",
        offeringsRange: "$8,120–$14,400",
        offeringsAverage: "$11,260",
        sycamoreRange: "$7,800–$12,600",
        sycamoreAverage: "$10,140",
        sycamoreCost: "$9,480",
        magnoliaRange: "$8,900–$15,200",
        magnoliaAverage: "$12,050",
        magnoliaCost: "$10,880",
      },
    },
    {
      kind: "data",
      id: "plan-3",
      data: {
        name: "Finish Basement",
        offeringsRange: "$18,500–$29,100",
        offeringsAverage: "$23,800",
        sycamoreRange: "$17,200–$26,400",
        sycamoreAverage: "$21,900",
        sycamoreCost: "$21,150",
        magnoliaRange: "$19,600–$30,800",
        magnoliaAverage: "$25,200",
        magnoliaCost: "$22,640",
      },
    },
  ];
}

type BudgetData = { name: string; original: string; revised: string; committed: string; actuals: string };
type BudgetRow =
  | { kind: "expandableHeader"; id: string; data: undefined }
  | { kind: "header"; id: string; data: undefined }
  | { kind: "data"; id: string; data: BudgetData };

function getExpandableColumns(): GridColumn<BudgetRow>[] {
  return [
    collapseColumn<BudgetRow>({ expandableHeader: emptyCell }),
    selectColumn<BudgetRow>({ expandableHeader: emptyCell }),
    column<BudgetRow>({
      id: "name",
      name: "Cost Code",
      expandableHeader: emptyCell,
      header: "Cost Code",
      data: ({ name }) => name,
      w: "220px",
    }),
    numericColumn<BudgetRow>({
      id: "original",
      name: "Original Budget",
      expandableHeader: () => "Original Budget",
      header: (_, { expanded }) => (expanded ? "Baseline" : emptyCell),
      data: ({ original }) => original,
      w: "150px",
      expandColumns: [
        numericColumn<BudgetRow>({
          id: "original-v2",
          name: "Original Budget Version 2",
          expandableHeader: emptyCell,
          header: "Version 2",
          data: ({ original }) => original,
          w: "150px",
        }),
        numericColumn<BudgetRow>({
          id: "original-v3",
          name: "Original Budget Version 3",
          expandableHeader: emptyCell,
          header: "Version 3",
          data: ({ original }) => original,
          w: "150px",
        }),
      ],
    }),
    numericColumn<BudgetRow>({
      id: "revised",
      name: "Revised",
      expandableHeader: () => "Revised",
      header: (_, { expanded }) => (expanded ? "Current" : emptyCell),
      data: ({ revised }) => revised,
      w: "150px",
      expandColumns: [
        numericColumn<BudgetRow>({
          id: "revised-change-orders",
          name: "Revised Change Orders",
          expandableHeader: emptyCell,
          header: "Change Orders",
          data: ({ revised }) => revised,
          w: "150px",
        }),
      ],
    }),
    numericColumn<BudgetRow>({
      id: "committed",
      name: "Committed",
      expandableHeader: () => "Committed",
      header: "Committed",
      data: ({ committed }) => committed,
      w: "150px",
    }),
    numericColumn<BudgetRow>({
      id: "actuals",
      name: "Actuals",
      expandableHeader: () => "Actuals",
      header: "Actuals",
      data: ({ actuals }) => actuals,
      mw: "150px",
    }),
  ];
}

function getExpandableRows(): GridDataRow<BudgetRow>[] {
  return [
    {
      kind: "data",
      id: "framing",
      data: { name: "Framing", original: "$24,203", revised: "$26,100", committed: "$25,400", actuals: "$18,950" },
    },
    {
      kind: "data",
      id: "roofing",
      data: { name: "Roofing", original: "$18,500", revised: "$18,500", committed: "$17,900", actuals: "$17,900" },
    },
    {
      kind: "data",
      id: "plumbing",
      data: { name: "Plumbing", original: "$11,260", revised: "$12,050", committed: "$11,800", actuals: "$6,400" },
    },
    {
      kind: "data",
      id: "electrical",
      data: { name: "Electrical", original: "$9,480", revised: "$9,480", committed: "$9,480", actuals: "$2,100" },
    },
  ];
}

function AssignRowsPanel(props: { count: number }) {
  const { count } = props;
  const { closeRightPane } = useRightPaneActions();
  const [assignee, setAssignee] = useState<string | undefined>();
  return (
    <RightPanePanel
      title="Assign Rows"
      isDirty={() => !!assignee}
      secondaryAction={{ label: "Cancel", onClick: closeRightPane }}
      primaryAction={{ label: `Assign ${count} Rows`, onClick: noop }}
    >
      <TextField label="Assigned To" value={assignee} onChange={setAssignee} />
    </RightPanePanel>
  );
}

function OpenRightPaneDetail() {
  const { closeRightPane } = useRightPaneActions();
  return (
    <RightPanePanel
      title="parent 1"
      secondaryAction={{ label: "Cancel", onClick: closeRightPane }}
      primaryAction={{ label: "Save", onClick: noop }}
    >
      <p css={Css.sm.$}>Row detail.</p>
    </RightPanePanel>
  );
}

function DefaultEmptyStateExample() {
  const columns = useMemo(() => getColumns(false), []);
  return (
    <GridTableLayoutComponent
      tableProps={{
        columns,
        rows: [simpleHeader],
        sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
      }}
    />
  );
}

function NoMatchesEmptyStateExample() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(false), []);
  const layoutState = useGridTableLayoutState({
    filter: { filterDefs, storageKey: "grid-table-layout-empty-state" },
    search: "client",
  });

  useEffect(() => {
    // Start with a search that matches nothing so the empty state shows initially
    layoutState.setSearchString("no-match");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GridTableLayoutComponent
      layoutState={layoutState}
      emptyFallback="No product offerings found"
      tableProps={{
        columns,
        rows: [simpleHeader, ...makeNestedRows(3)],
        sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
      }}
    />
  );
}

function IllustratedEmptyStateExample() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(false), []);
  const layoutState = useGridTableLayoutState({
    filter: { filterDefs, storageKey: "grid-table-layout-empty-state-illustration" },
    search: "client",
  });

  useEffect(() => {
    // Start filtered so the illustration shows with the filter description and Clear Filters action
    layoutState.setSearchString("no-match");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GridTableLayoutComponent
      layoutState={layoutState}
      tableProps={{
        columns,
        rows: [simpleHeader, ...makeNestedRows(3)],
        sorting: { on: "client", initial: [columns[1].id!, "ASC"] },
        emptyState: { title: "No documents found", illustration: <DocumentUploadIllustration /> },
      }}
    />
  );
}

function AiIllustratedEmptyStateExample() {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(false), []);
  const layoutState = useGridTableLayoutState({
    filter: { filterDefs, storageKey: "grid-table-layout-empty-state-ai-illustration" },
    search: "client",
  });

  return (
    <GridTableLayoutComponent
      layoutState={layoutState}
      tableProps={{
        columns,
        rows: [simpleHeader],
        emptyState: {
          title: "No takeoff lines yet",
          illustration: <AiTableIllustration />,
          description:
            "Takeoff lines will appear here after you upload construction documents and Blueprint AI generates the results.",
          actions: <Button label="Go to Overview" variant="secondary" onClick={noop} />,
        },
      }}
    />
  );
}
