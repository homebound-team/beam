import type { JSX } from "react";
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
   */
  onSelect: (values: V[], opts: O[], selection?: TreeSelectResponse<O, V>) => void;
  /** Nested options only. Which selections the closed field counts and lists as pills. @default all */
  selectionDisplay?: TreeSelectionDisplay;
  /** Nested options only. Start with every group open. Otherwise only groups holding a selection start open. @default false */
  defaultExpanded?: boolean;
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
      }
    | { selectionView?: Exclude<SelectionView, "selectionList">; mixedValueCounts?: never }
    | {
        selectionView: "selectionList";
        /** Required with `mixedValues`. Lists each one as a read-only pill, captioned with how many records hold it. */
        mixedValueCounts: MixedValueCounts<V>;
      }
  );

/**
 * Menu select that toggles several values and shows in-field pills by default.
 *
 * Options with `children` are a tree with expandable groups and cascading selection. Search is included when the list is longer than `searchOptionLimit`, or when `onSearch` or `onAddNew` is set. See `MenuMultiSelectField.mdx`.
 */
export function MenuMultiSelectField<O, V extends Value>(props: MenuMultiSelectFieldProps<O, V>): JSX.Element {
  const { onSelect, options, autoSort, selectionDisplay = "all", defaultExpanded = false, ...rest } = props;
  const nested = optionsHaveChildren(options);
  return (
    <BaseMenuSelectField
      {...rest}
      options={options}
      autoSort={autoSort ?? !nested}
      selectionMode="multiple"
      tree={nested ? { getChildren: menuOptionChildren, display: selectionDisplay, defaultExpanded } : undefined}
      onCommit={(values, opts) => {
        if (nested) onSelect(values, opts, treeSelectResponse(values, opts));
        else onSelect(values, opts);
      }}
    />
  );
}
