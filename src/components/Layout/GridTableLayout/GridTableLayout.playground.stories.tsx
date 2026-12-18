import type { Meta } from "@storybook/react-vite";
import { useCallback, useEffect, useMemo, useState } from "react";
import { action } from "storybook/actions";
import { Button } from "src/components/Button";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import { PageHeader } from "src/components/Headers/PageHeader";
import { ModalBody, ModalHeader } from "src/components/Modal/Modal";
import { useModal } from "src/components/Modal/useModal";
import type { GridDataRow } from "src/components/Table/components/Row";
import { collapseColumn, column, numericColumn, selectColumn } from "src/components/Table/utils/columns";
import { simpleHeader } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import { withBeamDecorator, withRouter, zeroTo } from "src/utils/sb";
import { TestProjectLayout } from "src/utils/sbComponents";
import { GridTableLayout as GridTableLayoutComponent, useGridTableLayoutState } from "./GridTableLayout";

export default {
  title: "Playground/GridTableLayout",
  component: GridTableLayoutComponent,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} satisfies Meta;

type Data = { name: string | undefined; value: number | undefined; status: string; priority: number };
type HeaderRow = { kind: "header"; id: string; data: undefined };
type ParentRow = { kind: "parent"; id: string; data: Data; children: GridDataRow<Row>[] };
type DataRow = { kind: "data"; id: string; data: Data };
type Row = HeaderRow | ParentRow | DataRow;

/** Scroll down, then change a filter from the toolbar or the buttons above the table; the table scrolls back to its top. */
export function ScrollToTopOnFilterChange() {
  return (
    <TestProjectLayout>
      <PageHeader title="Scroll to top on filter change" />
      <ScrollToTopOnFilterChangeExample storageKey="grid-table-layout-scroll-to-top" />
    </TestProjectLayout>
  );
}

/** Same as above, but the page header auto-hides with the navbar, so both reveal while scrolling back up. */
export function ScrollToTopOnFilterChangeWithPageHeaderLayout() {
  return (
    <TestProjectLayout pageTitle="Scroll to top on filter change">
      <ScrollToTopOnFilterChangeExample storageKey="grid-table-layout-scroll-to-top-page-header-layout" />
    </TestProjectLayout>
  );
}

/** A table in a modal. Content above the actions scrolls away; the actions stay pinned. */
export function InModal() {
  const { openModal } = useModal();
  const open = useCallback(() => {
    openModal({
      size: { width: "xl", height: 640 },
      content: <ModalGridTable />,
    });
  }, [openModal]);
  useEffect(open, [open]);
  return <Button label="Open" onClick={open} />;
}

/** A virtual table in a plain `ModalBody`. The modal scroller is the table's scroll parent. */
export function InVirtualizedModalBody() {
  const { openModal } = useModal();
  const open = useCallback(() => {
    openModal({
      size: { width: "xl", height: 640 },
      content: <ModalGridTable virtualized />,
    });
  }, [openModal]);
  useEffect(open, [open]);
  return <Button label="Open" onClick={open} />;
}

export function WithInfiniteScroll() {
  const loadRows = useCallback((offset: number) => {
    return zeroTo(50).map((i) => ({
      kind: "data" as const,
      id: String(i + offset),
      data: {
        name: `row ${i + offset}`,
        value: i + offset,
        status: i === 0 || i % 3 === 0 ? "active" : "inactive",
        priority: Math.floor(i % 3) + 1,
        actions: "actions",
      },
    }));
  }, []);

  const [data, setData] = useState(loadRows(0));
  const columns = useMemo(() => getColumns(), []);
  const rows = useMemo(() => [simpleHeader, ...data], [data]);

  return (
    <TestProjectLayout>
      <PageHeader title="Grid Table Layout with Infinite Scroll" />
      <GridTableLayoutComponent
        tableProps={{
          as: "virtual",
          rows,
          columns,
          infiniteScroll: {
            onEndReached(index) {
              setData([...data, ...loadRows(index)]);
            },
          },
        }}
      />
    </TestProjectLayout>
  );
}

/**
 * A flat, lazy-loaded table with `allRowIds`, so a header select-all covers rows that aren't loaded yet.
 *
 * Select all, then load more rows and the new ones are selected too. Deselecting a loaded row leaves it out of the count.
 * Filtering by status changes `allRowIds`, but the selection stays fixed: the selected rows it hides move to the kept group.
 */
