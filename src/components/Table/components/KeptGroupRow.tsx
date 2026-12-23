import { useContext } from "react";
import { Icon } from "src/components/Icon";
import { CollapseToggle } from "src/components/Table/components/CollapseToggle";
import type { GridDataRow } from "src/components/Table/components/Row";
import { RowControlSlot } from "src/components/Table/components/RowControlSlot";
import type { GridStyle } from "src/components/Table/TableStyles";
import type { RenderAs } from "src/components/Table/types";
import { beamCollapseColumnId, collapseTogglePx, dragHandlePx } from "src/components/Table/utils/columns";
import { TableStateContext } from "src/components/Table/utils/TableState";
import { Css, Palette } from "src/Css";
import { useComputed } from "src/hooks/useComputed";
import { pluralize } from "src/utils/helpers";

type KeptGroupRowProps = {
  as: RenderAs;
  columnSizes: string[];
  /** Width of a leading layout gutter, which the kept row doesn't render as its own cell. */
  leftGutter?: string;
  style: GridStyle;
  row: GridDataRow<any>;
  colSpan: number;
  isLastBodyRow: boolean;
};

/**
 * Renders the synthetic group row for kept rows.
 *
 * Kept rows are user-selected leaf rows that are not currently visible in the
 * table results because a client-side search or server-side filter removed
 * them from the active dataset. We keep these rows selected and grouped so
 * users can still review or unselect them before taking bulk actions.
 *
 * Selected rows that aren't loaded, but were hidden by a filter (see `allRowIds`), are counted here too, but can't be expanded.
 */
export function KeptGroupRow(props: KeptGroupRowProps) {
  const { as, columnSizes, leftGutter, style, row, colSpan, isLastBodyRow } = props;
  const CellTag = as === "table" ? "td" : "div";
  const { tableState, rowDrag } = useContext(TableStateContext);
  const numKeptRows: number = useComputed(() => tableState.keptRows.length, [tableState]);
  const numHiddenUnloaded: number = useComputed(() => tableState.hiddenUnloadedSelectedCount, [tableState]);
  const hasCollapseColumn: boolean = useComputed(
    () => tableState.controlColumns.some((c) => c.id === beamCollapseColumnId),
    [tableState],
  );
  const { title, description } = getKeptGroupCopy(numKeptRows, numHiddenUnloaded);

  return (
    <CellTag
      css={{
        ...style.cellCss,
        ...style.betweenRowsCss,
        ...(isLastBodyRow && style.lastRowCellCss),
        ...(isLastBodyRow && style.lastRowFirstCellCss),
        ...(isLastBodyRow && style.lastRowLastCellCss),
        ...style.keptGroupRowCss,
        ...Css.w(`calc(${columnSizes.join(" + ")})`).$,
      }}
      {...(as === "table" ? { colSpan } : {})}
    >
      <div css={{ ...Css.mdSb.df.aifs.gap1.$, ...(leftGutter ? Css.ml(leftGutter).$ : undefined) }}>
        {/* Same slots as a row's controls, so the chevron lines up with the other rows' chevrons. */}
        {rowDrag && <RowControlSlot widthPx={dragHandlePx} />}
        {numKeptRows > 0 ? (
          <RowControlSlot>
            <CollapseToggle row={row} />
          </RowControlSlot>
        ) : (
          hasCollapseColumn && <RowControlSlot widthPx={collapseTogglePx} />
        )}
        <RowControlSlot>
          <Icon icon="errorCircle" color={Palette.Blue700} />
        </RowControlSlot>
        {/* One text block, so the description wraps under the first line instead of top-aligning beside it. */}
        <div>
          <span css={Css.wsnw.$}>{title}</span> <span css={Css.sm.$}>{description}</span>
        </div>
      </div>
    </CellTag>
  );
}

function getKeptGroupCopy(numKeptRows: number, numHiddenUnloaded: number): { title: string; description: string } {
  if (numKeptRows === 0) {
    const isOne = numHiddenUnloaded === 1;
    return {
      title: `${numHiddenUnloaded} ${pluralize(numHiddenUnloaded, "Row")} Hidden`,
      description: `Selected ${pluralize(numHiddenUnloaded, "row")} ${isOne ? "is" : "are"} hidden due to filters and ${isOne ? "hasn't" : "haven't"} loaded yet. ${isOne ? "It is" : "All are"} included in bulk actions.`,
    };
  }
  // Bulk actions include the unloaded rows too, so the title counts both even though only the kept rows can be expanded
  const numHidden = numKeptRows + numHiddenUnloaded;
  const title = `${numHidden} ${pluralize(numHidden, "Row")} Hidden`;
  const hiddenCopy = numHidden === 1 ? "This row is hidden due to filters." : "Rows are hidden due to filters.";
  if (numHiddenUnloaded === 0) {
    return { title, description: hiddenCopy };
  }
  return {
    title,
    description: `${hiddenCopy} ${numHiddenUnloaded} ${numHiddenUnloaded === 1 ? "hasn't" : "haven't"} loaded yet. All are included in bulk actions.`,
  };
}
