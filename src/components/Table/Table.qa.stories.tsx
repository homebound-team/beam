import { type ObjectConfig, type ObjectState, required, useFormStates } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { camelCase } from "change-case";
import { type ReactNode, useMemo, useState } from "react";
import { Button } from "src";
import { DeprecatedChips } from "src/components/DeprecatedChips";
import { Icon } from "src/components/Icon";
import { fieldCell, type GridCellContent } from "src/components/Table/components/cell";
import { dateCell } from "src/components/Table/components/cells/dateCell";
import { avatarCell, lockupCell } from "src/components/Table/components/cells/imageCells";
import { numberCell, percentCell, priceCell } from "src/components/Table/components/cells/numberCell";
import { progressCell } from "src/components/Table/components/cells/progressCell";
import { tagsCell } from "src/components/Table/components/cells/tagsCell";
import { textCell } from "src/components/Table/components/cells/textCell";
import { EditColumnsButton } from "src/components/Table/components/EditColumnsButton";
import type { GridDataRow } from "src/components/Table/components/Row";
import { type GridSortConfig, GridTable, type GridTableProps } from "src/components/Table/GridTable";
import { useGridTableApi } from "src/components/Table/GridTableApi";
import { TableActions } from "src/components/Table/TableActions";
import { getTableStyles, type GridStyleDef } from "src/components/Table/TableStyles";
import type { GridColumn, Kinded } from "src/components/Table/types";
import {
  collapseColumn,
  column,
  dateColumn,
  fieldColumn,
  numericColumn,
  selectColumn,
} from "src/components/Table/utils/columns";
import { simpleHeader, type SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { emptyCell } from "src/components/Table/utils/utils";
import { Tag } from "src/components/Tag";
import { Css, Palette, type Properties } from "src/Css";
import { BoundDateField } from "src/forms/BoundDateField";
import { BoundMenuMultiSelectField } from "src/forms/BoundMenuMultiSelectField";
import { BoundMenuSelectField } from "src/forms/BoundMenuSelectField";
import { BoundMultiSelectField } from "src/forms/BoundMultiSelectField";
import { BoundNumberField } from "src/forms/BoundNumberField";
import { BoundSelectField } from "src/forms/BoundSelectField";
import { BoundTextAreaField } from "src/forms/BoundTextAreaField";
import { BoundTextField } from "src/forms/BoundTextField";
import { type AuthorInput, jan1, jan10, jan2, jan29 } from "src/forms/formStateDomain";
import { useComputed } from "src/hooks/useComputed";
import { MenuSelectField } from "src/inputs/MenuSelectField/MenuSelectField";
import { NumberField } from "src/inputs/NumberField";
import { SelectField } from "src/inputs/SelectField";
import { TextField } from "src/inputs/TextField";
import type { HasIdAndName } from "src/types";
import { noop } from "src/utils/helpers";
import { withRouter, zeroTo } from "src/utils/sb";
import { action } from "storybook/actions";
import { Temporal } from "temporal-polyfill";

type TableStoryProps = {
  nestingDepth?: number;
  // Applies Group row styles
  grouped?: boolean;
  bordered?: GridStyleDef["bordered"];
  allWhite?: boolean;
  rowHover?: boolean;
  rowHeight?: "fixed" | "flexible";
  displayAs?: "default" | "virtual" | "table";
  totals?: boolean;
  expandable?: boolean;
  vAlign?: "top" | "center" | "bottom";
} & GridTableProps<any, any>;

export default {
  title: "Playground/GridTable QA",
  component: GridTable,
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
    controls: {
      exclude: [
        "id",
        "as",
        "columns",
        "rows",
        "rowStyles",
        "rowLookup",
        "stickyHeader",
        "stickyOffset",
        "sorting",
        "fallbackMessage",
        "infoMessage",
        "filter",
        "filterMaxRows",
        "style",
        "persistCollapse",
        "xss",
        "api",
        "resizeTarget",
        "activeRowId",
        "activeCellId",
        "visibleColumnsStorageKey",
      ],
    },
  },
  args: {
    nestingDepth: 1,
    grouped: false,
    bordered: "none",
    allWhite: false,
    rowHover: true,
    rowHeight: "flexible",
    displayAs: "default",
    totals: false,
    expandable: false,
  },
  argTypes: {
    nestingDepth: { name: "Nesting Depth", options: [1, 2, 3, 4], control: { type: "select" } },
    grouped: { name: "Group styles", control: { type: "boolean" }, if: { arg: "nestingDepth", neq: 1 } },
    bordered: { name: "Bordered", control: { type: "select" }, options: ["none", "top", "all"] },
    allWhite: { name: "All White", control: { type: "boolean" } },
    vAlign: { name: "Vertical Alignment", options: ["center", "top", "bottom"], control: { type: "select" } },
    rowHover: { name: "Row Hover styles", control: { type: "boolean" } },
    totals: { name: "Show Totals row", control: { type: "boolean" } },
    expandable: { name: "With Expandable Columns", control: { type: "boolean" } },
    rowHeight: { name: "Row Height", options: ["flexible", "fixed"], control: { type: "select" } },
    displayAs: {
      name: "Implementation (may need to reload)",
      options: ["default", "virtual", "table"],
      control: { type: "select" },
    },
  },
} as Meta<TableStoryProps>;

type BeamData = {
  id: string;
  favorite: boolean;
  status: string;
  commitmentName: string;
  tradeCategories: string[];
  location: string;
  date: string;
  priceInCents: number;
};
type BeamRow = SimpleHeaderAndData<BeamData>;

