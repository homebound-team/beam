import { Button } from "src/components/Button";
import type {
  DefinedFilterValue,
  Filter,
  FilterDefs,
  FilterImpls,
  SelectedFilterLabelValue,
} from "src/components/Filters/types";
import { filterTestIdPrefix, getActiveFilterCount, updateFilter } from "src/components/Filters/utils";
import { FilterPill } from "src/components/Pills/FilterPill/FilterPill";
import { Css } from "src/Css";
import type { Value } from "src/inputs/Value";
import { useContentInsetHandled } from "src/layouts/ContentInsetContext";
import { useDocumentScrollLayout } from "src/layouts/DocumentScrollLayoutContext";
import { pageContentPaddingX } from "src/layouts/layoutSpacing";
import { isDefined, maybeCall, safeEntries } from "src/utils/helpers";
import { useTestIds } from "src/utils/useTestIds";
import type { SearchBoxProps } from "./GridTableLayoutActions";
import { GroupByField, type GroupByFieldProps } from "./GroupByField";

type FilterPanelProps<F extends Record<string, unknown>, G extends Value = string> = {
  isOpen: boolean;
  groupBy?: GroupByFieldProps<G>;
  filterImpls: FilterImpls<F>;
  filter?: F;
  setFilter?: (filter: F) => void;
  /** A non-blank value shows as a `Search: “value”` pill ahead of the filter pills while closed. */
  search?: SearchBoxProps;
  onClear?: () => void;
};

export function FilterPanel<F extends Record<string, unknown>, G extends Value = string>(
  props: FilterPanelProps<F, G>,
) {
  return props.isOpen ? <FilterPanelOpen {...props} /> : <FilterPanelClosed {...props} />;
}

function FilterPanelOpen<F extends Record<string, unknown>, G extends Value = string>({
  groupBy,
  filterImpls,
  filter,
  setFilter,
  onClear,
}: Omit<FilterPanelProps<F, G>, "isOpen" | "search">) {
  const tid = useTestIds({}, filterTestIdPrefix);
  const inDocumentScrollLayout = useDocumentScrollLayout();
  const insetHandled = useContentInsetHandled();
  const withPagePadding = inDocumentScrollLayout && !insetHandled;
  const activeFilterCount = getActiveFilterCount(filter ?? {});
  const filterControls = filter && setFilter ? buildFilterControls(filterImpls, filter, setFilter, tid) : null;

  return (
    <div
      css={{
        ...Css.df.aic.gap1.sbwn.$,
        ...Css.ifSm.oxa.mw0.$,
        ...Css.ifMdAndUp.fww.$,
        ...(withPagePadding ? pageContentPaddingX : undefined),
      }}
    >
      {groupBy && (
        <div>
          <GroupByField {...groupBy} />
        </div>
      )}
      {filterControls}
      {activeFilterCount > 0 && (
        <Button label="Clear" variant="tertiary" onClick={() => maybeCall(onClear)} {...tid.clearBtn} />
      )}
    </div>
  );
}

function FilterPanelClosed<F extends Record<string, unknown>, G extends Value = string>({
  filterImpls,
  filter,
  setFilter,
  search,
  onClear,
}: Omit<FilterPanelProps<F, G>, "isOpen" | "groupBy">) {
  const tid = useTestIds({}, filterTestIdPrefix);
  const inDocumentScrollLayout = useDocumentScrollLayout();
  const insetHandled = useContentInsetHandled();
  const withPagePadding = inDocumentScrollLayout && !insetHandled;

  const pills = filter && setFilter ? getFilterPills(filterImpls, filter) : [];
  const searchPill = search?.value.trim() ? search : undefined;

  if (pills.length === 0 && !searchPill) return null;

  return (
    <div css={{ ...Css.df.gap1.aic.mw0.fww.$, ...(withPagePadding ? pageContentPaddingX : undefined) }}>
      {searchPill && (
        <FilterPill
          text={`Search: “${searchPill.value}”`}
          onClick={() => searchPill.onChange("")}
          {...tid.searchPill}
        />
      )}
      {pills.map((pill) => (
        <FilterPill
          key={pill.key}
          text={pill.label}
          onClick={() => setFilter?.(pill.nextFilter)}
          {...tid[`pill_${pill.key}`]}
        />
      ))}
      <Button label="Clear" variant="tertiary" onClick={() => maybeCall(onClear)} {...tid.clearBtn} />
    </div>
  );
}

export function buildFilterControls<F extends Record<string, unknown>>(
  filterImpls: FilterImpls<F>,
  filter: F,
  setFilter: (f: F) => void,
  testId: ReturnType<typeof useTestIds>,
) {
  const entries = safeEntries(filterImpls);
  const nonCheckbox = entries.filter(([_, f]) => !f.hideLabelInModal);
  const checkbox = entries.filter(([_, f]) => f.hideLabelInModal);
  return [...nonCheckbox, ...checkbox].map(([key, f]: [keyof F, Filter<any>]) => (
    <div key={key as string}>
      {f.render(filter[key], (value) => setFilter(updateFilter(filter, key, value)), testId, false, false)}
    </div>
  ));
}

export function buildFilterImpls<F extends Record<string, unknown>>(filterDefs: FilterDefs<F>): FilterImpls<F> {
  return Object.fromEntries(safeEntries(filterDefs).map(([key, fn]) => [key, fn(key as string)])) as FilterImpls<F>;
}

type FilterPillEntry<F> = {
  key: string;
  label: string;
  /** The filter with this value removed. */
  nextFilter: F;
};

/** One entry per selected filter value shown as a pill. */
export function getFilterPills<F extends Record<string, unknown>>(
  filterImpls: FilterImpls<F>,
  filter: F,
): FilterPillEntry<F>[] {
  return safeEntries(filterImpls).flatMap(([key, f]) => filterPillsForKey(key, f, filter));
}

function filterPillsForKey<F extends Record<string, unknown>, K extends keyof F>(
  key: K,
  f: FilterImpls<F>[K],
  filter: F,
): FilterPillEntry<F>[] {
  const value = filter[key];
  if (!isDefined(value)) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const label = f.formatSelectedFilterLabel(item as SelectedFilterLabelValue<DefinedFilterValue<F, K>>);
      if (!isDefined(label)) return [];
      const newArray = value.filter((v) => v !== item);
      return [
        {
          key: `${String(key)}_${item}`,
          label,
          nextFilter: updateFilter(filter, key, newArray.length > 0 ? (newArray as F[K]) : undefined),
        },
      ];
    });
  }

  const label = f.formatSelectedFilterLabel(value as SelectedFilterLabelValue<DefinedFilterValue<F, K>>);
  if (!isDefined(label)) return [];
  return [{ key: String(key), label, nextFilter: updateFilter(filter, key, undefined) }];
}
