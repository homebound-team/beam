import type { Meta } from "@storybook/react-vite";
import { observable } from "mobx";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import { Button } from "src/components/Button";
import { DeprecatedChips } from "src/components/DeprecatedChips";
import { Icon } from "src/components/Icon";
import { IconButton } from "src/components/IconButton";
import { InlineFeedbackBanner } from "src/components/InlineFeedbackBanner";
import { ProposedValue } from "src/components/ProposedValue";
import {
  cardBadgeSlot,
  cardDataBlockSlot,
  cardEyebrowSlot,
  cardLeftEyebrowSlot,
  cardProgressSlot,
  cardTitleSlot,
} from "src/components/Table/cardSlots";
import { fieldCell, splitCell } from "src/components/Table/components/cell";
import { priceCell } from "src/components/Table/components/cells/numberCell";
import { textCell } from "src/components/Table/components/cells/textCell";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import { useGridTableApi } from "src/components/Table/GridTableApi";
import { cardStyle, condensedStyle, defaultStyle, type RowStyles } from "src/components/Table/TableStyles";
import type { GridCellAlignment, GridColumn } from "src/components/Table/types";
import {
  actionColumn,
  collapseColumn,
  column,
  dateColumn,
  dragHandleColumn,
  fieldColumn,
  groupColumns,
  numericColumn,
  rowActionsColumn,
  selectColumn,
} from "src/components/Table/utils/columns";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { emptyCell, insertAtIndex } from "src/components/Table/utils/utils";
import { Css, Palette } from "src/Css";
import { jan1, jan2, jan29 } from "src/forms/formStateDomain";
import { DateField } from "src/inputs/DateFields/DateField";
import { NumberField } from "src/inputs/NumberField";
import { SelectField } from "src/inputs/SelectField";
import { TextField } from "src/inputs/TextField";
import type { PlainDate } from "src/types";
import { noop } from "src/utils/helpers";
import { LabeledExamples, newStory, viewportModes, withRouter, zeroTo, type LabeledExample } from "src/utils/sb";
import {
  companionOptionCell,
  createNestedRows,
  createPlanCardRows,
  planStatusCardSlot,
  TableCompanionBanner,
  type GridTableNestedRow,
  type PlanCardRow,
} from "src/utils/sbComponents";
import { action } from "storybook/actions";

export default {
  title: "Components/Table/GridTable",
  component: GridTable,

  parameters: {
    layout: "fullscreen",
  },

  decorators: [withRouter()],
} as Meta;

type Data = { name: string | undefined; value: number | undefined };

type Row = SimpleHeaderAndData<Data>;

/** A row link with a colored cell, an active cell, and an active row. */
export function RowHighlightStates() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Row link and cell color", children: <HoveringExample /> },
        { label: "Active cell", children: <ActiveCellExample /> },
        { label: "Active row", children: <ActiveRowExample /> },
      ]}
    />
  );
}

export function InfiniteScrollWithLoader() {
  const loadRows = useCallback((offset: number) => {
    return zeroTo(25).map((i) => ({
      kind: "data" as const,
      id: String(i + offset),
      data: { name: `row ${i + offset}`, value: i + offset },
    }));
  }, []);

  const [data, setData] = useState<GridDataRow<Row>[]>(() => loadRows(0));

  // Simulate a slower network call that doesn't finish before the user reaches the end of the list
  const fetchMoreData = useCallback(
    async (index: number) => {
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          setData([...data, ...loadRows(index)]);
          resolve();
        }, 1_500);
      });
    },
    [data, loadRows],
  );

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
            onEndReached: fetchMoreData,
          }}
        />
      </div>
    </div>
  );
}

/** An empty table with an empty state, with actions, and with a fallback message. */
export function EmptyStates() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Empty state", children: <EmptyStateExample /> },
        { label: "Empty state with actions", children: <EmptyStateWithActionsExample /> },
        { label: "Condensed, fallback message", children: <StyleCondensedWithNoRowsFallbackExample /> },
      ]}
    />
  );
}

// Make a `Row` ADT for a table with a header + 3 levels of nesting
type HeaderRow = { kind: "header"; data: undefined };

export function NestedRows() {
  const rowsWithHeader: GridDataRow<GridTableNestedRow>[] = [simpleHeader, ...createNestedRows(1)];
  const nameColumn: GridColumn<GridTableNestedRow> = {
    header: () => "Name",
    parent: (row) => ({
      content: <div>{row.name}</div>,
      value: row.name,
    }),
    child: (row) => ({
      content: <div css={Css.ml2.$}>{row.name}</div>,
      value: row.name,
    }),
    grandChild: (row) => ({
      content: <div css={Css.ml4.$}>{row.name}</div>,
      value: row.name,
    }),
    add: () => "Add",
  };
  return (
    <GridTable
      columns={[collapseColumn<GridTableNestedRow>(), nameColumn]}
      rows={rowsWithHeader}
      sorting={{ on: "client", initial: ["c1", "ASC"] }}
    />
  );
}

export function StickyHeader() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = {
    header: () => (
      <div>
        Actions <br /> 2nd line
      </div>
    ),
    data: () => <div>Actions</div>,
  };
  return (
    <div css={Css.vh100.$}>
      some other top of page content
      <GridTable
        columns={[nameColumn, valueColumn, actionColumn]}
        stickyHeader={true}
        rows={[
          simpleHeader,
          ...zeroTo(200).map((i) => ({
            kind: "data" as const,
            id: `${i}`,
            data: { name: `row ${i}`, value: i },
          })),
        ]}
      />
    </div>
  );
}

/**
 * A `rowActionsColumn` with different actions per row kind, and the pin just before the "overflow" menu.
 * Up to 3 buttons (the pin and the "overflow" menu included), or just the pin and menu on phone-sized screens.
 * A lone leftover action shows as an icon in the menu's place, so the menu never holds just one action.
 * Grandchildren have an "Add" menu action: always an icon, opening its own menu, never moved into the "overflow" menu.
 * They aren't pinnable, so "Add" and "Delete" fit the 2 buttons phone-sized screens have room for.
 * `add` rows aren't listed, so their cell is empty.
 */
export const RowActions = newStory(
  () => {
    const nameColumn: GridColumn<GridTableNestedRow> = {
      header: () => "Name",
      parent: (data) => data.name,
      child: (data) => data.name,
      grandChild: (data) => data.name,
      add: () => "Add item",
    };
    const rows: GridDataRow<GridTableNestedRow>[] = [
      simpleHeader,
      ...zeroTo(6).map((i) => ({
        kind: "parent" as const,
        id: `p${i}`,
        data: { name: `Parent ${i}` },
        initPinned: i === 1,
        children: [
          {
            kind: "child" as const,
            id: `p${i}c1`,
            data: { name: `Child ${i}` },
            children: [{ kind: "grandChild" as const, id: `p${i}c1g1`, data: { name: `Grandchild ${i}` } }],
          },
          { kind: "add" as const, id: `p${i}add`, data: undefined },
        ],
      })),
    ];
    const actionsColumn = rowActionsColumn<GridTableNestedRow>({
      pinnable: ["parent", "child"],
      parent: (_data, { row }) => ({
        actions: [
          { icon: "plus", label: "Add child", onClick: () => action("add child")(row.id), overflowOnly: true },
          { icon: "pencil", label: "Edit", onClick: () => action("edit")(row.id), overflowOnly: true },
        ],
      }),
      child: (_data, { row }) => ({
        actions: [
          { icon: "pencil", label: "Edit", onClick: () => action("edit")(row.id) },
          { icon: "duplicate", label: "Duplicate", onClick: () => action("duplicate")(row.id) },
          { icon: "linkExternal", label: "Open", onClick: noop, disabled: "No page yet" },
          { icon: "trash", label: "Delete", onClick: () => action("delete")(row.id), destructive: true },
        ],
      }),
      grandChild: (_data, { row }) => ({
        actions: [
          {
            icon: "plus",
            label: "Add",
            actions: [
              { icon: "wrench", label: "Add Labor", onClick: () => action("add labor")(row.id) },
              { icon: "cube", label: "Add Material", onClick: () => action("add material")(row.id) },
            ],
          },
          { icon: "trash", label: "Delete", onClick: () => action("delete")(row.id), destructive: true },
        ],
      }),
    });
    return <GridTable columns={[collapseColumn<GridTableNestedRow>(), nameColumn, actionsColumn]} rows={rows} />;
  },
  { parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } } },
);

