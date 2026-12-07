import type { FilterDefs } from "src/components/Filters/types";
import { useFilter } from "src/hooks/useFilter";

export type UsePersistedFilterProps<F> = {
  filterDefs: FilterDefs<F>;
  storageKey: string;
};

/** @deprecated Use `useFilter` with a `storageKey`. */
export function usePersistedFilter<F>(props: UsePersistedFilterProps<F>): ReturnType<typeof useFilter<F>> {
  return useFilter<F>(props);
}