export function Table(props: TableStoryProps) {
  const { nestingDepth, allWhite, vAlign, grouped, rowHeight, bordered, displayAs, totals, rowHover, expandable } =
    props;
  const [filter, setFilter] = useState<string>();
  const api = useGridTableApi<BeamNestedRow>();
  const selectedRows: GridDataRow<BeamNestedRow>[] = useComputed(() => api.getSelectedRows(), [api]);

  const [nestedRows, columns] = useMemo(
    () => {
      // Make a copy of the `rows` as we may splice in the `expandableHeader` and we don't want to mutate the original rows array.
      let rows = getRows(nestingDepth);
      if (expandable) {
        rows = [...rows, { kind: "expandableHeader", id: "expandableHeader" } as GridDataRow<BeamNestedRow>];
      }
      return [[...(totals ? beamTotalsRows : []), ...rows], beamNestedColumns(expandable)];
    },
    // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nestingDepth, expandable],
  );

  const [rows, setRows] = useState(nestedRows);

  const newRows: GridDataRow<BeamNestedRow>[] = useMemo(
    () => [
      simpleHeader,
      ...zeroTo(3).map((idx) => ({ kind: "child" as const, id: `new${idx}`, data: { name: `New ${idx + 1}` } })),
    ],
    [],
  );

  return (
    <div
      css={
        Css.df.fdc.bgGray100
          .mw("fit-content")
          .p2.if(displayAs === "virtual")
          .h("100vh").$
      }
    >
      <TableActions>
        <div css={Css.w("100vw").sm.$}>
          <div css={Css.df.aic.gap1.$}>
            <TextField
              label="Filter"
              labelStyle="hidden"
              placeholder="Search"
              value={filter}
              onChange={setFilter}
              startAdornment={<Icon icon="search" />}
              clearable
            />
            <Button
              label="Change Rows"
              onClick={() => setRows((rows) => (rows.length === 4 ? nestedRows : newRows))}
              tooltip="Simulates server side filtering"
            />
            <Button
              label="Delete Rows"
              onClick={() => {
                setRows((rows) => rows.filter((r) => !api.getSelectedRowIds().includes(r.id)));
                api.deleteRows(api.getSelectedRowIds("child"));
              }}
            />
          </div>
          <div>
            <span css={Css.smSb.mr1.$}>Selected Row Ids:</span>
            {selectedRows.length > 0 ? selectedRows.map((r) => r.id).join(", ") : "None"}
          </div>
        </div>
      </TableActions>
      <div css={Css.fg1.$}>
        <GridTable<BeamNestedRow>
          api={api}
          as={displayAs === "default" ? undefined : displayAs}
          style={{
            allWhite: allWhite || expandable,
            ...(nestingDepth && nestingDepth > 1 ? { grouped } : {}),
            rowHeight,
            bordered,
            rowHover,
            vAlign,
          }}
          sorting={{ on: "client" }}
          columns={columns}
          rows={rows}
          stickyHeader
          filter={filter}
        />
      </div>
    </div>
  );
}

export function Fixed() {
  return (
    <GridTable<BeamRow>
      style={{ rowHeight: "fixed" }}
      sorting={{ on: "client", initial: ["c1", "ASC"] }}
      columns={beamStyleColumns()}
      rows={flatRows}
    />
  );
}

export function Flexible() {
  return (
    <GridTable<BeamRow>
      style={{}}
      sorting={{ on: "client", initial: ["c1", "ASC"] }}
      columns={beamStyleColumns()}
      rows={flatRows}
    />
  );
}

type BeamBudgetData = {
  name?: ReactNode;
  original?: number;
  changeOrders?: number;
  reallocations?: number;
  revised?: number;
  committed?: number;
  difference?: number;
  actuals?: number;
  projected?: number;
  costToComplete?: number;
  children?: BeamChildRow[];
};
type HeaderRow = { kind: "header" };
type BeamExpandableRow = { kind: "expandableHeader"; id: string };
type BeamTotalsRow = { kind: "totals"; id: string; data: BeamBudgetData };
type BeamGreatGrandParentRow = { kind: "greatgrandparent"; id: string; data: BeamBudgetData };
type BeamGrandParentRow = { kind: "grandparent"; id: string; data: BeamBudgetData };
type BeamParentRow = { kind: "parent"; id: string; data: BeamBudgetData };
type BeamChildRow = { kind: "child"; id: string; data: BeamBudgetData };
type BeamNestedRow =
  | BeamTotalsRow
  | HeaderRow
  | BeamExpandableRow
  | BeamGreatGrandParentRow
  | BeamGrandParentRow
  | BeamParentRow
  | BeamChildRow;

export function NestedFixed() {
  return (
    <GridTable<BeamNestedRow>
      style={{ grouped: true, rowHeight: "fixed" }}
      sorting={{ on: "client" }}
      columns={nestedColumns}
      rows={[...beamTotalsRows, ...getRows(2)]}
      stickyHeader
    />
  );
}

export function NestedFlexible() {
  return (
    <GridTable<BeamNestedRow>
      style={{ grouped: true }}
      sorting={{ on: "client" }}
      columns={nestedColumns}
      rows={[...beamTotalsRows, ...getRows(2)]}
      stickyHeader
    />
  );
}

export function Filterable() {
  const api = useGridTableApi<BeamNestedRow>();
  const selectedIds = useComputed(() => api.getSelectedRows().map((r) => r.id), [api]);

  // This is useful to debug if doing `visibleRows.replace` in `RowState`
  // spams the page component to re-render in a not-infinite-but-still-unhelpful loop.
  console.log({ selectedIds });

  const [filter, setFilter] = useState<string>();
  const sorting: GridSortConfig = useMemo(() => ({ on: "client" }), []);
  return (
    <div css={Css.p1.$}>
      <div css={Css.df.gap2.aic.mb1.$}>
        <div css={Css.wPx(250).$}>
          <TextField
            label="Filter"
            labelStyle="hidden"
            placeholder="Search"
            value={filter}
            onChange={setFilter}
            startAdornment={<Icon icon="search" />}
            clearable
          />
        </div>
        <div>
          <strong>Selected Row Ids:</strong> {selectedIds.length > 0 ? selectedIds.join(", ") : "None"}
        </div>
      </div>
      <GridTable<BeamNestedRow>
        style={{ rowHeight: "fixed", grouped: true }}
        sorting={sorting}
        columns={beamNestedColumns()}
        rows={[...beamTotalsRows, ...getRows(2)]}
        stickyHeader
        filter={filter}
        api={api}
      />
    </div>
  );
}

export function NestedThreeLevels() {
  return (
    <GridTable<BeamNestedRow>
      style={{ rowHeight: "fixed", grouped: true }}
      sorting={{ on: "client" }}
      columns={nestedColumns}
      rows={getRows(3)}
      stickyHeader
    />
  );
}

export function NestedFourLevels() {
  return (
    <GridTable<BeamNestedRow>
      style={{ rowHeight: "fixed", grouped: true }}
      sorting={{ on: "client" }}
      columns={nestedColumns}
      rows={getRows(4)}
      stickyHeader
    />
  );
}

export function NestedNonGrouped() {
  return (
    <GridTable<BeamNestedRow>
      style={{ rowHeight: "fixed" }}
      sorting={{ on: "client" }}
      columns={nestedColumnsNoActions}
      rows={getRows(2)}
      stickyHeader
    />
  );
}

function getRows(nestingLevel: number = 1) {
  if (nestingLevel === 1 || nestingLevel === 2 || nestingLevel === 3 || nestingLevel === 4) {
    return beamNestedRows(nestingLevel);
  }
  throw new Error(`Invalid nesting level: ${nestingLevel}`);
}