/** AI-suggestion companions with a `rowStyles` background color that covers the parent and companion. */
export const CompanionRows = newStory(() => {
  type OptionData = {
    code: string;
    name: string;
    type: string;
    location: string;
    suggestion?: "add" | "remove";
  };
  type OptionRow = SimpleHeaderAndData<OptionData>;

  const columns: GridColumn<OptionRow>[] = [
    { header: "Option Code", data: ({ code, suggestion }) => companionOptionCell(code, suggestion) },
    { header: "Option Name", data: ({ name, suggestion }) => companionOptionCell(name, suggestion) },
    { header: "Type", data: ({ type, suggestion }) => companionOptionCell(type, suggestion) },
    { header: "Location", data: ({ location, suggestion }) => companionOptionCell(location, suggestion) },
  ];

  const rows: GridDataRow<OptionRow>[] = [
    simpleHeader,
    {
      kind: "data",
      id: "1",
      data: {
        code: "—",
        name: "Add Stained Wood Ceiling",
        type: "—",
        location: "Kitchen 109",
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
      data: { code: "FLR100", name: "Standard Vinyl Plank", type: "BASE", location: "Kitchen 109" },
    },
  ];

  const rowStyles: RowStyles<OptionRow> = {
    data: {
      cellCss: (row) => {
        if (row.data.suggestion === "add") return Css.bgPurple50.$;
        if (row.data.suggestion === "remove") return Css.bgRed50.$;
        return {};
      },
    },
  };

  return <GridTable columns={columns} rows={rows} rowStyles={rowStyles} />;
}, {});

/** Several `InlineFeedbackBanner`s stacked 8px apart in one companion, as on Blueprint's bid packages page. */
export const CompanionRowsStackedBanners = newStory(() => {
  type CostCodeData = { costCode: string; status: "Incomplete" | "Missing" | "Complete" };
  type CostCodeRow = SimpleHeaderAndData<CostCodeData>;

  const columns: GridColumn<CostCodeRow>[] = [
    { header: "Cost Code", data: ({ costCode }) => costCode },
    { header: "Status", data: ({ status }) => status },
  ];

  const editBid = { label: "Edit Bid", onClick: noop };
  const rows: GridDataRow<CostCodeRow>[] = [
    simpleHeader,
    {
      kind: "data",
      id: "1",
      data: { costCode: "1050 Framing Labor", status: "Incomplete" },
      companion: () => (
        <div css={Css.df.fdc.gap1.$}>
          <InlineFeedbackBanner
            type="warning"
            tagText="Missing options"
            description="Options are missing from the awarded bid package."
            actions={[editBid]}
          />
          <InlineFeedbackBanner
            type="warning"
            tagText="Cost missing scope"
            description="Costs have been awarded but do not have any associated takeoff line items. Remove the bid line or contact the estimation team to update takeoffs."
            actions={[editBid]}
          />
          <InlineFeedbackBanner
            type="warning"
            tagText="Missing trade"
            description="This bid is a provisional estimate and needs to be awarded to a trade."
            actions={[{ label: "View", onClick: noop }]}
          />
        </div>
      ),
    },
    {
      kind: "data",
      id: "2",
      data: { costCode: "2010 Drywall Materials", status: "Missing" },
      companion: () => (
        <div css={Css.df.fdc.gap1.$}>
          <InlineFeedbackBanner
            type="error"
            tagText="Missing bids"
            description="Scope was found for Drywall Materials but no bids exist."
            actions={[
              {
                kind: "menu",
                label: "Create Bid Package",
                items: [
                  { label: "Plan Based", onClick: noop },
                  { label: "Unit Based", onClick: noop },
                ],
              },
            ]}
          />
          <InlineFeedbackBanner
            type="warning"
            tagText="Missing costs"
            description="Some bid packages are missing costs."
            actions={[editBid]}
          />
        </div>
      ),
    },
    { kind: "data", id: "3", data: { costCode: "3000 Plumbing Labor", status: "Complete" } },
  ];

  // Blueprint tints flagged rows; `cellCss` carries the tint onto the companion
  const rowStyles: RowStyles<CostCodeRow> = {
    data: {
      cellCss: ({ data: { status } }) =>
        status === "Missing" ? Css.bgRed50.$ : status === "Incomplete" ? Css.bgOrange50.$ : {},
    },
  };

  return <GridTable columns={columns} rows={rows} rowStyles={rowStyles} />;
}, {});

/** Default, condensed, and bordered table styles. */
export function TableStyleVariants() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default", children: <StyleDefaultExample /> },
        { label: "Condensed", children: <StyleCondensedExample /> },
        { label: "Condensed, no padding", children: <StyleCondensedWithNoPaddingExample /> },
        { label: "Column borders", children: <ColumnBordersExample /> },
      ]}
    />
  );
}

/** The card style on a flat table, a nested table, and a single column. */
export function CardStyles() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Card", children: <StyleCardExample /> },
        { label: "Leveled card", children: <LeveledStyleCardExample /> },
        { label: "Card, one column", children: <StyleCardWithOneColumnExample /> },
      ]}
    />
  );
}

/** `as="table"` with default and custom styles. */
export function AsTableVariants() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default", children: <AsTableExample /> },
        { label: "Custom styles", children: <AsTableWithCustomStylesExample /> },
      ]}
    />
  );
}

export const AsTableWithRowLink = newStory(() => {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  return (
    <GridTable<Row>
      as="table"
      columns={[nameColumn, valueColumn, actionColumn]}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 }, onClick: "http://homebound.com" },
        { kind: "data", id: "2", data: { name: "b", value: 2 }, onClick: "http://homebound.com" },
        { kind: "data", id: "3", data: { name: "a", value: 3 }, onClick: "http://homebound.com" },
      ]}
    />
  );
}, {});

type Data2 = { name: string; role: string; date: string; priceInCents: number };

type Row2 = SimpleHeaderAndData<Data2>;

export const DataTypeColumns = newStory(() => {
  const nameCol = column<Row2>({ header: "Name", data: ({ name }) => name });
  const detailCol = column<Row2>({ header: "Details", data: ({ role }) => role });
  const dateCol = dateColumn<Row2>({ header: "Date", data: ({ date }) => date });
  const priceCol = numericColumn<Row2>({
    header: "Price",
    data: ({ priceInCents }) => <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" />,
  });
  const readOnlyPriceCol = numericColumn<Row2>({
    header: "Read only Price",
    data: ({ priceInCents }) => (
      <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" readOnly />
    ),
  });
  const actionCol = actionColumn<Row2>({ header: "Action", data: () => <IconButton icon="check" onClick={noop} /> });
  return (
    <GridTable<Row2>
      columns={[nameCol, detailCol, dateCol, priceCol, readOnlyPriceCol, actionCol]}
      rows={[
        simpleHeader,
        {
          kind: "data",
          id: "1",
          data: { name: "Foo", role: "Manager", date: "11/29/85", priceInCents: 113_00 },
        },
        { kind: "data", id: "2", data: { name: "Bar", role: "VP", date: "01/29/86", priceInCents: 1_524_99 } },
        {
          kind: "data",
          id: "3",
          data: { name: "Biz", role: "Engineer", date: "11/08/18", priceInCents: 80_65 },
        },
        {
          kind: "data",
          id: "4",
          data: { name: "Baz", role: "Contractor", date: "04/21/21", priceInCents: 12_365_00 },
        },
      ]}
    />
  );
}, {});

type FieldCellData = {
  lot: string;
  name: string;
  height: number;
  count: number;
  priceInCents: number;
  start: PlainDate;
  location: string;
};

type FieldCellRow = SimpleHeaderAndData<FieldCellData>;

/** Flexible rows mixing field cells and plain values. One row is in AI mode, so content is top-aligned. */
export function FieldCellWithAiProposal() {
  const [name, setName] = useState("Old Cottage");
  const [height, setHeight] = useState(20);
  const [start, setStart] = useState(jan2);
  const [location, setLocation] = useState("up");
  const locations = [
    { id: "up", name: "Up" },
    { id: "down", name: "Down" },
    { id: "sideways", name: "Sideways" },
  ];
  const isProposal = (rowId: string) => rowId === "proposal";

  const lotColumn = column<FieldCellRow>({ header: "Lot", data: ({ lot }) => lot });
  const nameColumn = column<FieldCellRow>({
    header: "Name",
    data: (data, { row }) =>
      isProposal(row.id)
        ? fieldCell({
            content: () => (
              <TextField
                label="Name"
                value={name}
                proposedValue="Janes Cottage"
                onChange={(value) => value !== undefined && setName(value)}
              />
            ),
          })
        : data.name,
  });
  const heightColumn = fieldColumn<FieldCellRow>({
    header: "Height",
    align: "right",
    w: "120px",
    data: (data, { row }) => ({
      content: () => (
        <NumberField
          label="Height"
          value={isProposal(row.id) ? height : data.height}
          proposedValue={isProposal(row.id) ? 25 : undefined}
          onChange={isProposal(row.id) ? (value) => value !== undefined && setHeight(value) : noop}
        />
      ),
    }),
  });
  const countColumn = numericColumn<FieldCellRow>({ header: "Count", w: "96px", data: ({ count }) => count });
  const priceColumn = numericColumn<FieldCellRow>({
    header: "Price",
    w: "120px",
    data: ({ priceInCents }) => priceInCents / 100,
  });
  const startColumn = fieldColumn<FieldCellRow>({
    header: "Start",
    w: "140px",
    data: (data, { row }) => ({
      content: () => (
        <DateField
          label="Start"
          value={isProposal(row.id) ? start : data.start}
          proposedValue={isProposal(row.id) ? jan29 : undefined}
          onChange={isProposal(row.id) ? (value) => value !== undefined && setStart(value) : noop}
        />
      ),
    }),
  });
  const locationColumn = fieldColumn<FieldCellRow>({
    header: "Location",
    data: (data, { row }) => ({
      content: () => (
        <SelectField
          label="Location"
          value={isProposal(row.id) ? location : data.location}
          proposedValue={isProposal(row.id) ? "down" : undefined}
          options={locations}
          onSelect={isProposal(row.id) ? (value) => value !== undefined && setLocation(value) : noop}
        />
      ),
    }),
  });

  return (
    <GridTable<FieldCellRow>
      columns={[lotColumn, nameColumn, heightColumn, countColumn, priceColumn, startColumn, locationColumn]}
      rows={[
        simpleHeader,
        {
          kind: "data",
          id: "plain",
          data: {
            lot: "North",
            name: "Untouched lot",
            height: 18,
            count: 4,
            priceInCents: 1200_00,
            start: jan1,
            location: "up",
          },
        },
        {
          kind: "data",
          id: "proposal",
          aiMode: true,
          data: {
            lot: "Cottage",
            name: "Old Cottage",
            height: 20,
            count: 12,
            priceInCents: 2500_00,
            start: jan2,
            location: "up",
          },
        },
        {
          kind: "data",
          id: "another",
          data: {
            lot: "Side",
            name: "Side lot",
            height: 22,
            count: 7,
            priceInCents: 980_00,
            start: jan29,
            location: "sideways",
          },
        },
      ]}
    />
  );
}

