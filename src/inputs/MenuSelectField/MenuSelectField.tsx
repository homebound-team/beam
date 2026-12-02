import { type JSX, useMemo } from "react";
import { unsetOption } from "src/inputs/internal/selectFieldHelpers";
import { BaseMenuSelectField } from "src/inputs/MenuSelectField/internal/BaseMenuSelectField";
import { menuOptionChildren, optionsHaveChildren } from "src/inputs/MenuSelectField/internal/nestedOptions";
import type { MenuSelectFieldProps } from "src/inputs/MenuSelectField/types";
import type { Value } from "src/inputs/Value";

/** Select whose trigger shows the value and opens a menu.
 *
 * Options with `children` are a tree: every node stays visible, and the trigger shows the path. Search is included when the list is longer than `searchOptionLimit`, or when `onSearch` or `onAddNew` is set. See `MenuSelectField.mdx`. */
export function MenuSelectField<O, V extends Value>(props: MenuSelectFieldProps<O, V>): JSX.Element {
  const { value, proposedValue, onSelect, unsetLabel, options, autoSort, ...rest } = props;
  const nested = useMemo(() => optionsHaveChildren(options), [options]);
  // An empty value selects the `unsetLabel` row, so the trigger shows `unsetLabel` and the row is checked.
  const values = useMemo(() => {
    if (value !== undefined) return [value];
    return unsetLabel ? [undefined as V] : [];
  }, [value, unsetLabel]);
  const proposedValues = useMemo(() => (proposedValue === undefined ? undefined : [proposedValue]), [proposedValue]);
  return (
    <BaseMenuSelectField
      {...rest}
      options={options}
      unsetLabel={unsetLabel}
      autoSort={autoSort ?? !nested}
      selectionMode="single"
      values={values}
      proposedValues={proposedValues}
      // A hierarchy uses the shared tree menu: every node stays listed and the trigger shows the path. A flat list omits this, so its rows stay regular and it still sorts.
      tree={nested ? { getChildren: menuOptionChildren } : undefined}
      onCommit={(next, opts) => {
        const option = opts[0];
        // The `unsetLabel` row is a sentinel. Callers receive `undefined` for both the value and the option.
        onSelect(next[0], option === unsetOption ? undefined : option);
      }}
    />
  );
}