// TODO: Make this a function smarter so it can support multiple nesting levels without so much repetition
function beamNestedRows(levels: 1 | 2 | 3 | 4 = 1): GridDataRow<BeamNestedRow>[] {
  const greatGrandParents: GridDataRow<BeamNestedRow>[] = zeroTo(2).map((ggpIdx) => {
    const grandParents = zeroTo(2).map((idx) => {
      const parents = zeroTo(2 + (idx % 2)).map((pIdx) => {
        // Get a semi-random, but repeatable number of children
        const numChildren = (pIdx % 3) + pIdx + idx + 1;
        const children = zeroTo(numChildren).map((cIdx) => {
          const valueMultiplier = cIdx + pIdx + idx + 1;
          const name = `${idx + 1}0${pIdx + 1}0.${cIdx + 1} - Project Item`;
          return {
            kind: "child" as const,
            id: `row:${camelCase(name)}:${ggpIdx}`,
            data: {
              name: `${name}${pIdx === 0 ? " with a longer name that will wrap" : ""}`,
              original: 1234_56 * valueMultiplier,
              changeOrders: 543_21 * valueMultiplier,
              reallocations: 568_56 * valueMultiplier,
              revised: undefined,
              committed: 129_86 * valueMultiplier,
              difference: 1025_23 * valueMultiplier,
              actuals: 1108_18 * valueMultiplier,
              projected: 421_21 * valueMultiplier,
              costToComplete: 1129_85 * valueMultiplier,
            },
          };
        });

        const name = `${idx + 1}0${pIdx + 1}0 - Cost Code`;
        return {
          kind: "parent" as const,
          id: camelCase(`row:${name}:${ggpIdx}`),
          children,
          data: {
            name: `${name}${pIdx === 1 ? " with a longer name that will wrap" : ""}`,
            original: children.map((c) => c.data.original ?? 0).reduce((acc, n) => acc + n, 0),
            changeOrders: children.map((c) => c.data.changeOrders ?? 0).reduce((acc, n) => acc + n, 0),
            reallocations: children.map((c) => c.data.reallocations ?? 0).reduce((acc, n) => acc + n, 0),
            revised: children.map((c) => c.data.revised ?? 0).reduce((acc, n) => acc + n, 0),
            committed: children.map((c) => c.data.committed ?? 0).reduce((acc, n) => acc + n, 0),
            difference: children.map((c) => c.data.difference ?? 0).reduce((acc, n) => acc + n, 0),
            actuals: children.map((c) => c.data.actuals ?? 0).reduce((acc, n) => acc + n, 0),
            projected: children.map((c) => c.data.projected ?? 0).reduce((acc, n) => acc + n, 0),
            costToComplete: children.map((c) => c.data.costToComplete ?? 0).reduce((acc, n) => acc + n, 0),
          },
        };
      });

      const name = `${idx + 1}000 - Division`;
      return {
        id: camelCase(`row:${name}:${ggpIdx}`),
        kind: "grandparent" as const,
        children: parents,
        data: {
          name,
          original: parents.map((p) => p.data.original ?? 0).reduce((acc, n) => acc + n, 0),
          changeOrders: parents.map((p) => p.data.changeOrders ?? 0).reduce((acc, n) => acc + n, 0),
          reallocations: parents.map((p) => p.data.reallocations ?? 0).reduce((acc, n) => acc + n, 0),
          revised: parents.map((p) => p.data.revised ?? 0).reduce((acc, n) => acc + n, 0),
          committed: parents.map((p) => p.data.committed ?? 0).reduce((acc, n) => acc + n, 0),
          difference: parents.map((p) => p.data.difference ?? 0).reduce((acc, n) => acc + n, 0),
          actuals: parents.map((p) => p.data.actuals ?? 0).reduce((acc, n) => acc + n, 0),
          projected: parents.map((p) => p.data.projected ?? 0).reduce((acc, n) => acc + n, 0),
          costToComplete: parents.map((p) => p.data.costToComplete ?? 0).reduce((acc, n) => acc + n, 0),
        },
      };
    });

    const name = `Project ${ggpIdx + 1}`;
    return {
      id: camelCase(`row:${name}`),
      kind: "greatgrandparent" as const,
      children: grandParents,
      data: {
        name,
        original: grandParents.map((gp) => gp.data.original ?? 0).reduce((acc, n) => acc + n, 0),
        changeOrders: grandParents.map((gp) => gp.data.changeOrders ?? 0).reduce((acc, n) => acc + n, 0),
        reallocations: grandParents.map((gp) => gp.data.reallocations ?? 0).reduce((acc, n) => acc + n, 0),
        revised: grandParents.map((gp) => gp.data.revised ?? 0).reduce((acc, n) => acc + n, 0),
        committed: grandParents.map((gp) => gp.data.committed ?? 0).reduce((acc, n) => acc + n, 0),
        difference: grandParents.map((gp) => gp.data.difference ?? 0).reduce((acc, n) => acc + n, 0),
        actuals: grandParents.map((gp) => gp.data.actuals ?? 0).reduce((acc, n) => acc + n, 0),
        projected: grandParents.map((gp) => gp.data.projected ?? 0).reduce((acc, n) => acc + n, 0),
        costToComplete: grandParents.map((gp) => gp.data.costToComplete ?? 0).reduce((acc, n) => acc + n, 0),
      },
    };
  });

  const grandParents = greatGrandParents[0].children!;

  return [
    simpleHeader,
    ...(levels === 4
      ? greatGrandParents
      : levels === 3
        ? grandParents
        : levels === 2
          ? grandParents.flatMap((gp) => gp.children!)
          : grandParents.flatMap((gp) => gp.children!.flatMap((p) => p.children!))),
  ];
}

const beamTotalsRows: GridDataRow<BeamNestedRow>[] = [
  {
    kind: "totals",
    id: "totals",
    data: {
      name: "Totals",
      original: 1234_56,
      changeOrders: 1234_56,
      reallocations: 1234_56,
      revised: undefined,
      committed: 1234_56,
      difference: 1234_56,
      actuals: 1234_56,
      projected: 1234_56,
      costToComplete: 1234_56,
    },
  },
];

function numberFormatter(numInCents: number | undefined) {
  return typeof numInCents !== "number"
    ? undefined
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(
        numInCents / 100,
      );
}

function maybeFormatNumber(num?: number) {
  return typeof num !== "number" || num === 0 ? null : <RollUpTotal num={num} />;
}

function RollUpTotal({ num }: { num?: number }) {
  return typeof num !== "number" || num === 0 ? null : <span css={Css.xs.$}>{numberFormatter(num)}</span>;
}

const nestedColumns = beamNestedColumns();
const nestedColumnsNoActions = beamNestedColumns().splice(2);