/** Header and cell wrapping, tight headers, and sortable / markup headers. */
export function HeaderAndWrap() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Wrapped headers", children: <WrappedHeadersExample /> },
        { label: "Wrapped cells", children: <WrappedCellsExample /> },
        { label: "Tight column headers", children: <TightColumnHeadersExample /> },
        { label: "Headers", children: <HeadersExample /> },
        { label: "Tooltips", children: <TooltipsExample /> },
      ]}
    />
  );
}

type DataRow = { kind: "data"; id: string; data: { name: string; role: string; date: string; priceInCents: number } };

type TotalsRow = { kind: "total"; data: { totalPriceInCents: number } };

type ColspanRow = HeaderRow | DataRow | TotalsRow;

export function ColSpan() {
  const idCol = column<ColspanRow>({
    header: "ID",
    data: (data, { row }) => row.id,
    // Not putting the colspan here just as a POC that we can colspan somewhere other than from the first column.
    // We should expect this to show the `emptyCell` fallback
    total: "",
  });
  const nameCol = column<ColspanRow>({
    header: "Name",
    data: ({ name }) => name,
    total: () => ({ content: "Totals:", colspan: 3, alignment: "right" }),
  });
  const detailCol = column<ColspanRow>({ header: "Details", data: ({ role }) => role, total: "" });
  const dateCol = dateColumn<ColspanRow>({ header: "Date", data: ({ date }) => date, total: "" });
  const priceCol = numericColumn<ColspanRow>({
    header: "Price",
    data: ({ priceInCents }) => <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" />,
    total: ({ totalPriceInCents }) => (
      <NumberField label="Price" readOnly value={totalPriceInCents} onChange={noop} type="cents" />
    ),
  });
  // Use a green background to show the 1st column is flush left
  return (
    <GridTable<ColspanRow>
      columns={[idCol, nameCol, detailCol, dateCol, priceCol]}
      style={{ ...condensedStyle, emptyCell: <>&mdash;</> }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "Foo", role: "Manager", date: "11/29/85", priceInCents: 113_00 } },
        { kind: "data", id: "2", data: { name: "Bar", role: "VP", date: "01/29/86", priceInCents: 1_524_99 } },
        { kind: "data", id: "3", data: { name: "Biz", role: "Engineer", date: "11/08/18", priceInCents: 80_65 } },
        {
          kind: "data",
          id: "4",
          data: { name: "Baz", role: "Contractor", date: "04/21/21", priceInCents: 12_365_00 },
        },
        { kind: "total", id: "total", data: { totalPriceInCents: 14_083_64 } },
      ]}
    />
  );
}

/** Resize Scope to see how wrapped descriptions move the dividers across all three split columns. */
export function SplitCells(props: { as?: "div" | "virtual" | "table" }): JSX.Element {
  type Estimate = SimpleHeaderAndData<{
    category: string;
    items: { type: string; scope: string; costInCents: number }[];
  }>;
  const columns: GridColumn<Estimate>[] = [
    { header: "Category", data: (d) => textCell(d.category), w: "150px", sticky: "left" },
    { header: "Type", data: (d) => splitCell(d.items.map((item) => textCell(item.type))), w: "112px" },
    { header: "Scope", data: (d) => splitCell(d.items.map((item) => textCell(item.scope))), mw: "150px" },
    {
      header: "Estimate",
      data: (d) => splitCell(d.items.map((item) => priceCell(item.costInCents))),
      align: "right",
      w: "120px",
    },
    {
      header: "Total",
      data: (d) => priceCell(d.items.reduce((total, item) => total + item.costInCents, 0)),
      align: "right",
      w: "120px",
    },
  ];
  const rows: GridDataRow<Estimate>[] = [
    simpleHeader,
    {
      kind: "data",
      id: "foundation",
      data: {
        category: "Foundation",
        items: [
          {
            type: "Materials",
            scope: "Concrete, reinforcing steel, vapor barrier and perimeter insulation for the slab and footings",
            costInCents: 8_450_00,
          },
          { type: "Labor", scope: "Form, pour and finish the slab", costInCents: 4_200_00 },
          { type: "Equipment", scope: "Concrete pump rental", costInCents: 850_00 },
        ],
      },
    },
    {
      kind: "data",
      id: "framing",
      data: {
        category: "Framing",
        items: [
          { type: "Materials", scope: "Lumber and hardware", costInCents: 12_600_00 },
          {
            type: "Labor",
            scope:
              "Frame exterior walls, install roof trusses and add blocking for kitchen cabinets and bathroom fixtures",
            costInCents: 7_300_00,
          },
        ],
      },
    },
  ];
  return (
    <div css={Css.maxwPx(900).p3.vh100.$}>
      <GridTable as={props.as} columns={columns} rows={rows} style={{ vAlign: "center", bordered: true }} />
    </div>
  );
}

export function CustomEmptyCell() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  const fourthColumn: GridColumn<Row> = { header: "Really Empty", data: emptyCell };
  return (
    <GridTable<Row>
      columns={[nameColumn, valueColumn, actionColumn, fourthColumn]}
      style={{ ...condensedStyle, emptyCell: <>&mdash;</> }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: undefined } },
        { kind: "data", id: "3", data: { name: "", value: 3 } },
      ]}
    />
  );
}

/** Sticky columns, with and without a sticky header. */
export function StickyLayouts() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Sticky columns", children: <StickyColumnsExample /> },
        { label: "Sticky columns and header", children: <StickyColumnsAndHeaderExample /> },
        { label: "Multiple sticky columns", children: <MultipleStickyColumnsExample /> },
      ]}
    />
  );
}

type RowWithTotals = SimpleHeaderAndData<Data> | { kind: "totals"; id: "totals"; data: { value: number | undefined } };

/** Mixed `aiMode` rows, with `GridCellContent.aiMode` on the Name text; Accept flips MobX so the functions re-evaluate without rebuilding `rows`. */
export function AiModeRows() {
  const pending = useMemo(() => observable({ first: true, third: true }), []);
  const rows = useMemo<GridDataRow<Row>[]>(
    () => [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "AI suggested", value: 1 }, aiMode: () => pending.first },
      { kind: "data", id: "2", data: { name: "Normal", value: 2 } },
      { kind: "data", id: "3", data: { name: "Also AI", value: 3 }, aiMode: () => pending.third },
    ],
    [pending],
  );
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }, { row }) => ({
      content: name,
      aiMode: (row.id === "1" && pending.first) || (row.id === "3" && pending.third),
    }),
    w: "200px",
  };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value, w: "200px" };
  return (
    <div css={Css.df.fdc.gap2.$}>
      <div>
        <Button
          label="Accept AI suggestions"
          onClick={() => {
            pending.first = false;
            pending.third = false;
          }}
        />
      </div>
      <GridTable columns={[nameColumn, valueColumn]} rows={rows} />
    </div>
  );
}

export function TruncatingCells() {
  const textCol: GridColumn<Row> = {
    header: "As Text",
    data: ({ name }) => ({ content: name }),
    w: "160px",
  };
  const elCol: GridColumn<Row> = {
    header: "Truncated locally",
    data: ({ name }) => ({
      content: <span css={Css.green800.xsSb.truncate.$}>{name}</span>,
    }),
    w: "160px",
  };
  const buttonCol: GridColumn<Row> = {
    header: "As Button",
    data: ({ name }) => ({ content: name, onClick: action("Name column button clicked") }),
    w: "160px",
  };
  const relativeLinkCol: GridColumn<Row> = {
    header: "As Link",
    data: ({ name }) => ({ content: <span>{name}</span>, onClick: "/relative/url" }),
    w: "160px",
  };
  const externalLinkCol: GridColumn<Row> = {
    header: "As External Link",
    data: ({ name }) => ({ content: <span>{name}</span>, onClick: "http://www.homebound.com" }),
    w: "160px",
  };

  return (
    <GridTable
      columns={[textCol, elCol, buttonCol, relativeLinkCol, externalLinkCol]}
      style={{ rowHeight: "fixed" }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "Tony Stark, Iron Man", value: 1 } },
        { kind: "data", id: "2", data: { name: "Natasha Romanova, Black Widow", value: 2 } },
        { kind: "data", id: "3", data: { name: "Thor Odinson, God of Thunder", value: 3 } },
      ]}
    />
  );
}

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

