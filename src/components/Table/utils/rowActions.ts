import type { GridDataRow } from "src/components/Table/components/Row";
import type { GridTableApi } from "src/components/Table/GridTableApi";
import type {
  GridRowAction,
  GridRowActionsConfig,
  GridRowMenuAction,
  Kinded,
  RowActionsColumnDef,
} from "src/components/Table/types";
import { reservedRowKinds } from "src/components/Table/utils/utils";

export const beamRowActionsColumnId = "beamRowActionsColumn";

/** Icons in the table's row controls draw at 18x18. */
export const tableIconInc = 2.25;

/** The 28px icon button, the 4px gap between buttons, and the cell's 12px side padding. */
const rowActionButtonPx = 28;
export const rowActionGapPx = 4;
const rowActionsCellPaddingPx = 12;

/** The fixed number of buttons the actions column is sized for, the menu included: 3, or the pin and the menu on phone-sized screens. */
export function rowActionsSlotsFor(breakpoints: { sm: boolean }): number {
  return breakpoints.sm ? 2 : 3;
}

/** Whether `action` opens its own menu (a `GridRowMenuAction`) instead of running on click. */
export function isRowMenuAction(action: GridRowAction | GridRowMenuAction): action is GridRowMenuAction {
  return "actions" in action;
}

/**
 * How a row's actions split: `icons` before the pin (always an icon, never in the menu), then the "overflow" menu if
 * any actions are left over. The icons, pin included, fit in `visibleCount`. `overflowOnly` actions skip the icons
 * and go straight to the menu; the rest fill the icons in order.
 *
 * Menu actions (`GridRowMenuAction`s) are like the pin: always icons, in their listed order, taking icon slots first,
 * even past `visibleCount`. They never move into the "overflow" menu, because it doesn't support submenus yet.
 *
 * So a row can draw more buttons than the column is sized for (`rowActionsSlotsFor`), i.e. a menu action, the pin,
 * and the "overflow" menu on phone-sized screens, or several menu actions on any screen, and the extra buttons
 * overflow the cell. For now we leave it to design to avoid those combinations rather than handling them here.
 *
 * The menu never holds just one action: a lone leftover action (`overflowOnly` or not) takes the menu's slot as an
 * icon instead. So without the pin on phone-sized screens, a single action is an icon, and two or more all go in the menu.
 */
export function splitRowActions(
  actions: (GridRowAction | GridRowMenuAction)[],
  pinnable: boolean,
  visibleCount: number,
): { icons: (GridRowAction | GridRowMenuAction)[]; menu: GridRowAction[] } {
  const regular = actions.filter((a): a is GridRowAction => !isRowMenuAction(a));
  const menuActionCount = actions.length - regular.length;
  const fits = Math.max(0, visibleCount - (pinnable ? 1 : 0) - menuActionCount);
  const regularIcons: (GridRowAction | GridRowMenuAction)[] = regular.filter((a) => !a.overflowOnly).slice(0, fits);
  const menu = regular.filter((a) => !regularIcons.includes(a));
  if (menu.length === 1) return { icons: actions, menu: [] };
  return { icons: actions.filter((a) => isRowMenuAction(a) || regularIcons.includes(a)), menu };
}

/** Width of the actions column for `slots` icon buttons. */
export function rowActionsColumnPx(slots: number): number {
  return rowActionsCellPaddingPx * 2 + slots * rowActionButtonPx + (slots - 1) * rowActionGapPx;
}

/** Whether rows of `kind` get a pin from `rowActionsColumn`'s `pinnable`. Reserved kinds never do. */
export function isKindPinnable(pinnable: boolean | readonly string[] | undefined, kind: string): boolean {
  if (reservedRowKinds.includes(kind)) return false;
  return pinnable === true || (Array.isArray(pinnable) && pinnable.includes(kind));
}

/** Resolves a row's `rowActionsColumn` config: static, or computed from the row. Reserved rows never get one. */
export function resolveRowActions<R extends Kinded>(
  def: RowActionsColumnDef<R>,
  row: GridDataRow<R>,
  api: GridTableApi<R>,
): GridRowActionsConfig {
  if (reservedRowKinds.includes(row.kind)) return {};
  const config = (def as Record<string, unknown>)[row.kind];
  return (typeof config === "function" ? config(row.data, { row, api }) : config) ?? {};
}
