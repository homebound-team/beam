import { useEffect, useMemo, useRef, useState } from "react";
import type { FilterDefs, FilterImpls } from "src/components/Filters/types";
import { useModalContext } from "src/components/Modal/ModalContext";
import { useSessionStorage } from "src/hooks/useSessionStorage";
import type { AnyObject } from "src/types";
import { safeEntries, safeKeys } from "src/utils/helpers";
import { JsonParam, useQueryParams } from "use-query-params";

export type UseFilterProps<F> = {
  filterDefs: FilterDefs<F>;
  /** Opts in to persistence: session storage under this key, and the query string outside a modal. */
  storageKey?: string;
};

type FilterHook<F> = {
  filter: F;
  setFilter: (filter: F) => void;
};

/**
 * Holds filter state, initialized from each filter's `defaultValue`.
 *
 * Without a `storageKey` the filter stays in component state, with no session storage and no query string.
 */
export function useFilter<F>({ storageKey, filterDefs }: UseFilterProps<F>): FilterHook<F> {
  const { inModal } = useModalContext();
  const persists = storageKey !== undefined;
  // Only a page filter with a key syncs to the query string. A modal ignores the page query.
  const syncsQueryString = persists && !inModal;
  const filterImpls = useMemo(
    () => Object.fromEntries(safeEntries(filterDefs).map(([key, def]) => [key, def(key as string)])) as FilterImpls<F>,
    [filterDefs],
  );
  const filterKeys = useMemo(() => Object.keys(filterImpls) as (keyof F)[], [filterImpls]);
  const defaultFilter = useMemo(
    () =>
      Object.fromEntries(
        safeEntries(filterImpls)
          .filter(([, def]) => def.defaultValue !== undefined)
          .map(([key, def]) => [key, def.defaultValue]),
      ),
    [filterImpls],
  );
  // The state for a filter without a `storageKey`. The hooks below can't be skipped, so with no key they
  // are given `undefined` and the persisted work stays trivial.
  const [localFilter, setLocalFilter] = useState<F>(defaultFilter as F);
  const [{ filter: pageQueryParamsFilter }, setQueryParams] = useQueryParams({ filter: JsonParam });
  const queryParamsFilter = syncsQueryString ? pageQueryParamsFilter : undefined;
  const [storedFilter, setStoredFilter] = useSessionStorage<unknown>(
    storageKey,
    persists ? (dehydrateFilter(filterImpls, defaultFilter as F) ?? defaultFilter) : undefined,
  );
  const isQueryParamFilterValid = hasValidFilterKeys(queryParamsFilter, filterKeys);
  // `use-query-params` / session storage can hand us fresh object identities even when the
  // underlying filter contents have not changed. We normalize them through a serialized snapshot
  // so downstream `useMemo`s can key off content changes instead of identity churn.
  const serializedQueryParamsFilter = useMemo(() => JSON.stringify(queryParamsFilter), [queryParamsFilter]);
  const serializedStoredFilter = useMemo(() => JSON.stringify(storedFilter), [storedFilter]);
  const queryParamsFilterSnapshot = useMemo(
    () => parseSerializedValue(serializedQueryParamsFilter),
    [serializedQueryParamsFilter],
  );
  const storedFilterSnapshot = useMemo(() => parseSerializedValue(serializedStoredFilter), [serializedStoredFilter]);
  const hydratedQueryParamsFilter = useMemo(
    () => (isQueryParamFilterValid ? hydrateFilter(filterImpls, queryParamsFilterSnapshot) : undefined),
    [filterImpls, isQueryParamFilterValid, queryParamsFilterSnapshot],
  );
  const hydratedStoredFilter = useMemo(
    () =>
      hasValidFilterKeys(storedFilterSnapshot as F, filterKeys)
        ? hydrateFilter(filterImpls, storedFilterSnapshot)
        : undefined,
    [filterImpls, filterKeys, storedFilterSnapshot],
  );
  // Query params win over session storage when they sync. Keep the returned object reference stable
  // for logically-equal filters. Callers frequently put `filter` into effect dependency arrays, so a
  // fresh object every render can cause rerender loops.
  const persistedRawFilter = syncsQueryString
    ? (hydratedQueryParamsFilter ?? hydratedStoredFilter ?? (defaultFilter as F))
    : (hydratedStoredFilter ?? (defaultFilter as F));
  const persistedStableFilter = useStableValue(persistedRawFilter, persists);
  const filter = persists ? persistedStableFilter : localFilter;

  const setPersistedFilter = (next: F) => {
    const dehydrated = dehydrateFilter(filterImpls, next);
    if (!syncsQueryString) {
      setStoredFilter(dehydrated);
      return;
    }
    setQueryParams({ filter: dehydrated });
  };
  const setFilter = persists ? setPersistedFilter : setLocalFilter;

  useEffect(
    () => {
      if (!syncsQueryString) return;
      if (queryParamsFilter === undefined) {
        // if there is no filter in the query params, use stored filter
        // "replaceIn" replaces the url in history instead of creating a new history item
        // back button will go to previous url
        setQueryParams({ filter: storedFilter }, "replaceIn");
      } else if (!isQueryParamFilterValid) {
        // if there are invalid query params, fallback to the default filters
        setQueryParams({ filter: dehydrateFilter(filterImpls, defaultFilter as F) }, "replaceIn");
      } else if (JSON.stringify(queryParamsFilter) !== JSON.stringify(storedFilter)) {
        // if there is a valid filter in query params and its different from the
        // current storedFilter, use query params filter
        setStoredFilter(queryParamsFilter);
      }
    },
    // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncsQueryString, storedFilter, setStoredFilter, setQueryParams, queryParamsFilter],
  );

  return { setFilter, filter };
}