export function ExpandableColumns() {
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
        hideOnExpand: true,
        expandColumns: [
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
        ],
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

type GroupHeaderRow = { id: "groupHeader"; kind: "groupHeader" };

type GroupedHeaderRow = { id: "header"; kind: "header" };

type GroupedData = {
  kind: "data";
  data: {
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
};

type GroupedRow = GroupHeaderRow | GroupedHeaderRow | GroupedData;

export function GroupedColumns() {
  const rows: GridDataRow<GroupedRow>[] = useMemo(
    () => [
      { kind: "groupHeader", id: "groupHeader", data: {} },
      { kind: "header", id: "header", data: {} },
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
    ],
    [],
  );
  const columns: GridColumn<GroupedRow>[] = useMemo(
    () => [
      selectColumn<GroupedRow>({ sticky: "left" }),
      column<GroupedRow>({
        groupHeader: emptyCell,
        header: "Name",
        data: ({ name }) => name,
        w: "220px",
        sticky: "left",
      }),
      ...groupColumns<GroupedRow>({
        id: "offerings",
        header: "All Product Offerings",
        columns: [
          numericColumn<GroupedRow>({
            id: "offerings-range",
            name: "Range",
            groupHeader: emptyCell,
            header: "Range",
            data: ({ offeringsRange }) => offeringsRange,
            w: "180px",
          }),
          numericColumn<GroupedRow>({
            id: "offerings-average",
            name: "Average",
            groupHeader: emptyCell,
            header: "Average",
            data: ({ offeringsAverage }) => offeringsAverage,
            w: "140px",
          }),
        ],
      }),
      ...groupColumns<GroupedRow>({
        id: "sycamore",
        header: "The Sycamore",
        columns: [
          numericColumn<GroupedRow>({
            id: "sycamore-range",
            name: "Range",
            groupHeader: emptyCell,
            header: "Range",
            data: ({ sycamoreRange }) => sycamoreRange,
            w: "180px",
          }),
          numericColumn<GroupedRow>({
            id: "sycamore-average",
            name: "Average",
            groupHeader: emptyCell,
            header: "Average",
            data: ({ sycamoreAverage }) => sycamoreAverage,
            w: "140px",
          }),
          numericColumn<GroupedRow>({
            id: "sycamore-cost",
            name: "Cost",
            groupHeader: emptyCell,
            header: "Cost",
            data: ({ sycamoreCost }) => sycamoreCost,
            w: "140px",
          }),
        ],
      }),
      ...groupColumns<GroupedRow>({
        id: "magnolia",
        header: "The Magnolia",
        columns: [
          numericColumn<GroupedRow>({
            id: "magnolia-range",
            name: "Range",
            groupHeader: emptyCell,
            header: "Range",
            data: ({ magnoliaRange }) => magnoliaRange,
            w: "180px",
          }),
          numericColumn<GroupedRow>({
            id: "magnolia-average",
            name: "Average",
            groupHeader: emptyCell,
            header: "Average",
            data: ({ magnoliaAverage }) => magnoliaAverage,
            w: "140px",
          }),
          numericColumn<GroupedRow>({
            id: "magnolia-cost",
            name: "Cost",
            groupHeader: emptyCell,
            header: "Cost",
            data: ({ magnoliaCost }) => magnoliaCost,
            w: "140px",
          }),
        ],
      }),
    ],
    [],
  );
  return (
    <div css={Css.p2.$}>
      <GridTable
        columns={columns}
        rows={rows}
        style={{ allWhite: true, bordered: true, columnStriping: Palette.Gray100 }}
      />
    </div>
  );
}

export function ColumnStriping() {
  return <LabeledExamples direction="column" examples={columnStripingExamples()} />;
}

type SimpleExpandableRow = ExpandHeader | Header | { id: string; kind: "data"; data: Data };

function TooltipsExample() {
  const primitiveColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: () => ({
      content: "Expandable header with tooltip",
      tooltip: "Tooltip Text for Expandable Header",
    }),
    header: () => ({
      content: "Primitive value - SortHeader with Tooltip",
      tooltip: "This column demonstrates a tooltip on a cell that renders a primitive value (like a string)",
    }),
    data: ({ name, value }, { expanded }) => ({
      content: expanded ? `Expanded - ${name}` : name,
      tooltip: "Tooltip text for a primitive value",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "300px",
    expandedWidth: "600px",
  };
  const withMarkupColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: () => ({
      content: "Nothing to expand",
      tooltip: "This demonstrates a tooltip on an expandable header cell that is not expandable",
    }),
    header: () => ({
      content: () => <div>Cell with markup</div>,
      tooltip: "This column demonstrates a tooltip on a cell that renders markup",
    }),
    data: ({ name, value }) => ({
      content: () => <div>{name}</div>,
      tooltip: "Cell tooltip for a value wrapped in markup",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    clientSideSort: false,
    w: "220px",
  };
  const buttonColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: () => ({
      content: "As button",
      tooltip: "This column demonstrates a tooltip on a cell that renders a button element",
    }),
    data: ({ value }) => ({
      content: "Trigger console log" + value,
      onClick: () => console.log("clicked!"),
      tooltip: "Cell tooltip for a button cell",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const linkColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: () => ({
      content: "As link",
      tooltip: "This column demonstrates a tooltip on a cell that renders a Link component",
    }),
    data: ({ value }) => ({
      content: "Relative link: /",
      onClick: "/",
      tooltip: "Cell tooltip for a relative link / React Router Link component",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const externalLinkColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: () => ({
      content: "As External link",
      tooltip: "This column demonstrates a tooltip on a cell that renders an anchor element",
    }),
    data: ({ value }) => ({
      content: "homebound.com",
      onClick: "https://www.homebound.com",
      tooltip: "Cell tooltip for an external link",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const truncatedColumn: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: () => ({
      content: "Truncated cells",
      tooltip: "This column demonstrates a tooltip on a cell where the text should truncate",
    }),
    data: ({ name, value }) => ({
      content: name!.repeat(2),
      tooltip: "Tooltip for a truncated cell",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
    clientSideSort: false,
  };

  const primitiveColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: "Expandable header with tooltip",
    header: "Primitive value - SortHeader with Tooltip",
    data: ({ name, value }, { expanded }) => ({
      content: expanded ? `Expanded - ${name}` : name,
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "300px",
    expandedWidth: "600px",
  };
  const withMarkupColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: "Nothing to expand",
    header: () => <div>Cell with markup</div>,
    data: ({ name, value }) => ({
      content: () => <div>{name}</div>,
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    clientSideSort: false,
    w: "220px",
  };
  const buttonColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: "As button",
    data: ({ value }) => ({
      content: "Trigger console log" + value,
      onClick: () => console.log("clicked!"),
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const linkColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: "As link",
    data: ({ value }) => ({
      content: "Relative link: /",
      onClick: "/",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const externalLinkColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: "As External link",
    data: ({ value }) => ({
      content: "homebound.com",
      onClick: "https://www.homebound.com",
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
  };
  const truncatedColumnWoTt: GridColumn<SimpleExpandableRow> = {
    expandableHeader: emptyCell,
    header: "Truncated cells",
    data: ({ name, value }) => ({
      content: name!.repeat(2),
      alignment: value === 1 ? "left" : value === 2 ? "center" : "right",
    }),
    w: "200px",
    clientSideSort: false,
  };

  return (
    <div css={Css.bgGray100.p2.$}>
      <h1 css={Css.xl.fw5.$}>Fixed Row Height</h1>
      <GridTable
        style={{ allWhite: true, rowHeight: "fixed" }}
        columns={[primitiveColumn, withMarkupColumn, buttonColumn, linkColumn, externalLinkColumn, truncatedColumn]}
        sorting={{ on: "client", initial: [buttonColumn.id!, "ASC"] }}
        rows={[
          { kind: "header", id: "header", data: {} },
          { kind: "expandableHeader", id: "expandableHeader", data: {} },
          { kind: "data", id: "1", data: { name: "Tony Stark, Iron Man", value: 1 } },
          { kind: "data", id: "2", data: { name: "Natasha Romanova, Black Widow", value: 2 } },
          { kind: "data", id: "3", data: { name: "Thor Odinson, God of Thunder", value: 3 } },
        ]}
      />
      <h1 css={Css.xl.fw5.mt4.$}>Flexible Row Height</h1>
      <GridTable
        style={{ allWhite: true }}
        columns={[primitiveColumn, withMarkupColumn, buttonColumn, linkColumn, externalLinkColumn, truncatedColumn]}
        sorting={{ on: "client", initial: [buttonColumn.id!, "ASC"] }}
        rows={[
          { kind: "header", id: "header", data: {} },
          { kind: "expandableHeader", id: "expandableHeader", data: {} },
          { kind: "data", id: "1", data: { name: "Tony Stark, Iron Man", value: 1 } },
          { kind: "data", id: "2", data: { name: "Natasha Romanova, Black Widow", value: 2 } },
          { kind: "data", id: "3", data: { name: "Thor Odinson, God of Thunder", value: 3 } },
        ]}
      />
      <h1 css={Css.xl.fw5.mt4.$}>
        Without Tooltips - <span css={Css.md.$}>For visual comparison</span>
      </h1>
      <GridTable
        style={{ allWhite: true }}
        columns={[
          primitiveColumnWoTt,
          withMarkupColumnWoTt,
          buttonColumnWoTt,
          linkColumnWoTt,
          externalLinkColumnWoTt,
          truncatedColumnWoTt,
        ]}
        sorting={{ on: "client", initial: [buttonColumn.id!, "ASC"] }}
        rows={[
          { kind: "header", id: "header", data: {} },
          { kind: "expandableHeader", id: "expandableHeader", data: {} },
          { kind: "data", id: "1", data: { name: "Tony Stark, Iron Man", value: 1 } },
          { kind: "data", id: "2", data: { name: "Natasha Romanova, Black Widow", value: 2 } },
          { kind: "data", id: "3", data: { name: "Thor Odinson, God of Thunder", value: 3 } },
        ]}
      />
    </div>
  );
}

export const DraggableWithInputColumns = newStory(() => {
  const dragColumn = dragHandleColumn<Row2>({});
  const nameCol = column<Row2>({ header: "Name", data: ({ name }) => name });
  const priceCol = numericColumn<Row2>({
    header: "Price",
    data: ({ priceInCents }) => <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" />,
  });
  const actionCol = actionColumn<Row2>({ header: "Action", data: () => <IconButton icon="check" onClick={noop} /> });

  const [rows, setRows] = useState<GridDataRow<Row2>[]>([
    simpleHeader,
    {
      kind: "data",
      id: "1",
      data: { name: "Foo", role: "Manager", date: "11/29/85", priceInCents: 113_00 },
      draggable: true,
    },
    {
      kind: "data",
      id: "2",
      data: { name: "Bar", role: "VP", date: "01/29/86", priceInCents: 1_524_99 },
      draggable: true,
    },
    {
      kind: "data",
      id: "3",
      data: { name: "Biz", role: "Engineer", date: "11/08/18", priceInCents: 80_65 },
      draggable: true,
    },
    {
      kind: "data",
      id: "4",
      data: { name: "Baz", role: "Contractor", date: "04/21/21", priceInCents: 12_365_00 },
      draggable: true,
    },
  ]);

  return (
    <GridTable<Row2>
      columns={[dragColumn, nameCol, priceCol, actionCol]}
      rows={rows}
      onRowDrop={(draggedRow, droppedRow, indexOffset) => {
        const tempRows = [...rows];
        // remove dragged row
        const draggedRowIndex = tempRows.findIndex((r) => r.id === draggedRow.id);
        const reorderRow = tempRows.splice(draggedRowIndex, 1)[0];

        const droppedRowIndex = tempRows.findIndex((r) => r.id === droppedRow.id);

        // insert it at the dropped row index
        setRows([...insertAtIndex(tempRows, reorderRow, droppedRowIndex + indexOffset)]);
      }}
    />
  );
}, {});

export function MinColumnWidths() {
  const nameColumn: GridColumn<Row> = {
    header: "Name",
    data: ({ name }) => ({
      content: name === "group" ? "Col-spans across all!" : `Width: 2fr; Min-width: 300px`,
      colspan: name === "group" ? 3 : 1,
    }),
    w: 2,
    mw: "300px",
  };
  const valueColumn: GridColumn<Row> = {
    id: "value",
    header: "Value",
    data: ({ value }) => `Width: 1fr; Min-width: 200px`,
    w: 1,
    mw: "200px",
  };
  const actionColumn: GridColumn<Row> = {
    header: "Action",
    data: () => `Width: 1fr; Min-width: 150px`,
    w: 1,
    mw: "150px",
  };
  return (
    <div css={Css.mx2.$}>
      <GridTable
        columns={[nameColumn, valueColumn, actionColumn]}
        style={{ bordered: true, allWhite: true }}
        rows={[
          simpleHeader,
          { kind: "data", id: "group", data: { name: "group", value: 0 } },
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "B", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
      />
    </div>
  );
}

enum EditableRowStatus {
  Foo = "Foo",
  Bar = "Bar",
}

type EditableRowData = {
  kind: "data";
  id: string;
  data: { id: string; name: string; status: EditableRowStatus; value: number; date?: PlainDate };
};

type EditableRow = EditableRowData | HeaderRow;

export function HighlightFields() {
  const [rows, setRows] = useState<GridDataRow<EditableRow>[]>([
    simpleHeader,
    {
      kind: "data" as const,
      id: "1",
      data: { id: "1", name: "Tony Stark", status: EditableRowStatus.Foo, value: 1, date: jan1 },
    },
    {
      kind: "data" as const,
      id: "2",
      data: { id: "2", name: "Natasha Romanova", status: EditableRowStatus.Foo, value: 2, date: jan2 },
    },
    {
      kind: "data" as const,
      id: "3",
      data: { id: "3", name: "Thor Odinson", status: EditableRowStatus.Bar, value: 3, date: jan29 },
    },
  ]);

  const setRow = useCallback((rowId: string, field: keyof EditableRowData["data"], value: any) => {
    setRows((rows) =>
      rows.map((row) =>
        row.kind === "data" && row.id === rowId ? { ...row, data: { ...row.data, [field]: value } } : row,
      ),
    );
  }, []);

  const nameColumn: GridColumn<EditableRow> = {
    header: "Name",
    data: ({ name }) => name,
  };

  const selectColumn: GridColumn<EditableRow> = {
    header: "Status",
    data: (row) => ({
      content: (
        <SelectField
          label=""
          options={Object.values(EditableRowStatus).map((status) => ({ label: status, code: status }))}
          value={row.status}
          onSelect={(status) => setRow(row.id, "status", status)}
        />
      ),
    }),
    w: "120px",
  };

  const date1Column: GridColumn<EditableRow> = {
    header: "Date",
    data: (row) => ({
      content: (
        <DateField
          label=""
          value={row.date}
          onChange={(date: PlainDate | undefined) => setRow(row.id, "date", date)}
          hideCalendarIcon
          format="medium"
        />
      ),
    }),
    w: "120px",
  };

  const date2Column: GridColumn<EditableRow> = {
    header: "Date",
    data: (row) => ({
      content: (
        <DateField
          label=""
          value={row.date}
          onChange={(date: PlainDate | undefined) => setRow(row.id, "date", date)}
          hideCalendarIcon
          format="medium"
        />
      ),
    }),
    w: "120px",
  };

  return (
    <div css={Css.m2.$}>
      <GridTable columns={[nameColumn, selectColumn, date1Column, date2Column]} rows={rows} />
    </div>
  );
}

type MultipleStickyRow = SimpleHeaderAndData<{
  colA: string;
  colB: string;
  colC: string;
  colD: string;
  colE: string;
  colF: string;
  colG: string;
  colH: string;
  colI: string;
}>;

/** On phone-width viewports sticky columns scroll away with the rest of the row. */
export const StickyColumnsOnMobile = newStory(
  () => {
    const columns: GridColumn<MultipleStickyRow>[] = [
      column<MultipleStickyRow>({ header: "Sticky left", data: (d) => d.colA, w: "120px", sticky: "left" }),
      column<MultipleStickyRow>({ header: "Column B", data: (d) => d.colB, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column C", data: (d) => d.colC, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column D", data: (d) => d.colD, w: "150px" }),
      column<MultipleStickyRow>({ header: "Sticky right", data: (d) => d.colI, w: "120px", sticky: "right" }),
    ];
    const data = {
      colA: "AAA",
      colB: "BBB",
      colC: "CCC",
      colD: "DDD",
      colE: "",
      colF: "",
      colG: "",
      colH: "",
      colI: "III",
    };
    const rows: GridDataRow<MultipleStickyRow>[] = [simpleHeader, { kind: "data", id: "1", data }];
    return (
      <div data-testid="scroller" css={Css.w100.add("overflow", "auto").$}>
        <GridTable columns={columns} rows={rows} />
      </div>
    );
  },
  {
    parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } },
    play: async ({ canvasElement }) => {
      // Scroll mid-row: desktop keeps both sticky columns in view, mobile lets them scroll away.
      canvasElement.querySelector("[data-testid=scroller]")?.scrollTo({ left: 150 });
    },
  },
);

export function CardView() {
  const columns: GridColumn<PlanCardRow>[] = [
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
      data: ({ beds }) => ({ content: beds, value: beds, cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }) }),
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
  ];

  const rows: GridDataRow<PlanCardRow>[] = [
    simpleHeader,
    ...createPlanCardRows(),
    {
      kind: "data",
      id: "1",
      imgSrc: "plan-exterior.png",
      data: {
        offeringName: "The Prescott",
        planCode: "SFH-101",
        version: "v1.0",
        sqft: "2,400",
        beds: "4",
        baths: "3",
        elevations: "2",
        width: "52",
        depth: "68",
        bidOut: 40,
        status: "In Progress",
      },
    },
    {
      kind: "data",
      id: "2",
      imgSrc: "plan-exterior.png",
      data: {
        offeringName: "The Rosalind",
        planCode: "SFH-102",
        version: "v1.2",
        sqft: "3,100",
        beds: "5",
        baths: "4",
        elevations: "3",
        width: "58",
        depth: "72",
        bidOut: 15,
        status: "Planning",
      },
    },
    {
      kind: "data",
      id: "3",
      imgSrc: "plan-exterior.png",
      data: {
        offeringName: "The Winslow",
        planCode: "TH-103",
        version: "v2.0",
        sqft: "1,850",
        beds: "3",
        baths: "2",
        elevations: "2",
        width: "44",
        depth: "60",
        bidOut: 100,
        status: "Complete",
      },
    },
  ];

  return (
    <div css={Css.df.fdc.vh100.$}>
      <div css={Css.fg1.$}>
        <GridTable as="card" columns={columns} rows={rows} />
      </div>
    </div>
  );
}

type PlanProgramData = {
  code: string;
  name: string;
  version: string;
  status: string;
  /** Set when the AI renamed the plan; struck through before `name`. */
  originalName?: string;
  // Program values are `ReactNode` so any of them can carry a `ProposedValue` instead of a plain string.
  sqft: ReactNode;
  beds: ReactNode;
  baths: ReactNode;
  elevations: ReactNode;
  width: ReactNode;
  depth: ReactNode;
  bidOut: number;
};

type PlanProgramRow = SimpleHeaderAndData<PlanProgramData>;

export function CardViewAiStates() {
  const columns: GridColumn<PlanProgramRow>[] = [
    {
      header: "Plan Code",
      data: ({ code }) => ({
        content: code,
        cardSlot: cardLeftEyebrowSlot(code),
      }),
    },
    {
      header: "Offering Name",
      data: ({ name, originalName }) => ({
        content: name,
        cardSlot: cardTitleSlot(originalName ? { original: originalName, proposed: name } : name),
      }),
    },
    { header: "Version", data: ({ version }) => ({ content: version, cardSlot: cardBadgeSlot(version) }) },
    {
      header: "Sqft",
      data: ({ sqft }) => ({ content: sqft, cardSlot: cardDataBlockSlot({ label: "Sqft", value: sqft }) }),
    },
    {
      header: "Beds",
      data: ({ beds }) => ({ content: beds, cardSlot: cardDataBlockSlot({ label: "Beds", value: beds }) }),
    },
    {
      header: "Baths",
      data: ({ baths }) => ({ content: baths, cardSlot: cardDataBlockSlot({ label: "Baths", value: baths }) }),
    },
    {
      header: "Elevations",
      data: ({ elevations }) => ({
        content: elevations,
        cardSlot: cardDataBlockSlot({ label: "Elevations", value: elevations }),
      }),
    },
    {
      header: "Width",
      data: ({ width }) => ({ content: width, cardSlot: cardDataBlockSlot({ label: "Width", value: width }) }),
    },
    {
      header: "Depth",
      data: ({ depth }) => ({ content: depth, cardSlot: cardDataBlockSlot({ label: "Depth", value: depth }) }),
    },
    { header: "Bid out", data: ({ bidOut }) => ({ content: bidOut, cardSlot: cardProgressSlot(bidOut) }) },
    { header: "Status", data: ({ status }) => ({ content: status, cardSlot: planStatusCardSlot(status) }) },
  ];

  const rows: GridDataRow<PlanProgramRow>[] = [
    simpleHeader,
    {
      kind: "data",
      id: "e1",
      imgSrc: "plan-exterior.png",
      data: {
        code: "002",
        name: "H1 - A - Janes Cottage",
        version: "v4",
        status: "Active",
        sqft: "2,400",
        beds: "4",
        baths: "3",
        elevations: "2",
        width: "52",
        depth: "68",
        bidOut: 72,
      },
    },
    {
      kind: "data",
      id: "e2",
      imgSrc: "plan-exterior.png",
      aiMode: true,
      data: {
        code: "002",
        name: "E1 - C - Spanish",
        originalName: "E1 - C - Craftsman",
        version: "v5",
        status: "In Progress",
        sqft: aiProposal("2,650", "2,400"),
        beds: aiProposal("5", "4"),
        baths: aiProposal("3.5", "3"),
        elevations: aiProposal("3", "2"),
        width: aiProposal("54", "52"),
        depth: aiProposal("70.5", "68"),
        bidOut: 69,
      },
    },
    {
      kind: "data",
      id: "e3",
      imgSrc: "plan-exterior.png",
      // A second touched plan, so the grid shows how a run of AI cards reads together.
      aiMode: true,
      data: {
        code: "004",
        name: "E2 - A - Farmhouse",
        version: "v2",
        status: "In Progress",
        sqft: aiProposal("3,180", "3,050"),
        beds: aiProposal("4", "3"),
        baths: aiProposal("3", "2.5"),
        elevations: aiProposal("2", "1"),
        width: aiProposal("48", "46"),
        depth: aiProposal("64.5", "62"),
        bidOut: 24,
      },
    },
    {
      kind: "data",
      id: "e4",
      imgSrc: "plan-exterior.png",
      // A plan the AI invented outright, so every value is a proposal with nothing to strike through.
      aiMode: true,
      data: {
        code: "002",
        name: "I1 - B - Spanish",
        version: "v1",
        status: "Draft",
        sqft: aiProposal("3,100"),
        beds: aiProposal("5"),
        baths: aiProposal("4"),
        elevations: aiProposal("3"),
        width: aiProposal("58"),
        depth: aiProposal("72"),
        bidOut: 41,
      },
    },
  ];

  return (
    <div css={Css.df.fdc.vh100.$}>
      <div css={Css.fg1.$}>
        <GridTable as="card" columns={columns} rows={rows} />
      </div>
    </div>
  );
}

/** A program value the AI proposed, striking through `original` when the plan had one on record. */
function aiProposal(proposed: string, original?: string) {
  return <ProposedValue original={original} proposed={proposed} />;
}

type StripeRow =
  | { kind: "groupHeader"; id: string; data: Record<string, never> }
  | { kind: "header"; id: string; data: Record<string, never> }
  | { kind: "data"; id: string; data: { name: string } };

function columnStripingExamples(): LabeledExample[] {
  return [
    {
      label: "Columns",
      children: (
        <StripeTable
          columns={[
            stripeColumn("name", "Name", "Add Bedroom"),
            // This column would take the stripe, but an explicit column background wins.
            stripeColumn("value", "Value (color override)", "$30,753", { bgColor: Palette.Blue100 }),
            stripeColumn("project", "Project", "Sycamore"),
            stripeColumn("status", "Status", "Active"),
            stripeColumn("notes", "Notes", "Ready"),
          ]}
        />
      ),
    },
    {
      label: "Leading group",
      children: <StripeTable grouped columns={stripeGroups()} />,
    },
    {
      label: "Column before the first group",
      children: (
        <StripeTable
          grouped
          columns={[
            stripeColumn("name", "Name", "Add Bedroom"),
            ...stripeGroup("offerings", "Offerings"),
            ...stripeGroup("sycamore", "Sycamore"),
            ...stripeGroup("magnolia", "Magnolia"),
          ]}
        />
      ),
    },
    {
      label: "Select, collapse, and gutters before a group",
      children: (
        <StripeTable
          grouped
          columnGutter
          columns={[collapseColumn<StripeRow>(), selectColumn<StripeRow>(), ...stripeGroups()]}
        />
      ),
    },
    {
      label: "Content column after select and gutters",
      children: (
        <StripeTable
          grouped
          columnGutter
          columns={[
            collapseColumn<StripeRow>(),
            selectColumn<StripeRow>(),
            stripeColumn("name", "Name", "Add Bedroom"),
            ...stripeGroups(),
          ]}
        />
      ),
    },
  ];
}

function StripeTable(props: { columns: GridColumn<StripeRow>[]; grouped?: boolean; columnGutter?: boolean }) {
  const rows: GridDataRow<StripeRow>[] = [
    ...(props.grouped ? [{ kind: "groupHeader" as const, id: "groupHeader", data: {} }] : []),
    { kind: "header" as const, id: "header", data: {} },
    { kind: "data" as const, id: "1", data: { name: "Add Bedroom" } },
  ];
  return (
    <GridTable
      columns={props.columns}
      rows={rows}
      columnGutter={props.columnGutter}
      style={{ allWhite: true, bordered: true, columnStriping: Palette.Gray100 }}
    />
  );
}

function stripeColumn(
  id: string,
  header: string,
  value: string,
  extra?: Pick<GridColumn<StripeRow>, "bgColor">,
): GridColumn<StripeRow> {
  return column({ id, header, groupHeader: emptyCell, data: () => value, w: "140px", ...extra });
}

function stripeGroups(): GridColumn<StripeRow>[] {
  return [
    ...stripeGroup("offerings", "Offerings"),
    ...stripeGroup("sycamore", "Sycamore"),
    ...stripeGroup("magnolia", "Magnolia"),
  ];
}

function stripeGroup(id: string, header: string): GridColumn<StripeRow>[] {
  return groupColumns({
    id,
    header,
    columns: [
      { id: `${id}-range`, name: "Range", header: "Range", data: () => "$24,203", w: "120px" },
      { id: `${id}-average`, name: "Average", header: "Average", data: () => "$30,753", w: "120px" },
    ],
  });
}

function HoveringExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  const rowStyles: RowStyles<Row> = {
    data: { cellCss: (row) => (row.data.value === 3 ? Css.bgRed300.$ : {}) },
    header: {},
  };
  return (
    <GridTable<Row>
      columns={[nameColumn, valueColumn, actionColumn]}
      rowStyles={rowStyles}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 }, onClick: "http://homebound.com" },
        { kind: "data", id: "2", data: { name: "b", value: 2 }, onClick: "http://homebound.com" },
        { kind: "data", id: "3", data: { name: "a", value: 3 }, onClick: "http://homebound.com" },
      ]}
    />
  );
}

function ActiveCellExample() {
  const nameColumn: GridColumn<Row> = { id: "name", header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { id: "value", header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { id: "actions", header: "Action", data: () => <div>Actions</div> };
  const api = useGridTableApi<Row>();
  return (
    <GridTable<Row>
      api={api}
      columns={[nameColumn, valueColumn, actionColumn]}
      activeCellId={"data_1_value"}
      style={{ cellHighlight: true }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 }, onClick: () => api.setActiveRowId("data_1") },
        { kind: "data", id: "2", data: { name: "b", value: 2 }, onClick: () => api.setActiveRowId("data_2") },
        { kind: "data", id: "3", data: { name: "a", value: 3 }, onClick: () => api.setActiveRowId("data_3") },
      ]}
    />
  );
}

function EmptyStateExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  return (
    <div css={Css.wPx(500).$}>
      <GridTable
        columns={[nameColumn, valueColumn]}
        style={{ bordered: true, allWhite: true }}
        rows={[simpleHeader]}
        emptyState={{ title: "No product offerings found" }}
      />
    </div>
  );
}

function EmptyStateWithActionsExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  return (
    <div css={Css.wPx(500).$}>
      <GridTable
        columns={[nameColumn, valueColumn]}
        style={{ bordered: true, allWhite: true }}
        rows={[simpleHeader]}
        emptyState={{
          title: "No product offerings found",
          description: "Try adjusting your search or filters.",
          actions: <Button label="Clear Filters" variant="tertiary" onClick={noop} />,
        }}
      />
    </div>
  );
}

function StyleDefaultExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  return (
    <GridTable<Row>
      columns={[nameColumn, valueColumn, actionColumn]}
      style={defaultStyle}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
    />
  );
}

function StyleCondensedExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  return (
    <GridTable<Row>
      columns={[nameColumn, valueColumn, actionColumn]}
      style={condensedStyle}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
    />
  );
}

function StyleCondensedWithNoPaddingExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  // Use a green background to show the 1st column is flush left
  return (
    <div css={Css.bgGreen100.$}>
      <GridTable<Row>
        columns={[nameColumn, valueColumn, actionColumn]}
        style={{
          ...condensedStyle,
          headerCellCss: Css.smSb.$,
          firstCellCss: Css.pl0.$,
        }}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "b", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
      />
    </div>
  );
}

function ColumnBordersExample() {
  const codeColumn: GridColumn<Row> = { header: "Code", data: ({ name }) => name, w: "160px", border: "right" };
  const qtyColumn: GridColumn<Row> = { header: "Qty", data: ({ value }) => value, align: "right" };
  const extendedQtyColumn: GridColumn<Row> = {
    header: "Extended Qty",
    data: ({ value }) => (value ?? 0) * 10,
    align: "right",
  };
  const notesColumn: GridColumn<Row> = { header: "Notes", data: ({ value }) => `Value ${value}`, border: "left" };
  return (
    <GridTable<Row>
      columns={[codeColumn, qtyColumn, extendedQtyColumn, notesColumn]}
      style={{ ...defaultStyle, borderStyle: Css.bcGray400.pl2.pr2.$ }}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "AAA", value: 2 } },
        { kind: "data", id: "2", data: { name: "BBB", value: 4 } },
        { kind: "data", id: "3", data: { name: "CCC", value: 8 } },
      ]}
    />
  );
}

function StyleCondensedWithNoRowsFallbackExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };
  return (
    <GridTable<Row>
      columns={[nameColumn, valueColumn, actionColumn]}
      style={condensedStyle}
      fallbackMessage="There were no rows"
      rows={[]}
    />
  );
}

function StyleCardExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name, w: 1 };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value, w: 1 };
  const actionColumn: GridColumn<Row> = { header: "", data: () => <Icon icon="star" />, w: "56px" };
  return (
    <div css={Css.wPx(550).$}>
      <GridTable<Row>
        columns={[nameColumn, valueColumn, actionColumn]}
        style={cardStyle}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "b", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
      />
    </div>
  );
}

function LeveledStyleCardExample() {
  const rowsWithHeader: GridDataRow<GridTableNestedRow>[] = [simpleHeader, ...createNestedRows(1)];
  const nameColumn: GridColumn<GridTableNestedRow> = {
    header: () => "Name",
    parent: (row) => row.name,
    child: (row) => row.name,
    grandChild: (row) => row.name,
    add: () => "Add",
  };
  const valueColumn: GridColumn<GridTableNestedRow> = {
    header: () => "Value",
    parent: (row) => row.name,
    child: (row) => row.name,
    grandChild: (row) => row.name,
    add: () => "Add",
    w: "200px",
  };
  return (
    <div css={Css.wPx(550).$}>
      <GridTable
        style={cardStyle}
        columns={[collapseColumn<GridTableNestedRow>(), selectColumn<GridTableNestedRow>(), nameColumn, valueColumn]}
        rows={rowsWithHeader}
      />
    </div>
  );
}

function StyleCardWithOneColumnExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  return (
    <GridTable<Row>
      columns={[nameColumn]}
      style={cardStyle}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
    />
  );
}

function AsTableExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };

  return (
    <GridTable
      as="table"
      columns={[nameColumn, valueColumn, actionColumn]}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
    />
  );
}

function AsTableWithCustomStylesExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name, w: "75px", align: "right" };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value };
  const actionColumn: GridColumn<Row> = { header: "Action", data: () => <div>Actions</div> };

  return (
    <GridTable
      as="table"
      columns={[nameColumn, valueColumn, actionColumn]}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "c", value: 1 } },
        { kind: "data", id: "2", data: { name: "b", value: 2 } },
        { kind: "data", id: "3", data: { name: "a", value: 3 } },
      ]}
      rowStyles={{
        header: { cellCss: Css.p1.$ },
        data: {},
      }}
    />
  );
}

function WrappedHeadersExample() {
  const leftAlignedColumn = column<Row2>({
    header: "Left aligned column header",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
    w: "150px",
  });
  const rightAlignedColumn = numericColumn<Row2>({
    header: "Right aligned column header",
    data: ({ priceInCents }) => ({
      content: <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" readOnly />,
      sortValue: priceInCents,
    }),
    w: "150px",
  });
  const centerAlignedColumn = actionColumn<Row2>({
    header: "Center aligned column header",
    data: ({ role }) => role,
    w: "150px",
  });

  return (
    <GridTable<Row2>
      columns={[leftAlignedColumn, rightAlignedColumn, centerAlignedColumn]}
      sorting={{ on: "client", initial: undefined }}
      style={condensedStyle}
      rows={[
        simpleHeader,
        { kind: "data", id: "1", data: { name: "Foo", role: "Manager", date: "11/29/85", priceInCents: 113_00 } },
        { kind: "data", id: "2", data: { name: "Bar", role: "VP", date: "01/29/86", priceInCents: 1_524_99 } },
        { kind: "data", id: "3", data: { name: "Biz", role: "Engineer", date: "11/08/18", priceInCents: 80_65 } },
        {
          kind: "data",
          id: "4",
          data: { name: "Baz", role: "Contractor", date: "04/21/21", priceInCents: 12_365_00 },
        },
      ]}
    />
  );
}