function beamNestedColumns(expandable: boolean = false): GridColumn<BeamNestedRow>[] {
  return [
    collapseColumn<BeamNestedRow>({ totals: emptyCell, expandableHeader: emptyCell }),
    selectColumn<BeamNestedRow>({ totals: emptyCell, expandableHeader: emptyCell }),
    column<BeamNestedRow>({
      expandableHeader: emptyCell,
      totals: "Totals",
      header: "Cost Code",
      greatgrandparent: (data, { row }) => ({
        content: () => `${data.name} (${row.children.length})`,
      }),
      grandparent: (data, { row }) => ({
        content: () => `${data.name} (${row.children.length})`,
      }),
      parent: (data, { row }) => ({
        content: () => `${data.name} (${row.children.length})`,
      }),
      child: (row) => row.name,
      w: "200px",
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Original Budget",
      totals: (row) => numberFormatter(row.original),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Original Budget"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
      child: (row) => ({ content: () => numberFormatter(row.original), value: row.original }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: emptyCell,
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          child: (row) => ({ content: () => numberFormatter(row.original), value: row.original }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: emptyCell,
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.original), value: row.original }),
          child: (row) => ({ content: () => numberFormatter(row.original), value: row.original }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Change Orders",
      totals: (row) => numberFormatter(row.changeOrders),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Change Orders"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
      child: (row) => ({ content: () => numberFormatter(row.changeOrders), value: row.changeOrders }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: emptyCell,
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          child: (row) => ({ content: () => numberFormatter(row.changeOrders), value: row.changeOrders }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: emptyCell,
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.changeOrders), value: row.changeOrders }),
          child: (row) => ({ content: () => numberFormatter(row.changeOrders), value: row.changeOrders }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Reallocations",
      totals: (row) => numberFormatter(row.reallocations),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Reallocations"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
      child: (row) => ({ content: () => numberFormatter(row.reallocations), value: row.reallocations }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.reallocations),
          header: "Version 2",
          greatgrandparent: (row) => ({
            content: () => maybeFormatNumber(row.reallocations),
            value: row.reallocations,
          }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
          child: (row) => ({ content: () => numberFormatter(row.reallocations), value: row.reallocations }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.reallocations),
          header: "Version 3",
          greatgrandparent: (row) => ({
            content: () => maybeFormatNumber(row.reallocations),
            value: row.reallocations,
          }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.reallocations), value: row.reallocations }),
          child: (row) => ({ content: () => numberFormatter(row.reallocations), value: row.reallocations }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Revised",
      totals: (row) => numberFormatter(row.revised),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Revised"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
      child: (row) => ({ content: () => numberFormatter(row.revised), value: row.revised }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.revised),
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          child: (row) => ({ content: () => numberFormatter(row.revised), value: row.revised }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.revised),
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.revised), value: row.revised }),
          child: (row) => ({ content: () => numberFormatter(row.revised), value: row.revised }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Committed",
      totals: (row) => numberFormatter(row.committed),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Committed"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
      child: (row) => ({ content: () => numberFormatter(row.committed), value: row.committed }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.committed),
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          child: (row) => ({ content: () => numberFormatter(row.committed), value: row.committed }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.committed),
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.committed), value: row.committed }),
          child: (row) => ({ content: () => numberFormatter(row.committed), value: row.committed }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Difference",
      totals: (row) => numberFormatter(row.difference),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Difference"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
      child: (row) => ({ content: () => numberFormatter(row.difference), value: row.difference }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.difference),
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          child: (row) => ({ content: () => numberFormatter(row.difference), value: row.difference }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: () => "Difference",
          totals: (row) => numberFormatter(row.difference),
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.difference), value: row.difference }),
          child: (row) => ({ content: () => numberFormatter(row.difference), value: row.difference }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Actuals",
      totals: (row) => numberFormatter(row.actuals),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Actuals"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
      child: (row) => ({ content: () => numberFormatter(row.actuals), value: row.actuals }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.actuals),
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          child: (row) => ({ content: () => numberFormatter(row.actuals), value: row.actuals }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: () => "Actuals",
          totals: (row) => numberFormatter(row.actuals),
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.actuals), value: row.actuals }),
          child: (row) => ({ content: () => numberFormatter(row.actuals), value: row.actuals }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Projected",
      totals: (row) => numberFormatter(row.projected),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Projected"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
      child: (row) => ({ content: () => numberFormatter(row.projected), value: row.projected }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.projected),
          header: "Version 2",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          child: (row) => ({ content: () => numberFormatter(row.projected), value: row.projected }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: () => "Projected",
          totals: (row) => numberFormatter(row.projected),
          header: "Version 3",
          greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.projected), value: row.projected }),
          child: (row) => ({ content: () => numberFormatter(row.projected), value: row.projected }),
          w: "150px",
        }),
      ],
    }),
    numericColumn<BeamNestedRow>({
      expandableHeader: () => "Cost To Complete",
      totals: (row) => numberFormatter(row.costToComplete),
      header: (_, { expanded }) => (expandable ? (expanded ? "Baseline" : emptyCell) : "Cost To Complete"),
      greatgrandparent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
      grandparent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
      parent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
      child: (row) => ({ content: () => numberFormatter(row.costToComplete), value: row.costToComplete }),
      w: "150px",
      expandColumns: [
        numericColumn<BeamNestedRow>({
          expandableHeader: emptyCell,
          totals: (row) => numberFormatter(row.costToComplete),
          header: "Version 2",
          greatgrandparent: (row) => ({
            content: () => maybeFormatNumber(row.costToComplete),
            value: row.costToComplete,
          }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
          child: (row) => ({ content: () => numberFormatter(row.costToComplete), value: row.costToComplete }),
          w: "150px",
        }),
        numericColumn<BeamNestedRow>({
          expandableHeader: () => "Cost To Complete",
          totals: (row) => numberFormatter(row.costToComplete),
          header: "Version 3",
          greatgrandparent: (row) => ({
            content: () => maybeFormatNumber(row.costToComplete),
            value: row.costToComplete,
          }),
          grandparent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
          parent: (row) => ({ content: () => maybeFormatNumber(row.costToComplete), value: row.costToComplete }),
          child: (row) => ({ content: () => numberFormatter(row.costToComplete), value: row.costToComplete }),
          w: "150px",
        }),
      ],
    }),
  ];
}

function beamStyleColumns() {
  const locations: HasIdAndName<string>[] = [
    { id: "l:1", name: "Living Room" },
    { id: "l:2", name: "Great Room" },
  ];

  const selectCol = selectColumn<BeamRow>();
  const favCol = column<BeamRow>({
    header: () => ({ content: "" }),
    data: ({ favorite }) => ({
      content: <Icon icon="star" color={favorite ? Palette.Gray700 : Palette.Gray300} />,
      sortValue: favorite ? 0 : 1,
    }),
    // Defining `w: 56px` to accommodate for the `27px` wide checkbox and `16px` of padding on either side.
    w: "56px",
  });
  const statusCol = column<BeamRow>({
    header: "Status",
    data: ({ status }) => ({ content: <Tag text={status} type="success" />, sortValue: status }),
    w: "125px",
  });
  const nameCol = column<BeamRow>({
    header: "Commitment Name",
    data: ({ commitmentName }) => commitmentName,
    w: "220px",
  });
  const tradeCol = column<BeamRow>({
    header: "Trade Categories",
    data: ({ tradeCategories }) => ({
      content: () => <DeprecatedChips values={tradeCategories.sort()} />,
      sortValue: tradeCategories.sort().join(" "),
    }),
  });
  const dateCol = dateColumn<BeamRow>({ header: "Date", data: ({ date }) => date });
  const locationCol = column<BeamRow>({
    header: "Location",
    data: (row) => ({
      content: <SelectField value={row.location} onSelect={noop} options={locations} label="Location" />,
      sortValue: row.location,
    }),
  });
  const priceCol = numericColumn<BeamRow>({
    header: "Price",
    data: ({ priceInCents }) => ({
      content: () => <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" />,
      sortValue: priceInCents,
    }),
  });
  const readOnlyPriceCol = numericColumn<BeamRow>({
    header: "Read only Price",
    data: ({ priceInCents }) => ({
      content: () => <NumberField label="Price" value={priceInCents} onChange={noop} type="cents" readOnly />,
      sortValue: priceInCents,
    }),
  });

  return [selectCol, favCol, statusCol, nameCol, tradeCol, locationCol, dateCol, priceCol, readOnlyPriceCol];
}

