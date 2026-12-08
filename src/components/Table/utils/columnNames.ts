import { camelCase } from "change-case";
import type { GridColumn, Kinded } from "src/components/Table/types";

/**
 * A column's `name` if it has one, or else its `header` when that's a non-empty string.
 *
 * Only a string `name` counts: on method-missing proxies like `selectColumn`, reading `name` returns a cell renderer.
 */
export function getColumnNameOrHeader(column: { name?: unknown; header?: unknown }): string | undefined {
  if (typeof column.name === "string") return column.name;
  return typeof column.header === "string" && column.header.length > 0 ? column.header : undefined;
}

/** `{ name }` to assign when `name` is unset but a string `header` can stand in, otherwise nothing. */
export function withDefaultName(column: { name?: unknown; header?: unknown }): { name?: string } {
  if (typeof column.name === "string") return {};
  const name = getColumnNameOrHeader(column);
  // Never assign `name: undefined`, it would shadow a proxy's method-missing fallback
  return name === undefined ? {} : { name };
}

/**
 * Fills in each column's `name` from a string header, and gives each column without an `id` one from its name,
 * i.e. "Plan Code" -> `planCode`.
 *
 * Used where every column needs a stable `id`, like GridTableLayout's Edit Columns. Mutates the columns,
 * like `assignDefaultColumnIds`, so proxies keep working.
 */
export function deriveColumnIds<T extends Kinded>(columns: GridColumn<T>[]): GridColumn<T>[] {
  const usedIds = new Set(columns.flatMap((c) => (c.id ? [c.id] : [])));
  for (const column of columns) {
    Object.assign(column, withDefaultName(column));
    if (column.id) continue;
    const name = getColumnNameOrHeader(column);
    const derivedId = name ? camelCase(name) : undefined;
    // No usable name (or one like "%" that camelCases to ""), so leave it for GridTableLayout's validation error
    if (!derivedId) continue;
    if (usedIds.has(derivedId)) {
      throw new Error(
        `Column "${name}" derives the id "${derivedId}", which another column already uses. Set its \`id\`.`,
      );
    }
    usedIds.add(derivedId);
    column.id = derivedId;
  }
  return columns;
}