function WrappedCellsExample() {
  const leftAlignedColumn = column<Row2>({
    header: "Basic field header",
    data: ({ name }) => ({ content: <div>{name}</div>, sortValue: name }),
    w: "150px",
  });
  const centerAlignedColumn = actionColumn<Row2>({
    header: "Readonly select field header",
    data: ({ role }) => (
      <SelectField label="role" value={role} onSelect={noop} options={[{ id: role, name: role }]} readOnly />
    ),
    w: "150px",
  });

  return (
    <GridTable<Row2>
      columns={[leftAlignedColumn, centerAlignedColumn]}
      sorting={{ on: "client", initial: undefined }}
      style={{ rowHeight: "flexible" }}
      rows={[
        simpleHeader,
        {
          kind: "data",
          id: "1",
          data: {
            name: "Very long long name here",
            role: "Something you can wrap",
            date: "11/29/85",
            priceInCents: 113_00,
          },
        },
        {
          kind: "data",
          id: "3",
          data: {
            name: "Another very long long name here",
            role: "A very long text herea very long text here",
            date: "11/08/18",
            priceInCents: 80_65,
          },
        },
      ]}
    />
  );
}

function StickyColumnsExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name, w: "200px" };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value, w: "200px" };
  const actionColumn: GridColumn<Row> = { header: "Actions", data: "Actions", w: "200px" };
  return (
    <div>
      <h1 css={Css.lg.$}>First column sticky left</h1>
      <div css={Css.wPx(500).oa.$}>
        <GridTable
          columns={[{ ...nameColumn, sticky: "left" }, valueColumn, actionColumn]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 1 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
          ]}
        />
      </div>

      <h1 css={Css.lg.mt3.$}>Last column sticky right</h1>
      <div css={Css.wPx(500).oa.$}>
        <GridTable
          columns={[nameColumn, valueColumn, { ...actionColumn, sticky: "right" }]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 1 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
          ]}
        />
      </div>

      <h1 css={Css.lg.mt3.$}>Center column sticky left</h1>
      <div css={Css.wPx(500).oa.$}>
        <GridTable
          columns={[nameColumn, { ...valueColumn, sticky: "left" }, actionColumn]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 1 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
          ]}
        />
      </div>

      <h1 css={Css.lg.mt3.$}>Center column sticky right</h1>
      <div css={Css.wPx(500).oa.$}>
        <GridTable
          columns={[nameColumn, { ...valueColumn, sticky: "right" }, actionColumn]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 1 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
          ]}
        />
      </div>

      <h1 css={Css.lg.mt3.$}>Last column non-header cells sticky</h1>
      <div css={Css.wPx(500).oa.$}>
        <GridTable
          columns={[
            nameColumn,
            valueColumn,
            {
              header: "Actions (not sticky)",
              data: () => ({ content: "Actions (sticky)", sticky: "right" as const }),
              w: "200px",
            },
          ]}
          rows={[
            simpleHeader,
            { kind: "data", id: "1", data: { name: "a", value: 1 } },
            { kind: "data", id: "2", data: { name: "b", value: 2 } },
          ]}
        />
      </div>
    </div>
  );
}

