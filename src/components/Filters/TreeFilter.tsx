import type { JSX } from "react";
import { BaseFilter } from "src/components/Filters/BaseFilter";
import { resolveTreeSelectedFilterLabel } from "src/components/Filters/selectedFilterLabelUtils";
import type { Filter, SelectedFilterLabelValue } from "src/components/Filters/types";
import { MenuMultiSelectField } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import type { MenuSelectFieldBaseProps, SelectionView, TreeSelectionDisplay } from "src/inputs/MenuSelectField/types";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";
import type { Value } from "src/inputs/Value";
import type { TestIds } from "src/utils/useTestIds";

export type TreeFilterProps<O, V extends Value> = Omit<
  MenuSelectFieldBaseProps<NestedOption<O>, V>,
  "label" | "mixedValues"
> & {
  defaultValue?: V[];
  label?: string;
  /** Start with every group open. Otherwise only groups holding a selection start open. @default false */
  defaultExpanded?: boolean;
  /** How selections show in the closed filter. @default badgeOnly */
  selectionView?: SelectionView;
  /** Which selected values the filter stores: `"root"`, `"leaf"`, or `"all"`. @default "root" */
  filterBy?: TreeSelectionDisplay;
};

export function treeFilter<O, V extends Value>(props: TreeFilterProps<O, V>): (key: string) => Filter<V[]> {
  return (key) => new TreeFilter(key, props);
}

class TreeFilter<O, V extends Value> extends BaseFilter<V[], TreeFilterProps<O, V>> implements Filter<V[]> {
  formatSelectedFilterLabel(value: SelectedFilterLabelValue<V[]>): string | undefined {
    const { options } = this.props;
    const { getOptionValue, getOptionLabel } = optionReaders(this.props);
    return resolveTreeSelectedFilterLabel(options, getOptionValue, getOptionLabel, value);
  }

  render(
    value: V[] | undefined,
    setValue: (value: V[] | undefined) => void,
    tid: TestIds,
    inModal: boolean,
    vertical: boolean,
  ): JSX.Element {
    const {
      defaultValue,
      nothingSelectedText,
      filterBy = "root",
      defaultExpanded,
      selectionView = "badgeOnly",
      ...props
    } = this.props;
    return (
      <MenuMultiSelectField<NestedOption<O>, V>
        selectionView={selectionView}
        {...props}
        label={this.label}
        values={value ?? []}
        labelStyle={inModal ? "hidden" : !inModal && !vertical ? "inline" : "above"}
        selectionDisplay={filterBy}
        defaultExpanded={defaultExpanded}
        onSelect={(allValues, _opts, selection) => {
          // `selection` is set for nested options. A flat list has no parents or children, so every bucket is `allValues`.
          const values = selection ? selection[filterBy].values : allValues;
          setValue(values.length === 0 ? undefined : values);
        }}
        nothingSelectedText={nothingSelectedText ?? "All"}
        {...this.testId(tid)}
      />
    );
  }
}

function optionReaders<O, V extends Value>(props: TreeFilterProps<O, V>) {
  return {
    getOptionValue: props.getOptionValue ?? ((option: O) => (option as { id: V }).id),
    getOptionLabel: props.getOptionLabel ?? ((option: O) => (option as { name: string }).name),
  };
}
