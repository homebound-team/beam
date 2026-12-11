import { type ReactNode, useMemo } from "react";
import { Link } from "react-router-dom";
import { AiSlimBanner } from "src/components/AiSlimBanner";
import { AppNavItems } from "src/components/AppNav/AppNavItems";
import { ContextTag } from "src/components/ContextTag";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import { Icon } from "src/components/Icon";
import { GridTableLayout, useGridTableLayoutState } from "src/components/Layout/GridTableLayout/GridTableLayout";
import { RightPaneBanner, RightPanePanel } from "src/components/Layout/RightPaneLayout/RightPanePanel";
import { useRightPaneActions } from "src/components/Layout/RightPaneLayout/useRightPane";
import { cardStatusSlot } from "src/components/Table/cardSlots";
import type { GridStyleDef } from "src/components/Table/TableStyles";
import { collapseColumn, column, numericColumn, selectColumn } from "src/components/Table/utils/columns";
import { Css, Palette } from "src/Css";
import {
  type AppNavItem,
  type GridColumn,
  type GridDataRow,
  GridTable,
  HomeboundLogo,
  type NavbarProps,
  type NavbarUser,
  simpleHeader,
  type SimpleHeaderAndData,
  Tokens,
} from "src/index";
import { NavbarLayout } from "src/layouts/NavbarLayout/NavbarLayout";
import { PageHeaderLayout } from "src/layouts/PageHeaderLayout/PageHeaderLayout";
import { SideNavLayout } from "src/layouts/SideNavLayout/SideNavLayout";
import { zeroTo } from "src/utils/sb";
import { action } from "storybook/actions";

type Row = SimpleHeaderAndData<{ name: string; value: number }>;

/** Wide sticky-header `GridTable` fixture for layout and scroll stories. */
export function TableExample({
  numCols = 10,
  numRows = 100,
  virtualized = false,
}: {
  numCols?: number;
  numRows?: number;
  virtualized?: boolean;
}) {
  const rows: GridDataRow<Row>[] = useMemo(
    () => [
      simpleHeader,
      ...zeroTo(numRows).map((i) => ({
        kind: "data" as const,
        id: String(i),
        data: { name: `ccc ${i}`, value: i + 1 },
      })),
    ],
    [numRows],
  );
  const columns: GridColumn<Row>[] = useMemo(
    () =>
      zeroTo(numCols).map((i) => ({
        header: `Header ${i + 1}`,
        data: ({ value }) => `Cell ${i + 1}x${value}`,
        w: "100px",
        sticky: i === 0 ? "left" : undefined,
      })),
    [numCols],
  );

  return (
    <GridTable
      as={virtualized ? "virtual" : "div"}
      stickyHeader
      columns={columns}
      rows={rows}
      style={{ rowHeight: "fixed" }}
    />
  );
}

export function TestProjectLayout({ pageTitle, children }: { pageTitle?: string; children: ReactNode }) {
  const content = pageTitle ? (
    <PageHeaderLayout pageHeader={{ title: pageTitle }}>{children}</PageHeaderLayout>
  ) : (
    children
  );

  return (
    <NavbarLayout navbar={createNavbar()}>
      <SideNavLayout sideNav={{ items: sideNavItems() }}>{content}</SideNavLayout>
    </NavbarLayout>
  );
}

export function createNavbar(): NavbarProps {
  return {
    brand: (
      <Link to="/">
        <HomeboundLogo fill={Tokens.OnSurface} width={5} />
      </Link>
    ),
    items: [
      { label: "Dashboard", onClick: "/", active: true },
      { label: "Projects", onClick: "/projects" },
      { label: "Finances", onClick: "/finances" },
      { label: "Warranty", onClick: "/warranty" },
    ],
    rightSlot: (
      <AppNavItems
        variant="global"
        items={[
          { label: "Help", onClick: "/help", icon: "helpCircle", iconOnly: true },
          { label: "Notifications", onClick: "/notifications", icon: "bell", iconOnly: true },
        ]}
      />
    ),
    user: createUser(),
  };
}

export function sideNavItems(): AppNavItem[] {
  return [
    {
      section: true,
      label: "Main",
      items: [
        { label: "Dashboard", icon: "columns", onClick: "/", active: true },
        { label: "Schedule", icon: "calendar", onClick: "/schedule" },
        { label: "Commitments", icon: "fileBlank", onClick: "/commitments" },
        { label: "Documents", icon: "comment", onClick: "/documents" },
        { label: "Settings", icon: "pencil", onClick: "/settings" },
      ],
    },
  ];
}