export function SelectAllAcrossPages() {
  const [loadedCount, setLoadedCount] = useState(50);
  const filterDefs = useMemo(
    () => ({
      status: multiFilter({
        options: [
          { label: "Active", value: "active" },
          { label: "Inactive", value: "inactive" },
        ],
        getOptionLabel: (cs) => cs.label,
        getOptionValue: (cs) => cs.value,
        label: "Status",
      }),
    }),
    [],
  );
  const layoutState = useGridTableLayoutState({ filter: { filterDefs, storageKey: "select-all-across-pages" } });
  const { filter } = layoutState;
  const dataset = useMemo(() => createSelectAllRows(200), []);
  const matches = useMemo(
    () => dataset.filter((row) => !filter.status?.length || filter.status.includes(row.data.status)),
    [dataset, filter.status],
  );
  const allRowIds = useMemo(() => matches.map((row) => row.id), [matches]);
  const rows = useMemo(() => [simpleHeader, ...matches.slice(0, loadedCount)], [matches, loadedCount]);
  const columns = useMemo(() => getColumns(), []);
  const infiniteScroll = useMemo(() => ({ onEndReached: () => setLoadedCount((count) => count + 50) }), []);

  return (
    <TestProjectLayout>
      <PageHeader title="Select all across pages" />
      <GridTableLayoutComponent
        layoutState={layoutState}
        allRowIds={allRowIds}
        bulkCta={{
          label: "Assign",
          onClick: (selectedRows, selectedRowIds) =>
            action("Assign")({ loadedRows: selectedRows.length, selectedRowIds }),
        }}
        tableProps={{ as: "virtual", rows, columns, infiniteScroll }}
      />
    </TestProjectLayout>
  );
}

export function WithQueryTableInfiniteScroll() {
  const columns = useMemo(() => getColumns(), []);
  const filterDefs = useMemo(() => getFilterDefs(), []);

  const layoutState = useGridTableLayoutState({
    filter: {
      filterDefs,
      storageKey: "grid-table-layout",
    },
    search: "client",
  });

  const query = useExamplePaginatedQuery({ filter: layoutState.filter });
  const { data, fetchMore } = query;
  const createRows = useCallback(
    (data: ExampleQueryData | undefined) => [
      simpleHeader,
      ...(data?.simpleData.map((row) => ({ kind: "data" as const, id: row.id, data: row })) ?? []),
    ],
    [],
  );

  const maybeHasMore = useCallback(
    async (index: number) => {
      if (data?.pageInfo.hasNextPage) {
        await fetchMore({ variables: { page: { offset: index, limit: 50 } } });
      }
    },
    [data?.pageInfo.hasNextPage, fetchMore],
  );
  const infiniteScroll = useMemo(() => ({ onEndReached: maybeHasMore }), [maybeHasMore]);

  return (
    <TestProjectLayout>
      <PageHeader title="Query Table with Infinite Scroll" />
      <GridTableLayoutComponent
        tableProps={{
          as: "virtual",
          query,
          columns,
          createRows,
          infiniteScroll,
        }}
        layoutState={layoutState}
      />
    </TestProjectLayout>
  );
}

function ScrollToTopOnFilterChangeExample({ storageKey }: { storageKey: string }) {
  const filterDefs = useMemo(() => getFilterDefs(), []);
  const columns = useMemo(() => getColumns(), []);
  const layoutState = useGridTableLayoutState({ filter: { filterDefs, storageKey }, search: "client" });
  const { filter, setFilter } = layoutState;
  const rows = useMemo(
    () => [
      simpleHeader,
      ...makeNestedRows(10).filter((row) => !filter.status?.length || filter.status.includes(row.data!.status)),
    ],
    [filter.status],
  );

  return (
    <>
      <div css={Css.df.gap1.py2.$}>
        <Button label="Show Active" variant="secondary" onClick={() => setFilter({ ...filter, status: ["active"] })} />
        <Button
          label="Show Inactive"
          variant="secondary"
          onClick={() => setFilter({ ...filter, status: ["inactive"] })}
        />
      </div>
      <GridTableLayoutComponent layoutState={layoutState} tableProps={{ columns, rows }} scrollToTopOnFilterChange />
    </>
  );
}

