import type { ReactNode } from "react";
import type { PresentationFieldProps } from "src/components/PresentationContext";
import type { OptionsOrLoad } from "src/inputs/internal/selectFieldHelpers";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";
import type { Value } from "src/inputs/Value";

/** Props shared by `MenuSelectField` and `MenuMultiSelectField`. */
export type MenuSelectFieldBaseProps<O, V extends Value> = {
  label: string;
  /** The full list, or the selected option plus a loader fired the first time the menu opens. */
  options: OptionsOrLoad<O>;
  /** Defaults to `option.id`. */
  getOptionValue?: (opt: O) => V;
  /** String used in the trigger and the option's accessible name. Defaults to `option.name`. */
  getOptionLabel?: (opt: O) => string;
  /** Custom content for the menu row. Falls back to `getOptionLabel`. `isUnsetOpt` is true for the `unsetLabel` row. */
  getOptionMenuLabel?: (opt: O, isUnsetOpt: boolean) => ReactNode;
  /** Extra text the menu search matches, in addition to `getOptionLabel`. */
  getOptionSearchText?: (opt: O) => string | readonly string[];
  /** Tooltip on the option's menu row, e.g. which records hold it. A disabled option shows its reason instead. */
  getOptionTooltip?: (opt: O) => ReactNode;
  /** Sort options by `getOptionLabel`. On by default, and off when an option has `children`. */
  autoSort?: boolean;
  /** Debounced menu search text. The caller replaces `options` and should keep `mixedValues` in that list. Closing calls this with `""`. */
  onSearch?: (search: string) => void;
  disabledOptions?: (V | { value: V; reason: string })[];
  /** Values some, but not all, of the edited records hold. Unselected ones get a dot, and the field reads "Mixed" (a single select only until something is picked). */
  mixedValues?: V[];
  /** Shown in the field when nothing is selected, e.g. "All". */
  nothingSelectedText?: string;
  placeholder?: string;
  /** Placeholder for the search input inside the menu. */
  searchPlaceholder?: string;
  /** Whether the field is disabled. If a ReactNode, it's shown as the disabled reason in a tooltip. */
  disabled?: boolean | ReactNode;
  /** Whether the field is read-only. If a ReactNode, it's shown as the read-only reason in a tooltip. */
  readOnly?: boolean | ReactNode;
  required?: boolean;
  errorMsg?: string;
  helperText?: string | ReactNode;
  /** Adds tooltip for the field, shown via an info icon beside the label unless the label is hidden or inline. */
  tooltip?: ReactNode;
  onFocus?: VoidFunction;
  onBlur?: VoidFunction;
} & Pick<
  PresentationFieldProps,
  | "labelStyle"
  | "compact"
  | "borderless"
  | "borderOnHover"
  | "fullWidth"
  | "visuallyDisabled"
  | "errorInTooltip"
  | "inputStylePalette"
>;

export type MenuSelectFieldProps<O, V extends Value> = Omit<MenuSelectFieldBaseProps<O, V>, "options"> & {
  /** Flat `O[]`, or `NestedOption<O>[]` when a row has `children`. `{ current, load, options }` loads either list. */
  options: OptionsOrLoad<O> | OptionsOrLoad<NestedOption<O>>;
  value: V | undefined;
  /** Value proposed by an AI model; puts the field in AI mode. */
  proposedValue?: V;
  onSelect: (value: V | undefined, opt: O | undefined) => void;
  /** `unsetLabel` row that clears the field. Stays first when options are sorted. Unlike `nothingSelectedText`, it is a selectable option. */
  unsetLabel?: string;
  /**
   * Lists `Add "<search>"` when the search matches no option label, ignoring case and accents.
   *
   * Choosing it passes the trimmed text without calling `onSelect`, so set `value` to the created option.
   */
  onAddNew?: (value: string) => void;
};

/** Selection contract the single and multi fields pass into the shared menu. */
export type MenuSelectControllerProps<O, V extends Value> = MenuSelectFieldBaseProps<O, V> & {
  selectionMode: "single" | "multiple";
  values: V[];
  /** Values proposed by an AI model; puts the field in AI mode. */
  proposedValues?: V[];
  /** For a tree, receives every selected value, including cascaded parents and children. */
  onCommit: (values: V[], opts: O[]) => void;
  /** How selections show in the closed field. Multiple selection only. @default inField */
  selectionView?: SelectionView;
  /** Multiple selection with `selectionList` only. */
  mixedValueCounts?: MixedValueCounts<V>;
  /** Multiple selection with `mixedValueCounts` only. */
  onRemoveMixedValue?: (value: V) => void;
  /** Multiple selection only. Content for each `selectionList` pill. */
  getOptionPillLabel?: (opt: O) => ReactNode;
  /** Single select only. `unsetLabel` row that commits `undefined`. */
  unsetLabel?: string;
  /** Single and multi select. */
  onAddNew?: (value: string) => void;
  /** Makes `options` the roots of a tree. Multiple selection expands groups and cascades. Single selection lists every node and shows the path. */
  tree?: MenuSelectTreeConfig<O>;
};

/** Groups a `selectionList` under "Applied to all <subject>." and one "Applied to X of Y <subject>." caption per count. */
export type MixedValueCounts<V extends Value> = {
  /** How many records the field edits. */
  total: number;
  /** Noun for those records, e.g. "lines". */
  subject: string;
  /** How many of those records hold `value`. */
  getCount: (value: V) => number;
};

/** Which selected options to surface: every one, only leaves, or only the highest selected ancestors. */
export type TreeSelectionDisplay = "all" | "leaf" | "root";

/**
 * How a multi select shows its selections in the closed field.
 *
 * - `inField`: the count badge, plus read-only pills inside the field that wrap onto more lines. Use it when option labels are short. (default)
 * - `badgeOnly`: a count badge. Use it in filters, or anywhere there is no room to list selections inline.
 * - `selectionList`: a `SelectedOptionPillList` below the field. Use it for long or composite labels, such as a code and a name.
 */
export type SelectionView = "badgeOnly" | "inField" | "selectionList";

export type MenuSelectTreeConfig<O> = {
  getChildren: (opt: O) => readonly O[] | undefined;
  /** Multiple selection only. Which selections the closed field counts. */
  display?: TreeSelectionDisplay;
  /** Multiple selection only. Groups start open. Otherwise only groups holding a selection or a mixed value start open. */
  defaultExpanded?: boolean;
};

/** A rendered menu row. `key` identifies the row and `valueKey` identifies the option, so one option can show up more than once. */
export type MenuOptionItem<O> = {
  /** Unique in the list. A flat list will use its "stringified" value as the key. Nested lists could have the same value under multiple groups.
   * For instance, a single option under two different groups gets one path per tag, e.g. `"rough-in/task-1"` and `"electrical/task-1"`. */
  key: string;
  /** Result of `valueToKey(value)`. In a flat list, `valueKey === key`. In a nested list, `valueKey` may be repeated. Selected under one path will select under all paths. */
  valueKey: string;
} & (
  | { option: O }
  | {
      /** The `onAddNew` row's trimmed search. */
      addNew: string;
    }
);