function createUser(): NavbarUser {
  return {
    name: "Tony Stark",
    picture: "tony-stark.jpg",
    menuItems: [{ label: "Profile", onClick: action("Profile clicked") }],
    persistentItems: [{ label: "Sign out", onClick: action("Sign out clicked") }],
  };
}

/** Grey field bars standing in for real inputs in layout stories. */
export function PlaceholderFields({ count }: { count: number }) {
  return (
    <div css={Css.df.fdc.gap1.$}>
      {zeroTo(count).map((i) => (
        <div key={i} css={Css.hPx(36).br4.bgColor(Tokens.SurfaceSeparator).$} />
      ))}
    </div>
  );
}

/** `FormSectionLayout` sections shared by the workflow layout stories. */
export function createFormSections() {
  return [
    { title: "Setup", description: "Basic package details.", fields: <PlaceholderFields count={2} /> },
    { title: "Package Options", fields: <PlaceholderFields count={3} /> },
    { title: "Internal", excludeJumpLink: true, fields: <PlaceholderFields count={1} /> },
  ];
}

/** Comments / History triggers for workflow right-pane stories. */
export function createRightPaneTriggers() {
  return [
    { icon: "comment" as const, label: "Comments", content: <PlaceholderFields count={4} /> },
    { icon: "history" as const, label: "History", content: <PlaceholderFields count={3} /> },
  ];
}

/** Project brand block for the `SideNavLayout` top slot. */
export function SideNavBrand() {
  return (
    <div css={Css.df.fdc.ais.gap1.$}>
      <ContextTag icon="structure" text="Structure" />
      <h1 css={Css.lg.$}>1092 Beverly Way - Milam</h1>
      <p css={Css.xs.color(Tokens.OnSurfaceMuted).$}>Altadena, CA 91001</p>
    </div>
  );
}

type GridTableLayoutData = { name: string | undefined; value: number | undefined; status: string; priority: number };
type GridTableLayoutHeaderRow = { kind: "header"; id: string; data: undefined };
type GridTableLayoutParentRow = {
  kind: "parent";
  id: string;
  data: GridTableLayoutData;
  children: GridDataRow<GridTableLayoutRow>[];
};
type GridTableLayoutDataRow = { kind: "data"; id: string; data: GridTableLayoutData };
type GridTableLayoutRow = GridTableLayoutHeaderRow | GridTableLayoutParentRow | GridTableLayoutDataRow;

/** Document-scroll `GridTableLayout` fixture for composed layout stories. */
export function GridTableLayoutExample({
  storageKey,
  withRightPane = false,
  numNestedRows = 20,
  style,
}: {
  storageKey: string;
  /** When true, row clicks open a document-scroll right pane (desktop overlay / mobile full-bleed). */
  withRightPane?: boolean;
  numNestedRows?: number;
  /** Forwarded to `GridTable` via `GridTableLayout`. */
  style?: GridStyleDef;
}) {
  const filterDefs = useMemo(() => createGridTableLayoutFilterDefs(), []);
  const columns = useMemo(() => createGridTableLayoutColumns(), []);
  const { openRightPane } = useRightPaneActions();
  const rows = useMemo(() => {
    const nested = createGridTableLayoutNestedRows(numNestedRows);
    // Clicking a parent or child row opens its detail in the right pane
    return [simpleHeader, ...(withRightPane ? withRightPaneOnClick(nested, openRightPane) : nested)];
  }, [numNestedRows, withRightPane, openRightPane]);

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey,
    },
    search: "client",
  });

  const tableProps = useMemo(
    () => ({
      as: "virtual" as const,
      columns,
      rows,
      ...(style ? { style } : {}),
      sorting: { on: "client" as const, initial: [columns[1].id!, "ASC"] as [string, "ASC"] },
    }),
    [columns, rows, style],
  );

  return <GridTableLayout layoutState={layoutState} withRightPane={withRightPane} tableProps={tableProps} />;
}

function rowDetailName(row: GridDataRow<GridTableLayoutRow>): string {
  return row.data?.name ?? row.id;
}

/** Copies `rows`, and their children, with an `onClick` that opens the row's detail in the right pane. */
function withRightPaneOnClick(
  rows: GridDataRow<GridTableLayoutRow>[],
  openRightPane: ReturnType<typeof useRightPaneActions>["openRightPane"],
): GridDataRow<GridTableLayoutRow>[] {
  return rows.map((row) => ({
    ...row,
    onClick: () => openRightPane({ content: <GridTableLayoutRightPaneDetail name={rowDetailName(row)} /> }),
    ...(row.children ? { children: withRightPaneOnClick(row.children, openRightPane) } : {}),
  }));
}