function ModalGridTable({ virtualized = false }: { virtualized?: boolean }) {
  const filterDefs = useMemo(
    () => ({
      needsRevision: checkboxFilter({ label: "Needs Revision" }),
    }),
    [],
  );
  const columns = useMemo(() => getColumns(), []);
  const storageKey = virtualized ? "grid-table-layout-modal-virtualized" : "grid-table-layout-modal";
  const layoutState = useGridTableLayoutState({
    filter: { filterDefs, storageKey },
    persistedColumns: { storageKey: `${storageKey}-columns` },
    search: "client",
    groupBy: { none: "None", status: "Status" },
  });

  return (
    <>
      <ModalHeader>Options</ModalHeader>
      <ModalBody>
        <div css={Css.bgGray100.p2.mb2.br8.$}>
          Notes about this list. They sit above the table and scroll away; search and filters stay pinned.
        </div>
        <GridTableLayoutComponent
          layoutState={layoutState}
          tableProps={{
            ...(virtualized ? { as: "virtual" } : {}),
            columns,
            rows: [simpleHeader, ...makeNestedRows(6)],
          }}
        />
      </ModalBody>
    </>
  );
}

type ExampleQueryData = {
  simpleData: Array<{ id: string; name: string; value: number; status: string; priority: number }>;
  pageInfo: { hasNextPage: boolean };
};

function useExamplePaginatedQuery({ filter }: { filter: { status: string[] } }) {
  const filterString = JSON.stringify(filter);
  const pageSize = 50;

  const fakeDatabase = useMemo(
    () =>
      zeroTo(200).map((index) => ({
        id: String(index),
        name: `Row ${index}`,
        value: index,
        status: index === 0 || index % 3 === 0 ? "active" : "inactive",
        priority: Math.floor(index % 3) + 1,
      })),
    [],
  );

  const filteredDatabase = useMemo(
    () => (filter.status ? fakeDatabase.filter((row) => filter.status.includes(row.status)) : fakeDatabase),
    [fakeDatabase, filter],
  );

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ExampleQueryData>();

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setData({
        simpleData: filteredDatabase.slice(0, pageSize),
        pageInfo: { hasNextPage: pageSize < filteredDatabase.length },
      });
      setLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [filterString, filteredDatabase, pageSize, filter]);

  const fetchMore = useCallback(
    async ({
      variables: {
        page: { offset, limit },
      },
    }: {
      variables: { page: { offset: number; limit: number } };
    }) => {
      return new Promise<boolean>((resolve) => {
        setTimeout(() => {
          setData((prev) => {
            const previousData = prev?.simpleData ?? [];

            return {
              simpleData: [...previousData, ...filteredDatabase.slice(offset, offset + limit)],
              pageInfo: { hasNextPage: offset + limit < filteredDatabase.length },
            };
          });

          resolve(true);
        }, 800);
      });
    },
    [filteredDatabase],
  );

  return { data, loading, fetchMore };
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

function createSelectAllRows(count: number) {
  return zeroTo(count).map((i) => ({
    kind: "data" as const,
    id: String(i + 1),
    data: {
      name: `row ${i + 1}`,
      value: i + 1,
      status: i % 3 === 0 ? "active" : "inactive",
      priority: (i % 3) + 1,
    },
  }));
}

function getColumns() {
  return [
    collapseColumn<Row>(),
    selectColumn<Row>(),
    column<Row>({
      id: "name-col",
      name: "Name",
      header: "Name",
      parent: (row) => ({ content: row.name, value: row.name }),
      data: (row) => row.name,
      mw: "200px",
    }),
    numericColumn<Row>({
      id: "value-col",
      name: "Value",
      header: "Value",
      parent: (row) => ({ content: row.value, value: row.value }),
      data: (row) => row.value,
      mw: "100px",
    }),
    column<Row>({
      id: "status-col",
      name: "Status",
      header: "Status",
      parent: (row) => ({ content: row.status, value: row.status }),
      data: (row) => row.status,
      w: "20%",
      mw: "100px",
    }),
    numericColumn<Row>({
      id: "priority-col",
      name: "Priority",
      header: "Priority",
      parent: (row) => ({ content: row.priority, value: row.priority }),
      data: (row) => row.priority,
      mw: "120px",
    }),
    column<Row>({
      id: "action-col",
      name: "Action",
      header: "Action",
      parent: () => ({ content: <div>Actions</div>, value: "" }),
      data: () => <div>Actions</div>,
      clientSideSort: false,
      w: "100px",
      mw: "80px",
    }),
  ];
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