const flatRows: GridDataRow<BeamRow>[] = [
  simpleHeader,
  ...zeroTo(20).map((idx) => ({
    kind: "data" as const,
    id: `r:${idx + 1}`,
    data: {
      id: `r:${idx + 1}`,
      favorite: idx < 5,
      commitmentName: idx === 2 ? "A longer name that will truncate with an ellipsis" : `Commitment ${idx + 1}`,
      date: `01/${idx + 1 > 9 ? idx + 1 : `0${idx + 1}`}/2020`,
      status: "Success",
      tradeCategories: ["Roofing", "Architecture", "Plumbing"],
      priceInCents: 1234_56 + idx,
      location: idx % 2 ? "l:1" : "l:2",
    },
  })),
];

/* Cell Builders Story and data */
type CellBuilderVariant = {
  id: string;
  builder: string;
  variant: string;
  cell: () => GridCellContent;
};
type CellBuilderRows = SimpleHeaderAndData<CellBuilderVariant>;

/**
 * Each cell builder's variants, then every builder side by side to check they line up on the first line of text.
 * Rows link to `/row`, so cells with `onClick` show they stay out of it.
 *
 * The alignment table can hide columns to compare just a few builders. "Show content boxes" tints each alignment
 * cell's content box, i.e. inside its padding. Content taller than a line (avatars, photos, tags) spills out of the
 * tint on purpose: it's centered on the first line and bleeds into the padding. Content that can grow, like a field,
 * shrinks the cell's padding instead (`fieldCell`), so it stays inside.
 */
export function CellBuilders() {
  const style = getTableStyles({});
  const [fixed, setFixed] = useState(false);
  const [sm, setSm] = useState(false);
  const [showBoxes, setShowBoxes] = useState(false);
  const alignmentApi = useGridTableApi<CellAlignmentRows>();
  const alignmentStyle = getTableStyles({ rowHeight: fixed ? "fixed" : "flexible", cellTypography: sm ? "sm" : "xs" });
  const alignmentColumns = useMemo(() => cellAlignmentColumns(showBoxes), [showBoxes]);
  const toggles = [
    { label: "Fixed rows", checked: fixed, onChange: setFixed },
    { label: "sm cell typography", checked: sm, onChange: setSm },
    { label: "Show content boxes", checked: showBoxes, onChange: setShowBoxes },
  ];
  return (
    <>
      <h2 css={Css.mb1.$}>Variants</h2>
      <GridTable<CellBuilderRows> style={style} columns={cellBuilderColumns} rows={cellBuilderRows} />
      <h2 css={Css.mt5.mb1.$}>Alignment</h2>
      <div css={Css.df.aic.jcsb.mb1.$}>
        <div css={Css.df.aic.gap3.$}>
          {toggles.map(({ label, checked, onChange }) => (
            <label key={label} css={Css.df.aic.gap1.sm.$}>
              <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
              {label}
            </label>
          ))}
        </div>
        {/* Right-aligned to match GridTableLayout */}
        <EditColumnsButton api={alignmentApi} columns={alignmentColumns} tooltip="Display columns" />
      </div>
      <GridTable<CellAlignmentRows>
        api={alignmentApi}
        style={alignmentStyle}
        columns={alignmentColumns}
        rows={cellAlignmentRows}
      />
    </>
  );
}
CellBuilders.decorators = [withRouter()];

const cellBuilderColumns: GridColumn<CellBuilderRows>[] = [
  column<CellBuilderRows>({ header: "Builder", data: ({ builder }) => builder, w: "120px" }),
  column<CellBuilderRows>({ header: "Variant", data: ({ variant }) => variant, w: "200px" }),
  column<CellBuilderRows>({ header: "Cell", data: ({ cell }) => cell(), w: "240px" }),
];

const longText = "A longer value that wraps onto more lines in flexible rows";
const kitchen = "Kitchen remodel";

/** One column per builder. A new builder adds its own column here. */
type CellAlignmentData = { id: string; text: string };
type CellAlignmentRows = SimpleHeaderAndData<CellAlignmentData>;
function cellAlignmentColumns(showBoxes: boolean): GridColumn<CellAlignmentRows>[] {
  const col = (c: { header: string; data: (data: CellAlignmentData) => GridCellContent }) =>
    column<CellAlignmentRows>({
      id: c.header,
      name: c.header,
      header: c.header,
      canHide: true,
      data: (data) => (showBoxes ? withContentBox(c.data(data)) : c.data(data)),
    });
  return [
    // First, since a lockup usually identifies the row.
    col({ header: "lockupCell", data: () => lockupCell(kendall, singleFamily) }),
    col({ header: "textCell", data: ({ text }) => textCell(text) }),
    col({
      header: "textCell (status, link, icon)",
      data: ({ text }) =>
        textCell(text, {
          status: "success",
          onClick: "/projects/1",
          endIcon: { icon: "error", tooltip: "Needs review" },
        }),
    }),
    col({
      header: "textCell (subText)",
      data: ({ text }) => textCell(text, { subText: "Updated 2 days ago" }),
    }),
    col({ header: "progressCell", data: () => progressCell(40) }),
    col({ header: "numberCell", data: () => numberCell(1234) }),
    col({
      header: "priceCell (delta)",
      data: () => priceCell(1234_56, { delta: { change: 234_56, increaseIsGood: true } }),
    }),
    col({ header: "avatarCell", data: () => avatarCell(carol) }),
    col({ header: "avatarCell (group)", data: () => avatarCell(avengers.slice(0, 3)) }),
    col({ header: "dateCell", data: () => dateCell(jan2) }),
    col({ header: "tagsCell", data: () => tagsCell(roomTags.slice(0, 2)) }),
    col({
      header: "tagsCell (primary)",
      data: () => tagsCell({ text: "Draft", variant: "primary", type: "info" }),
    }),
    col({
      header: "fieldCell",
      // Keep the field out of the row link, so clicking into it doesn't navigate.
      data: ({ text }) => ({
        ...fieldCell(<TextField label="Name" value={text} onChange={noop} />),
        wrapAction: false,
      }),
    }),
  ];
}