// check for valid filter keys in the query params
function hasValidFilterKeys<F>(queryParamsFilter: F, definedKeys: (keyof F)[]): queryParamsFilter is F {
  return !!queryParamsFilter && safeKeys(queryParamsFilter).every((key) => definedKeys.includes(key as keyof F));
}

/** Rebuilds persisted filter values via each filter's hydrate hook so rich runtime values can round-trip safely. */
function hydrateFilter<F>(filterImpls: FilterImpls<F>, value: unknown): F | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const hydratedEntries: [string, unknown][] = [];
  safeEntries(value as AnyObject).forEach(([key, rawValue]) => {
    const filter = filterImpls[key as keyof F];
    // Ignore unknown keys so old query params / session state keep working after filter definitions change.
    if (!filter) return;
    const hydratedValue = filter.hydrate
      ? filter.hydrate(rawValue)
      : (rawValue as Exclude<F[keyof F], null | undefined> | undefined);
    // Dropping undefined lets filters reject stale or invalid persisted values without leaving partial state behind.
    if (hydratedValue !== undefined) {
      hydratedEntries.push([key, hydratedValue]);
    }
  });
  return Object.fromEntries(hydratedEntries) as F;
}

/** Converts runtime filter values into the JSON-safe shape we store in query params and session storage. */
function dehydrateFilter<F>(filterImpls: FilterImpls<F>, value: F | undefined): unknown {
  if (!value) return value;
  return Object.fromEntries(
    safeEntries(value as AnyObject).map(([key, rawValue]) => {
      const filter = filterImpls[key as keyof F];
      return [
        key,
        // Let each filter own serialization so persisted state stays stable for non-plain JSON values like PlainDate.
        filter?.dehydrate ? filter.dehydrate(rawValue as Exclude<F[keyof F], null | undefined> | undefined) : rawValue,
      ];
    }),
  );
}

function parseSerializedValue(value: string | undefined): unknown {
  return value === undefined ? undefined : JSON.parse(value);
}

function useStableValue<T>(value: T, enabled: boolean): T {
  // Preserve the previous object identity until the serialized contents actually change.
  // This keeps hook consumers from seeing spurious dependency changes for equivalent filters.
  const stableValue = useRef(value);
  const stableKey = useRef<string | undefined>(undefined);
  if (!enabled) return value;
  const nextKey = JSON.stringify(value);
  if (stableKey.current !== nextKey) {
    stableValue.current = value;
    stableKey.current = nextKey;
  }
  return stableValue.current;
}
