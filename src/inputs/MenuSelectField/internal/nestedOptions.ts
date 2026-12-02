import type { OptionsOrLoad } from "src/inputs/internal/selectFieldHelpers";
import { bucketTreeSelection } from "src/inputs/MenuSelectField/internal/nestedRows";
import type { NestedOption, TreeSelectResponse } from "src/inputs/TreeSelectField/utils";
import type { Value } from "src/inputs/Value";

/** Whether any listed option has `children`, which makes the menu a tree. Also checks a loader's `current` and loaded `options`. */
export function optionsHaveChildren<O>(options: OptionsOrLoad<O> | OptionsOrLoad<NestedOption<O>>): boolean {
  const list = Array.isArray(options)
    ? options
    : [
        ...(options.current === undefined ? [] : Array.isArray(options.current) ? options.current : [options.current]),
        ...(options.options ?? []),
      ];
  return list.some((option) => isNestedOption(option) && (option.children?.length ?? 0) > 0);
}

/** `children` from a `NestedOption`. A flat option has none. Module-level so a new `tree` object does not rebuild the menu index. */
export function menuOptionChildren<O>(option: O): readonly O[] | undefined {
  return isNestedOption(option) ? option.children : undefined;
}

/** Buckets every selected node into `all`, `leaf`, and `root`. `values` and `opts` are aligned and in tree order. */
export function treeSelectResponse<O, V extends Value>(values: V[], opts: O[]): TreeSelectResponse<O, V> {
  const valuesByOption = new Map(opts.map((option, index) => [option, values[index]]));
  const buckets = bucketTreeSelection(opts, menuOptionChildren);
  const withValues = (options: O[]) => ({
    values: options.map((option) => valuesByOption.get(option)!),
    options,
  });
  return { all: withValues(buckets.all), leaf: withValues(buckets.leaf), root: withValues(buckets.root) };
}

function isNestedOption<O>(option: O): option is NestedOption<O> {
  return typeof option === "object" && option !== null && "children" in option && Array.isArray(option.children);
}