/** Tints the cell's content box, so anything outside the tint is in the cell's padding. */
function withContentBox(cell: GridCellContent): GridCellContent {
  const tint: Properties = Css.add("backgroundImage", `linear-gradient(${Palette.Blue100}, ${Palette.Blue100})`).add(
    "backgroundClip",
    "content-box",
  ).$;
  return { ...cell, css: { ...cell.css, ...tint } };
}

// The second row wraps, so every other cell should still sit on its first line.
const cellAlignmentRows = withRowLink<CellAlignmentRows>([
  simpleHeader,
  { kind: "data", id: "short", data: { id: "short", text: kitchen } },
  { kind: "data", id: "long", data: { id: "long", text: longText } },
]);

/** Each builder's block of rows. A new builder adds its own block here. */
const textCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "Plain", cell: () => textCell(kitchen) },
  { variant: "Long", cell: () => textCell(longText) },
  {
    variant: "Long (no break points)",
    cell: () => textCell("purchase.orders.notifications.homebound.construction@example.com"),
  },
  {
    variant: "Empty (hides decorations)",
    cell: () => textCell(null, { onClick: "/x", status: "success", endIcon: { icon: "error" } }),
  },
  { variant: "Link", cell: () => textCell(kitchen, { onClick: "/projects/1" }) },
  { variant: "Button", cell: () => textCell(kitchen, { onClick: () => alert("Clicked") }) },
  { variant: "Download", cell: () => textCell("plans.pdf", { onClick: "/plans.pdf", download: true }) },
  { variant: "Status", cell: () => textCell("Active", { status: "success" }) },
  {
    variant: "End icon",
    cell: () => textCell("Over budget", { endIcon: { icon: "error", tooltip: "Exceeds by $1,200" } }),
  },
];

const progressCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "0%", cell: () => progressCell(0) },
  { variant: "33.3% (floors)", cell: () => progressCell(33.3) },
  { variant: "100%", cell: () => progressCell(100) },
  { variant: "Out of range (clamps)", cell: () => progressCell(140) },
  { variant: "Empty", cell: () => progressCell(null) },
  { variant: "AI mode", cell: () => progressCell(60, { aiMode: true }) },
  // `tooltip` is cell-level, so it looks the same for every builder; one row covers them all.
  { variant: "Tooltip", cell: () => progressCell(75, { tooltip: "3 of 4 tasks done" }) },
];

const numberCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "Plain", cell: () => numberCell(1234567) },
  { variant: "Decimals", cell: () => numberCell(1234.567) },
  { variant: "Negative", cell: () => numberCell(-9876.5) },
  { variant: "Zero (a value, not empty)", cell: () => numberCell(0) },
  { variant: "Empty", cell: () => numberCell(null) },
];

// percentCell shares priceCell's delta, so the delta rows live here.
const priceCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "Plain", cell: () => priceCell(1234_56) },
  { variant: "Negative", cell: () => priceCell(-987_65) },
  {
    variant: "Delta: increase, good",
    cell: () => priceCell(1234_56, { delta: { change: 234_56, increaseIsGood: true } }),
  },
  {
    variant: "Delta: increase, bad",
    cell: () => priceCell(1234_56, { delta: { change: 234_56, increaseIsGood: false } }),
  },
  {
    variant: "Delta: decrease, bad",
    cell: () => priceCell(1234_56, { delta: { change: -265_44, increaseIsGood: false } }),
  },
  {
    variant: "Delta: wraps below",
    cell: () => priceCell(1234567890_12, { delta: { change: 12345667_90, increaseIsGood: true } }),
  },
  {
    variant: "Delta: percent",
    cell: () => priceCell(54000_00, { delta: { change: 8, percentChange: true, increaseIsGood: false } }),
  },
  {
    variant: "Delta: percent, 1 decimal",
    cell: () =>
      priceCell(54000_00, { delta: { change: 0.3, percentChange: true, numFractionDigits: 1, increaseIsGood: false } }),
  },
  {
    variant: "Delta: percent, under 1%",
    cell: () => priceCell(54000_00, { delta: { change: 0.16, percentChange: true, increaseIsGood: false } }),
  },
  {
    variant: "Delta: under a cent",
    cell: () => priceCell(1234_56, { delta: { change: 0.4, increaseIsGood: true } }),
  },
  { variant: "displayDirection: positive", cell: () => priceCell(4000_00, { displayDirection: true }) },
  { variant: "displayDirection: zero", cell: () => priceCell(0, { displayDirection: true }) },
  { variant: "displayDirection: negative", cell: () => priceCell(-200_00, { displayDirection: true }) },
  {
    variant: "Signed change with percent delta",
    cell: () =>
      priceCell(4000_00, { displayDirection: true, delta: { change: 8, percentChange: true, increaseIsGood: false } }),
  },
];

const percentCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "Plain", cell: () => percentCell(12) },
  { variant: "Decimals (rounds)", cell: () => percentCell(12.5) },
  { variant: "numFractionDigits: 1", cell: () => percentCell(12.5, { numFractionDigits: 1 }) },
  {
    variant: "Delta, 1 decimal",
    cell: () => percentCell(12.5, { numFractionDigits: 1, delta: { change: 0.3, increaseIsGood: true } }),
  },
  { variant: "Delta", cell: () => percentCell(12, { delta: { change: -5, increaseIsGood: true } }) },
  { variant: "Delta, under 1%", cell: () => percentCell(12, { delta: { change: -0.2, increaseIsGood: true } }) },
  {
    variant: "Delta, under 0.1%",
    cell: () => percentCell(12.5, { numFractionDigits: 1, delta: { change: 0.04, increaseIsGood: true } }),
  },
];

const carol = { name: "Carol Danvers", src: "captain-marvel.jpg" };
const avengers = [
  carol,
  { name: "Tony Stark", src: "tony-stark.jpg" },
  { name: "Steve Rogers", src: "captain-america.jpg" },
  { name: "Thor Odinson", src: "thor.jpg" },
  { name: "Natasha Romanoff", src: "/black-widow.jpg" },
  { name: "Bruce Banner" },
  { name: "Clint Barton" },
  { name: "Wanda Maximoff" },
  { name: "Sam Wilson" },
  { name: "Peter Parker" },
];
const avatarCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "One", cell: () => avatarCell(carol) },
  { variant: "One (no image, initials)", cell: () => avatarCell({ name: "Bruce Banner" }) },
  { variant: "One (long name)", cell: () => avatarCell({ name: longText, src: carol.src }) },
  { variant: "Several", cell: () => avatarCell(avengers.slice(0, 4)) },
  { variant: "More than 8 (+ N more)", cell: () => avatarCell(avengers) },
  { variant: "Empty", cell: () => avatarCell([]) },
  { variant: "AI mode", cell: () => avatarCell(carol, { aiMode: true }) },
];

const dateCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "PlainDate", cell: () => dateCell(jan2) },
  { variant: "Date", cell: () => dateCell(new Date(2020, 0, 2, 15, 30)) },
  {
    // Midday UTC, so the browser's-zone day is Jan 2 wherever the story renders.
    variant: "ZonedDateTime (browser zone's day)",
    cell: () => dateCell(Temporal.ZonedDateTime.from("2020-01-02T12:00[UTC]")),
  },
  // A local Date, so it's 3:30 PM wherever the story renders.
  { variant: "With time", cell: () => dateCell(new Date(2020, 0, 2, 15, 30), { showTime: true }) },
  {
    // Honolulu, so it isn't the browser's zone and the zone shows.
    variant: "With time (other zone)",
    cell: () =>
      dateCell(Temporal.ZonedDateTime.from("2020-01-03T01:30[UTC]"), { showTime: true, timeZone: "Pacific/Honolulu" }),
  },
  { variant: "Empty", cell: () => dateCell(null) },
  { variant: "AI mode", cell: () => dateCell(jan2, { aiMode: true }) },
];

const roomTags = ["Kitchen", "Primary bath", "Garage", "Laundry room"];
const manyRoomTags = [...roomTags, "Mudroom", "Pantry", "Office", { text: "Wine cellar", aiMode: true }];
const tagsCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "List of one (stays secondary)", cell: () => tagsCell(roomTags.slice(0, 1)) },
  { variant: "Several (wrap)", cell: () => tagsCell(roomTags) },
  { variant: "AI suggestion", cell: () => tagsCell([{ text: "Mudroom", aiMode: true }, ...roomTags.slice(0, 2)]) },
  { variant: "Past 6 (+ N)", cell: () => tagsCell(manyRoomTags) },
  {
    variant: "Tooltip per tag (hover the codes)",
    cell: () =>
      tagsCell([
        { text: "KIT-1", tooltip: "Kitchen" },
        { text: "BTH-2", tooltip: "Primary bath" },
      ]),
  },
  { variant: "Empty", cell: () => tagsCell([]) },
  { variant: "Single (secondary default)", cell: () => tagsCell("Kitchen") },
  { variant: "Single primary", cell: () => tagsCell({ text: "Draft", variant: "primary", type: "info" }) },
  { variant: "Single primary (neutral)", cell: () => tagsCell({ text: "Archived", variant: "primary" }) },
];

// `subText` is cell-level, but each builder lays out its first line differently, so it gets one row per builder.
const subTextVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "textCell", cell: () => textCell(kitchen, { subText: "Updated 2 days ago" }) },
  { variant: "textCell (long)", cell: () => textCell(kitchen, { subText: longText }) },
  {
    variant: "textCell (status, link, icon)",
    cell: () =>
      textCell(kitchen, {
        status: "success",
        onClick: "/projects/1",
        endIcon: { icon: "error", tooltip: "Needs review" },
        subText: "Updated 2 days ago",
      }),
  },
  { variant: "textCell (empty, hidden)", cell: () => textCell(null, { subText: "Updated 2 days ago" }) },
  { variant: "textCell (AI mode)", cell: () => textCell(kitchen, { aiMode: true, subText: "Suggested by AI" }) },
  { variant: "progressCell", cell: () => progressCell(60, { subText: "3 of 5 tasks" }) },
  { variant: "priceCell (right aligned)", cell: () => priceCell(1234_56, { subText: "Incl. tax" }) },
  { variant: "avatarCell", cell: () => avatarCell(carol, { subText: "Project manager" }) },
  { variant: "dateCell", cell: () => dateCell(jan2, { subText: "Due in 3 days" }) },
  {
    variant: "Custom content (status)",
    cell: () => ({
      content: kitchen,
      subText: (
        <span css={Css.df.aic.gap1.$}>
          <span aria-hidden css={Css.sqPx(8).br100.fs0.bgColor(Palette.Orange600).$} />
          Pending approval
        </span>
      ),
    }),
  },
];

const kendall = { src: "plan-exterior.png", name: "The Kendall" };
const singleFamily = { subText: "Single Family" };
const lockupCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "Name and subText", cell: () => lockupCell(kendall, singleFamily) },
  { variant: "Name only", cell: () => lockupCell(kendall) },
  { variant: "Long text", cell: () => lockupCell({ ...kendall, name: longText }, { subText: longText }) },
  { variant: "No image", cell: () => lockupCell({ name: kendall.name }, singleFamily) },
  { variant: "Broken image", cell: () => lockupCell({ ...kendall, src: "missing.png" }, singleFamily) },
  { variant: "Empty", cell: () => lockupCell(null, singleFamily) },
  { variant: "AI mode", cell: () => lockupCell(kendall, { aiMode: true, ...singleFamily }) },
];

// Out of the row link, so clicking into the field doesn't navigate. Hover the row, then the field, to see its states.
const inField = (field: ReactNode): GridCellContent => ({ ...fieldCell(field), wrapAction: false });
const statuses = [
  { id: "ok", name: "Status ok" },
  { id: "warning", name: "Status warning" },
];
const fieldCellVariants: Omit<CellBuilderVariant, "id" | "builder">[] = [
  { variant: "TextField", cell: () => inField(<TextField label="Name" value={kitchen} onChange={noop} />) },
  { variant: "NumberField", cell: () => inField(<NumberField label="Qty" value={12} onChange={noop} />) },
  {
    variant: "MenuSelectField",
    cell: () => inField(<MenuSelectField label="Status" options={statuses} value="ok" onSelect={noop} />),
  },
  { variant: "Disabled", cell: () => inField(<TextField label="Name" value={kitchen} onChange={noop} disabled />) },
  {
    variant: "Error",
    cell: () => inField(<TextField label="Name" value={kitchen} onChange={noop} errorMsg="Required" />),
  },
];

const cellBuilderRows = withRowLink<CellBuilderRows>([
  simpleHeader,
  ...Object.entries({
    textCell: textCellVariants,
    progressCell: progressCellVariants,
    numberCell: numberCellVariants,
    priceCell: priceCellVariants,
    percentCell: percentCellVariants,
    avatarCell: avatarCellVariants,
    dateCell: dateCellVariants,
    tagsCell: tagsCellVariants,
    subText: subTextVariants,
    lockupCell: lockupCellVariants,
    fieldCell: fieldCellVariants,
  })
    .flatMap(([builder, variants]) => variants.map((v) => ({ builder, ...v })))
    .map((v, i) => ({ kind: "data" as const, id: `c:${i}`, data: { id: `c:${i}`, ...v } })),
]);

/* Input Field Story and data */
type InputFieldRows = SimpleHeaderAndData<AuthorInput>;