function StickyColumnsAndHeaderExample() {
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
  const scrollWrap = useRef<HTMLDivElement>(null);

  // Scroll wrapping element's x & y coordinates to demonstrate proper z-indices for sticky header and columns.
  useEffect(() => {
    // GridTable's rows have their own useEffect, so use a setTimeout to
    // run after its useEffect has completed.
    setTimeout(() => {
      if (scrollWrap.current) {
        scrollWrap.current.scroll(45, 100);
      }
    }, 1);
  }, []);

  return (
    <div ref={scrollWrap} css={Css.sqPx(500).oa.$}>
      <GridTable
        columns={[
          nameColumn,
          valueColumn,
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
      />
    </div>
  );
}

function ActiveRowExample() {
  const nameColumn: GridColumn<Row> = { header: "Name", data: ({ name }) => name, w: "200px" };
  const valueColumn: GridColumn<Row> = { header: "Value", data: ({ value }) => value, w: "200px" };
  const actionColumn: GridColumn<Row> = { header: "Actions", data: "Actions", w: "200px" };
  const api = useGridTableApi<Row>();
  const rows = useMemo(
    () => [
      simpleHeader,
      { kind: "data" as const, id: "1", data: { name: "a", value: 1 }, onClick: () => api.setActiveRowId("data_1") },
      { kind: "data" as const, id: "2", data: { name: "b", value: 2 }, onClick: () => api.setActiveRowId("data_2") },
      { kind: "data" as const, id: "3", data: { name: "c", value: 3 }, onClick: () => api.setActiveRowId("data_3") },
    ],
    [api],
  );
  // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const columns = useMemo(() => [nameColumn, valueColumn, actionColumn], []);
  return <GridTable api={api} columns={columns} activeRowId="data_2" rows={rows} />;
}

/** 100px columns: the label stays readable beside the tooltip and sort or expand icon. */
function TightColumnHeadersExample() {
  type ExpandHeaderRow = { kind: "expandableHeader"; id: string; data: Record<string, never> };
  type HeaderRow = { kind: "header"; id: string; data: Record<string, never> };
  type ExpandDataRow = { kind: "data"; id: string; data: { trade: string; priority: string } };
  type ExpandRow = ExpandHeaderRow | HeaderRow | ExpandDataRow;
  return (
    <div css={Css.df.fdc.gap4.p2.$}>
      <GridTable
        columns={[
          {
            id: "subcontractor",
            header: () => ({ content: "Subcontractor", tooltip: "Trade partner" }),
            data: ({ name }) => name,
            w: "100px",
          },
          { id: "scope", header: "Scope", data: () => "Framing", w: "160px" },
        ]}
        sorting={{ on: "client" }}
        rows={[simpleHeader, { kind: "data", id: "1", data: { name: "Apex", value: 1 } }]}
      />
      <GridTable<ExpandRow>
        as="div"
        columns={[
          column<ExpandRow>({
            id: "trade",
            expandableHeader: () => ({ content: "Subcontractor", tooltip: "Trade partner" }),
            header: "Trade",
            data: ({ trade }) => trade,
            w: "100px",
            expandColumns: [
              column<ExpandRow>({
                expandableHeader: emptyCell,
                header: "Detail",
                data: () => "More",
                w: "120px",
              }),
            ],
          }),
          column<ExpandRow>({
            expandableHeader: () => ({ content: "Priority", tooltip: "Sort order" }),
            header: "Priority",
            data: ({ priority }) => priority,
            w: "100px",
          }),
        ]}
        rows={[
          { kind: "header", id: "header", data: {} },
          { kind: "expandableHeader", id: "expandableHeader", data: {} },
          { kind: "data", id: "1", data: { trade: "Apex", priority: "High" } },
        ]}
      />
    </div>
  );
}

function HeadersExample() {
  function makeColumn(
    header: string | (() => JSX.Element),
    clientSideSort: boolean = true,
    align: GridCellAlignment = "left",
  ) {
    return column<Row>({ header, data: ({ value }) => value, w: "172px", clientSideSort, align });
  }
  const columns = [
    makeColumn("Sortable"),
    makeColumn("Sortable With multiple lines of text. ".repeat(2)),
    makeColumn("Sortable aligned right", true, "right"),
    makeColumn("Sortable aligned right With multiple lines of text. ".repeat(2), true, "right"),
    makeColumn("Not Sortable", false),
    makeColumn("Not Sortable with multiple lines of text. ".repeat(2), false),
    makeColumn(() => <span>With Markup</span>),
    makeColumn(() => (
      <span css={Css.lineClamp2.$}>{`With Markup and multiple lines of that will also truncate`.repeat(2)}</span>
    )),
  ];
  return (
    <div css={Css.p2.$}>
      <h1 css={Css.xl.fw5.$}>Default Style</h1>
      <GridTable
        columns={columns}
        style={{}}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "B", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
        sorting={{ on: "client" }}
      />
      <h1 css={Css.xl.fw5.mt4.$}>
        <pre>rowHeight: fixed</pre>
      </h1>
      <GridTable
        columns={columns}
        style={{ rowHeight: "fixed" }}
        rows={[
          simpleHeader,
          { kind: "data", id: "1", data: { name: "c", value: 1 } },
          { kind: "data", id: "2", data: { name: "B", value: 2 } },
          { kind: "data", id: "3", data: { name: "a", value: 3 } },
        ]}
        sorting={{ on: "client" }}
      />
    </div>
  );
}

function MultipleStickyColumnsExample() {
  const colData = useMemo(
    () => ({
      colA: "AAA AAA AAA",
      colB: "BBB BBB BBB",
      colC: "CCC CCC CCC",
      colD: "DDD DDD DDD",
      colE: "EEE EEE EEE",
      colF: "FFF FFF FFF",
      colG: "GGG GGG GGG",
      colH: "HHH HHH HHH",
      colI: "III III III",
    }),
    [],
  );
  const rows: GridDataRow<MultipleStickyRow>[] = useMemo(
    () => [
      simpleHeader,
      { kind: "data" as const, id: "1", data: colData },
      { kind: "data" as const, id: "2", data: colData },
      { kind: "data" as const, id: "3", data: colData },
    ],
    [colData],
  );

  const columns: GridColumn<MultipleStickyRow>[] = useMemo(
    () => [
      column<MultipleStickyRow>({ header: "Column A", data: (d) => d.colA, w: "100px", sticky: "left" }),
      column<MultipleStickyRow>({ header: "Column B", data: (d) => d.colB, w: "100px", sticky: "left" }),
      column<MultipleStickyRow>({ header: "Column C", data: (d) => d.colC, w: "100px", sticky: "left" }),
      column<MultipleStickyRow>({ header: "Column D", data: (d) => d.colD, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column E", data: (d) => d.colE, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column F", data: (d) => d.colF, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column G", data: (d) => d.colG, w: "150px" }),
      column<MultipleStickyRow>({ header: "Column H", data: (d) => d.colH, w: "100px", sticky: "right" }),
      column<MultipleStickyRow>({ header: "Column I", data: (d) => d.colI, w: "100px", sticky: "right" }),
    ],
    [],
  );

  return (
    <div css={Css.m2.wPx(800).add("overflow", "auto").$}>
      <GridTable columns={columns} rows={rows} />
    </div>
  );
}