function createGridTableLayoutFilterDefs() {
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

function createGridTableLayoutColumns() {
  const nameColumn = column<GridTableLayoutRow>({
    id: "name-col",
    name: "Name",
    header: () => ({ content: "Name" }),
    parent: (row) => ({ content: row.name, value: row.name }),
    data: (row) => ({ content: row.name }),
    mw: "200px",
  });
  const valueColumn = numericColumn<GridTableLayoutRow>({
    id: "value-col",
    name: "Value",
    header: () => ({ content: "Value" }),
    parent: (row) => ({ content: row.value, value: row.value }),
    data: (row) => ({ content: row.value }),
    mw: "100px",
  });
  const statusColumn = column<GridTableLayoutRow>({
    id: "status-col",
    name: "Status",
    header: () => ({ content: "Status" }),
    parent: (row) => ({ content: row.status, value: row.status }),
    data: (row) => ({ content: row.status }),
    w: "20%",
    mw: "100px",
  });
  const priorityColumn = numericColumn<GridTableLayoutRow>({
    id: "priority-col",
    name: "Priority",
    header: () => ({ content: "Priority" }),
    parent: (row) => ({ content: row.priority, value: row.priority }),
    data: (row) => ({ content: row.priority }),
    mw: "120px",
  });
  const actionColumn = column<GridTableLayoutRow>({
    id: "action-col",
    name: "Action",
    header: () => ({ content: "Action" }),
    parent: () => ({ content: <div>Actions</div>, value: "" }),
    data: () => ({ content: <div>Actions</div> }),
    clientSideSort: false,
    w: "100px",
    mw: "80px",
  });

  return [
    collapseColumn<GridTableLayoutRow>(),
    selectColumn<GridTableLayoutRow>(),
    nameColumn,
    valueColumn,
    statusColumn,
    priorityColumn,
    actionColumn,
  ];
}

function createGridTableLayoutNestedRows(repeat: number = 1): GridDataRow<GridTableLayoutRow>[] {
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

function GridTableLayoutRightPaneDetail({ name }: { name: string }) {
  const { closeRightPane } = useRightPaneActions();
  return (
    <RightPanePanel
      title={name}
      tag={{ icon: "wrench", text: "Labor" }}
      deleteAction={{ onClick: action("delete"), count: 5 }}
      secondaryAction={{ label: "Cancel", onClick: closeRightPane }}
      primaryAction={{ label: "Save", onClick: action("save") }}
    >
      <RightPaneBanner>
        <AiSlimBanner
          title="Review 6 Suggested Changes"
          action={{ label: "Ignore All", onClick: action("ignoreAll") }}
        />
      </RightPaneBanner>
      <p css={Css.sm.color(Tokens.OnSurfaceMuted).$}>
        Independent pane scroll. On desktop, table columns stay reachable via horizontal document scroll; on mobile the
        pane is a full-bleed overlay below the environment banner.
      </p>
      {zeroTo(40).map((i) => (
        <div key={i} css={Css.py1.$}>
          Detail line {i + 1}
        </div>
      ))}
    </RightPanePanel>
  );
}

/** Image path shared by the `TableCardView` stories. */
export const tableCardImgSrc = "plan-exterior.png";

/** Fixed-width wrapper for a single `TableCardView` in a story. */
export function TableCardContainer({ children }: { children: ReactNode }) {
  return <div css={Css.wPx(330).$}>{children}</div>;
}

/** Plan data blocks for `TableCardView` stories. */
export function createTableCardData() {
  return [
    { label: "Sqft", value: "4,274 - 4,496" },
    { label: "Beds", value: "5" },
    { label: "Baths", value: "4" },
    { label: "Elevations", value: "3" },
    { label: "Width", value: "39 - 39.92" },
    { label: "Depth", value: "70.46 - 71" },
  ];
}

/** Carousel thumbnails for `TableCardView` stories. */
export function createTableCardThumbnails() {
  return [
    { id: "mv:1", imgUrl: "plan-exterior.png", label: "Chrome", to: "/mv/1" },
    { id: "mv:2", imgUrl: "disposal.png", label: "Matte Black", to: "/mv/2" },
    { id: "mv:3", imgUrl: "plan-exterior.png", label: "Bronze", to: "/mv/3" },
    { id: "mv:4", imgUrl: "disposal.png", label: "Nickel", to: "/mv/4" },
    { id: "mv:5", imgUrl: "plan-exterior.png", label: "Gold", to: "/mv/5" },
    { id: "mv:6", imgUrl: "disposal.png", label: "Copper", to: "/mv/6" },
    { id: "mv:7", imgUrl: "plan-exterior.png", label: "White", to: "/mv/7" },
    { id: "mv:8", imgUrl: "disposal.png", label: "Black", to: "/mv/8" },
  ];
}

type NestedHeaderRow = { kind: "header"; data: undefined };
type NestedParentRow = { kind: "parent"; id: string; data: { name: string } };
type NestedChildRow = { kind: "child"; id: string; data: { name: string } };
type NestedGrandChildRow = { kind: "grandChild"; id: string; data: { name: string } };
type NestedAddRow = { kind: "add" };

/** Row union for a header plus three levels of nesting, as built by {@link createNestedRows}. */
export type GridTableNestedRow =
  NestedHeaderRow | NestedParentRow | NestedChildRow | NestedGrandChildRow | NestedAddRow;

/** Parent / child / grandchild rows, optionally draggable. */
export function createNestedRows(repeat: number = 1, draggable: boolean = false): GridDataRow<GridTableNestedRow>[] {
  let parentId = 0;
  return zeroTo(repeat).flatMap((i) => {
    // Make three unique parent ids for this iteration
    const p1 = `p${parentId++}`;
    const p2 = `p${parentId++}`;
    const p3 = `p${parentId++}`;
    const prefix = i === 0 ? "" : `${i}.`;
    const rows: GridDataRow<GridTableNestedRow>[] = [
      // a parent w/ two children, 1st child has 2 grandchild, 2nd child has 1 grandchild
      {
        ...{ kind: "parent", id: p1, data: { name: `parent ${prefix}1` }, draggable },
        children: [
          {
            ...{ kind: "child", id: `${p1}c1`, data: { name: `child ${prefix}p1c1` }, draggable },
            children: [
              {
                kind: "grandChild",
                id: `${p1}c1g1`,
                data: { name: `grandchild ${prefix}p1c1g1` + " foo".repeat(20) },
                draggable,
              },
              { kind: "grandChild", id: `${p1}c1g2`, data: { name: `grandchild ${prefix}p1c1g2` }, draggable },
            ],
          },
          {
            ...{ kind: "child", id: `${p1}c2`, data: { name: `child ${prefix}p1c2` }, draggable },
            children: [
              { kind: "grandChild", id: `${p1}c2g1`, data: { name: `grandchild ${prefix}p1c2g1` }, draggable },
            ],
          },
          // Put this "grandchild" in the 2nd level to show heterogeneous levels
          { kind: "grandChild", id: `${p1}g1`, data: { name: `grandchild ${prefix}p1g1` }, draggable },
          // Put this "kind" into the 2nd level to show it doesn't have to be a card
          { kind: "add", id: `${p1}add`, fixedSort: "last", data: {}, draggable },
        ],
      },
      // a parent with just a child
      {
        ...{ kind: "parent", id: p2, data: { name: `parent ${prefix}2` }, draggable },
        children: [{ kind: "child", id: `${p2}c1`, data: { name: `child ${prefix}p2c1` }, draggable }],
      },
      // a parent with no children
      { kind: "parent", id: p3, data: { name: `parent ${prefix}3` }, draggable },
    ];
    return rows;
  });
}

export function TableCompanionBanner(props: { tone: "error" | "warning"; message: string; actions: ReactNode }) {
  const { tone, message, actions } = props;
  const isError = tone === "error";
  return (
    <div
      css={{
        ...Css.df.aic.jcsb.gap2.w100.px1.py1.br4.xs.ba.$,
        ...(isError ? Css.bgRed50.bc(Palette.Red400).$ : Css.bgOrange50.bc(Palette.Orange400).$),
      }}
    >
      <div css={Css.df.aic.gap1.$}>
        <Icon icon={isError ? "xCircle" : "error"} color={isError ? Palette.Red600 : Palette.Orange600} inc={2} />
        <span>{message}</span>
      </div>
      <div css={Css.df.aic.gap1.fs0.$}>{actions}</div>
    </div>
  );
}

/** Cell content for `CompanionRows` option columns, styled by the AI suggestion. */
export function companionOptionCell(value: string, suggestion: "add" | "remove" | undefined) {
  if (suggestion === "add") {
    return { content: value, css: Css.purple700.fsyi.$ };
  }
  if (suggestion === "remove") {
    return { content: value, css: Css.color(Tokens.OnSurfaceMuted).tdlt.$ };
  }
  return value;
}

type PlanCardData = {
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

export type PlanCardRow = SimpleHeaderAndData<PlanCardData>;

export function planStatusCardSlot(status: string) {
  return cardStatusSlot({
    text: status,
    type: status === "Active" ? "success" : status === "Archived" ? "warning" : "neutral",
  });
}

/** Plan rows for the card-view `GridTable` stories. */
export function createPlanCardRows(): GridDataRow<PlanCardRow>[] {
  return [
    {
      kind: "data",
      id: "emerson-houston",
      imgSrc: "plan-exterior.png",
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
  ];
}
