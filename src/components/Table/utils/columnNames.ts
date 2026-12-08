import { camelCase } from "change-case";
import type { GridColumn, Kinded } from "src/components/Table/types";

/**
 * A column's `name`, or else its `header` when that's a non-empty string.
 *
 * Only a string `name` counts: on method-missing proxies like `selectColumn`, reading `name` returns a cell renderer.
 */
export function defaultColumnName(column: { name?: unknown }): string | undefined {
  if (typeof column.name === "string") return column.name;
  const header = (column as { header?: unknown }).header;
  return typeof header === "string" && header.length > 0 ? header : undefined;
}

/** `{ name }` to assign when `name` is unset but a string `header` can stand in, otherwise nothing. */
export function withDefaultName(column: { name?: unknown }): { name?: string } {
  if (typeof column.name === "string") return {};
  const name = defaultColumnName(column);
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
    const name = defaultColumnName(column);
    const id = name && camelCase(name);
    if (!id) continue;
    if (usedIds.has(id)) {
      throw new Error(`Column "${name}" derives the id "${id}", which another column already uses. Set its \`id\`.`);
    }
    usedIds.add(id);
    column.id = id;
  }
  return columns;
}
