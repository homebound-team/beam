import type { JSX } from "react";
import { BaseMenuSelectField } from "src/inputs/MenuSelectField/internal/BaseMenuSelectField";
import type { MenuSelectFieldBaseProps, MixedValueCounts, SelectionView } from "src/inputs/MenuSelectField/types";
import type { Value } from "src/inputs/Value";

export type MenuMultiSelectFieldProps<O, V extends Value> = MenuSelectFieldBaseProps<O, V> & {
  values: V[];
  /** Values proposed by an AI model; puts the field in AI mode. */
  proposedValues?: V[];
  onSelect: (values: V[], opts: O[]) => void;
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
        /** Required with `mixedValues`. Lists each one as a pill, captioned with how many records hold it. */
        mixedValueCounts: MixedValueCounts<V>;
        /** Adds an X to each mixed value's pill, the only way to remove a mixed value from every record. Drop `value` from `mixedValues` to clear its pill and dot. */
        onRemoveMixedValue?: (value: V) => void;
      }
  );

/** Menu select that toggles several values and shows in-field pills by default. Search is included when the list is longer than `searchOptionLimit`, or when `onSearch` or `onAddNew` is set. See `MenuMultiSelectField.mdx`. */
export function MenuMultiSelectField<O, V extends Value>(props: MenuMultiSelectFieldProps<O, V>): JSX.Element {
  const { onSelect, ...rest } = props;
  return <BaseMenuSelectField {...rest} selectionMode="multiple" onCommit={onSelect} />;
}
