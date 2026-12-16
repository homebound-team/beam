import { type JSX, type ReactNode, useMemo, useState } from "react";
import type { OptionsOrLoad } from "src/inputs/internal/selectFieldHelpers";
import { BaseMenuSelectField } from "src/inputs/MenuSelectField/internal/BaseMenuSelectField";
import {
  menuOptionChildren,
  optionsHaveChildren,
  treeSelectResponse,
} from "src/inputs/MenuSelectField/internal/nestedOptions";
import type {
  MenuSelectFieldBaseProps,
  MixedValueCounts,
  SelectionView,
  TreeSelectionDisplay,
} from "src/inputs/MenuSelectField/types";
import type { NestedOption, TreeSelectResponse } from "src/inputs/TreeSelectField/utils";
import type { Value } from "src/inputs/Value";

export type MenuMultiSelectFieldProps<O, V extends Value> = Omit<MenuSelectFieldBaseProps<O, V>, "options"> & {
  /** Flat `O[]`, or `NestedOption<O>[]` when a row has `children`. `{ current, load, options }` loads either list. */
  options: OptionsOrLoad<O> | OptionsOrLoad<NestedOption<O>>;
  /** Selected values. With nested options, a parent selects its whole subtree, and a parent whose children are all selected is selected too. */
  values: V[];
  /** Values proposed by an AI model; puts the field in AI mode. */
  proposedValues?: V[];
  /**
   * Called with the new selection.
   *
   * With nested options, `values` and `opts` are every selected node, and `selection` also splits them into `all`, `leaf`, and `root`.
   * `selection` is `undefined` for flat options (and before lazy options load if neither `selectionDisplay` nor `defaultExpanded` is set).
   */
  onSelect: (values: V[], opts: O[], selection?: TreeSelectResponse<O, V>) => void;
  /** Nested options only. Which selections the closed field counts and lists as pills. @default all */
  selectionDisplay?: TreeSelectionDisplay;
  /** Nested options only. Start with every group open. Otherwise only groups holding a selection or a mixed value start open. @default false */
  defaultExpanded?: boolean;
  /** Content for each `selectionList` pill. Falls back to `getOptionMenuLabel`, then `getOptionLabel`. */
  getOptionPillLabel?: (opt: O) => ReactNode;
  /**
   * Lists `Add "<search>"` when the search matches no option label, ignoring case and accents.
   *
   * Choosing it passes the trimmed text without calling `onSelect`, so add the created option's value to `values`.
   *
   * In AI mode, `onSelect` commits the proposal first.
   */
  onAddNew?: (value: string) => void;
} & (
    | {
        /** How selections show in the closed field. @default inField */
        selectionView?: SelectionView;
        mixedValues?: never;
        mixedValueCounts?: never;
        onRemoveMixedValue?: never;
      }
    | {
        selectionView?: Exclude<SelectionView, "selectionList">;
        mixedValueCounts?: never;
        onRemoveMixedValue?: never;
      }
    | {
        selectionView: "selectionList";
        /** Required with `mixedValues`. Lists each one as a pill, grouped by how many records hold it. */
        mixedValueCounts: MixedValueCounts<V>;
        /** Adds an X to each mixed value's pill, the only way to remove a mixed value from every record. Drop `value` from `mixedValues` to clear its pill and dot. */
        onRemoveMixedValue?: (value: V) => void;
      }
  );

/**
 * Menu select that toggles several values and shows in-field pills by default.
 *
 * Options with `children` are a tree with expandable groups and cascading selection. Search is included when the list is longer than `searchOptionLimit`, or when `onSearch` or `onAddNew` is set. See `MenuMultiSelectField.mdx`.
 */
export function MenuMultiSelectField<O, V extends Value>(props: MenuMultiSelectFieldProps<O, V>): JSX.Element {
  const { onSelect, options, autoSort, selectionDisplay, defaultExpanded, ...rest } = props;
  const hasTreeProps = selectionDisplay !== undefined || defaultExpanded !== undefined;
  const hasNestedOptions = useMemo(() => (hasTreeProps ? true : optionsHaveChildren(options)), [hasTreeProps, options]);
  const [sawNested, setSawNested] = useState(hasNestedOptions);
  // Keep tree mode across `onSearch` pages that only return leaves or empty results.
  if (hasNestedOptions && !sawNested) setSawNested(true);
  const nested = hasNestedOptions || sawNested;
  return (
    <BaseMenuSelectField
      {...rest}
      options={options}
      autoSort={autoSort ?? !nested}
      selectionMode="multiple"
      tree={
        nested
          ? {
              getChildren: menuOptionChildren,
              display: selectionDisplay ?? "all",
              defaultExpanded: defaultExpanded ?? false,
            }
          : undefined
      }
      onCommit={(values, opts) => {
        if (nested) onSelect(values, opts, treeSelectResponse(values, opts));
        else onSelect(values, opts);
      }}
    />
  );
}