export function InputFieldStates() {
  const styleFixed = getTableStyles({ inlineEditing: true, rowHeight: "fixed" });
  const styleFlexible = getTableStyles({ inlineEditing: true });
  const { getFormState } = useFormStates<AuthorInput>({
    config: formConfig,
    getId: (o) => o.id!,
  });

  return (
    <>
      <h2 css={Css.mb1.$}>Fixed Table Styles</h2>
      <GridTable<InputFieldRows>
        style={styleFixed}
        columns={inputFieldColumns(getFormState)}
        rows={inputFieldRows}
        stickyHeader
      />

      <h2 css={Css.mt5.mb1.$}>Flexible Table Styles</h2>
      <GridTable<InputFieldRows>
        style={styleFlexible}
        columns={inputFieldColumns(getFormState, true)}
        rows={inputFieldRows}
        stickyHeader
      />
    </>
  );
}

function inputFieldColumns(getFormState: (author: AuthorInput) => ObjectState<AuthorInput>, flexible?: boolean) {
  function applyStateProps(id: string) {
    return {
      internalProps: { forceFocus: id === "a:3", forceHover: id === "a:2" },
      errorMsg: id === "a:4" ? "Description of error" : undefined,
      readOnly: id === "a:5",
      disabled: id === "a:6",
    };
  }

  return [
    fieldColumn<InputFieldRows>({
      header: "Name",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundTextField field={os.firstName} {...applyStateProps(row.id)} />;
        },
      }),
    }),
    fieldColumn<InputFieldRows>({
      header: "Biography",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return flexible ? (
            <BoundTextAreaField field={os.bio} preventNewLines {...applyStateProps(row.id)} />
          ) : (
            <BoundTextField field={os.bio} {...applyStateProps(row.id)} />
          );
        },
      }),
      w: 2,
    }),
    fieldColumn<InputFieldRows>({
      header: "Birthdate",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundDateField field={os.birthday} {...applyStateProps(row.id)} />;
        },
      }),
      w: "136px",
    }),
    fieldColumn<InputFieldRows>({
      header: "Height",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundNumberField field={os.heightInInches} {...applyStateProps(row.id)} />;
        },
      }),
      align: "right",
      w: "136px",
    }),
    fieldColumn<InputFieldRows>({
      header: "Favorite Sport",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundSelectField field={os.favoriteSport} options={sports} {...applyStateProps(row.id)} />;
        },
      }),
    }),
    fieldColumn<InputFieldRows>({
      header: "Favorite Shapes",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundMultiSelectField field={os.favoriteShapes} options={shapes} {...applyStateProps(row.id)} />;
        },
      }),
    }),
    fieldColumn<InputFieldRows>({
      header: "Favorite Sport (Menu)",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return (
            <BoundMenuSelectField
              field={os.favoriteSport}
              options={sports.filter((s) => s.id)}
              {...applyStateProps(row.id)}
            />
          );
        },
      }),
    }),
    fieldColumn<InputFieldRows>({
      header: "Favorite Shapes (Menu)",
      data: (data, { row }) => ({
        content: () => {
          const os = getFormState(data);
          return <BoundMenuMultiSelectField field={os.favoriteShapes} options={shapes} {...applyStateProps(row.id)} />;
        },
      }),
    }),
  ];
}

const inputFieldRows: GridDataRow<InputFieldRows>[] = [
  simpleHeader,
  {
    kind: "data",
    id: "a:5",
    data: {
      id: "a:5",
      firstName: "Read Only",
      bio: "This is the read only for input fields in the table. ".repeat(2),
      birthday: jan10,
      heightInInches: 68,
      favoriteSport: "s:4",
      favoriteShapes: ["sh:5"],
    },
  },
  {
    kind: "data",
    id: "a:1",
    data: {
      id: "a:1",
      firstName: "Default State",
      bio: "This is the default state for input fields in the table. ".repeat(2),
      birthday: jan1,
      heightInInches: 72,
      favoriteSport: "s:1",
      favoriteShapes: ["sh:1", "sh:8"],
    },
  },
  {
    kind: "data",
    id: "a:2",
    data: {
      id: "a:2",
      firstName: "Hover State",
      bio: "This is the hover state for input fields in the table. ".repeat(2),
      birthday: jan10,
      heightInInches: 65,
      favoriteSport: "s:2",
      favoriteShapes: [],
    },
  },
  {
    kind: "data",
    id: "a:3",
    data: {
      id: "a:3",
      firstName: "Focus State",
      bio: "This is the focus state for input fields in the table. ".repeat(2),
      birthday: jan29,
      heightInInches: 75,
      favoriteSport: "s:3",
      favoriteShapes: ["sh:2", "sh:4"],
    },
  },
  {
    kind: "data",
    id: "a:4",
    data: {
      id: "a:4",
      firstName: "Error State",
      bio: "This is the error state for input fields in the table. ".repeat(2),
      birthday: jan2,
      heightInInches: 65,
      favoriteSport: "s:4",
      favoriteShapes: ["sh:5"],
    },
  },
  {
    kind: "data",
    id: "a:7",
    // Has an `onClick`, so the row hovers. Field cells don't react to the row hover.
    onClick: action("Row clicked"),
    data: {
      id: "a:7",
      firstName: "Clickable Row",
      bio: "This row has an onClick, so hovering it shows the row hover state. ".repeat(2),
      birthday: jan1,
      heightInInches: 70,
      favoriteSport: "s:1",
      favoriteShapes: ["sh:3"],
    },
  },
  {
    kind: "data",
    id: "a:6",
    data: {
      id: "a:6",
      firstName: "Disabled State",
      bio: "This is the disabled state for input fields in the table. ".repeat(2),
      birthday: jan2,
      heightInInches: 65,
      favoriteSport: "s:4",
      favoriteShapes: ["sh:5"],
    },
  },
];

const formConfig: ObjectConfig<AuthorInput> = {
  firstName: { type: "value", rules: [required] }, // TextField
  bio: { type: "value", rules: [required] }, // TextAreaField
  birthday: { type: "value", rules: [required] }, // DateField
  heightInInches: { type: "value", rules: [required] }, // NumberField
  favoriteSport: { type: "value", rules: [required] }, // SelectField
  favoriteShapes: { type: "value", rules: [required] }, // MultiSelectField
};

const sports = [
  { id: undefined as any, name: "Undecided" },
  { id: "s:1", name: "Football" },
  { id: "s:2", name: "Soccer" },
  { id: "s:3", name: "Basketball" },
  { id: "s:4", name: "Hockey" },
];

const shapes = [
  { id: "sh:1", name: "Triangle" },
  { id: "sh:2", name: "Square" },
  { id: "sh:3", name: "Circle" },
  { id: "sh:4", name: "Trapezoid" },
  { id: "sh:5", name: "Star" },
  { id: "sh:6", name: "Hexagon" },
  { id: "sh:7", name: "Octagon" },
];

/** Links every row except the header to `/row`. */
function withRowLink<R extends Kinded>(rows: GridDataRow<R>[]): GridDataRow<R>[] {
  return rows.map((row) => (row.kind === "header" ? row : { ...row, onClick: "/row" }));
}
