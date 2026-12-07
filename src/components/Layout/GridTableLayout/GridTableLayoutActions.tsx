import { memo, type MutableRefObject, useMemo, useState } from "react";
import { BulkActionButton } from "src/components/BulkActionButton/BulkActionButton";
import { Button } from "src/components/Button";
import { ButtonGroup, type ButtonGroupButton } from "src/components/ButtonGroup";
import { CountBadge } from "src/components/CountBadge";
import type { FilterDefs, FilterImpls } from "src/components/Filters/types";
import { filterTestIdPrefix } from "src/components/Filters/utils";
import { type HeaderAction, HeaderActions } from "src/components/Headers/HeaderActions";
import { Icon } from "src/components/Icon";
import { IconButton } from "src/components/IconButton";
import { useModalContext } from "src/components/Modal/ModalContext";
import { SelectionSummaryPill } from "src/components/Pills/SelectionSummaryPill/SelectionSummaryPill";
import { EditColumnsButton } from "src/components/Table/components/EditColumnsButton";
import type { GridDataRow } from "src/components/Table/components/Row";
import { type TableView, ViewToggleButton } from "src/components/Table/components/ViewToggleButton";
import type { GridTableApi } from "src/components/Table/GridTableApi";
import type { GridColumn, Kinded } from "src/components/Table/types";
import { Css, Tokens } from "src/Css";
import { useBreakpoint } from "src/hooks/useBreakpoint";
import { useComputed } from "src/hooks/useComputed";
import { TextField } from "src/inputs/TextField";
import type { Value } from "src/inputs/Value";
import { useContentInsetHandled } from "src/layouts/ContentInsetContext";
import { useDocumentScrollLayout } from "src/layouts/DocumentScrollLayoutContext";
import { pageContentPaddingX } from "src/layouts/layoutSpacing";
import { maybeCall, pluralize } from "src/utils/helpers";
import { useTestIds } from "src/utils/useTestIds";
import { useDebouncedCallback } from "use-debounce";
import { StringParam, useQueryParams } from "use-query-params";
import { buildFilterControls, buildFilterImpls, FilterPanel, getFilterPills } from "./FilterPanel";
import { GroupByField, type GroupByFieldProps } from "./GroupByField";
import { useToolbarCompact } from "./useToolbarCompact";

export type SearchBoxProps = {
  onSearch: (filter: string) => void;
};

export type SearchBoxApi = {
  clear: VoidFunction;
};

export type GridTableBulkCta<R extends Kinded> = {
  /** The verb, e.g. "Assign" renders "Assign 3 Rows". Defaults to "Edit". */
  label?: string;
  onClick: (selectedRows: GridDataRow<R>[]) => void;
  /** Called after Clear deselects every row, for consumer-side cleanup (e.g. closing a side panel). */
  onClear?: () => void;
  /** Runs before Clear deselects anything; return (or resolve) `false` to keep the selection. Anything else clears. */
  onBeforeClear?: () => boolean | void | Promise<boolean | void>;
};

type GridTableLayoutActionsProps<
  F extends Record<string, unknown>,
  G extends Value = string,
  R extends Kinded = Kinded,
> = {
  filterDefs?: FilterDefs<F>;
  filter?: F;
  setFilter?: (filter: F) => void;
  groupBy?: GroupByFieldProps<G>;
  searchProps?: SearchBoxProps;
  hasHideableColumns?: boolean;
  columns?: GridColumn<R>[];
  /** When set, columns that share a name use one Edit Columns switch. */
  shareColumnVisibility?: boolean;
  api?: GridTableApi<R>;
  withCardView?: boolean;
  view?: TableView;
  setView?: (v: TableView) => void;
  clearFilters?: () => void;
  searchApi?: MutableRefObject<SearchBoxApi | undefined>;
  actions?: HeaderAction[];
  viewModeToggle?: ButtonGroupButton[];
  /** Shows the selection summary pill while any rows are selected. */
  selectionSummary?: boolean;
  /** Shows the bulk action button while any rows are selected, in place of the selection summary pill. */
  bulkCta?: GridTableBulkCta<R>;
  /** Opens the filter panel on first render. */
  defaultFiltersExpanded?: boolean;
};

function GridTableLayoutActionsComponent<
  F extends Record<string, unknown>,
  G extends Value = string,
  R extends Kinded = Kinded,
>(props: GridTableLayoutActionsProps<F, G, R>) {
  const {
    filter,
    setFilter,
    filterDefs,
    groupBy,
    searchProps,
    hasHideableColumns,
    columns,
    shareColumnVisibility,
    api,
    withCardView,
    view,
    setView,
    clearFilters,
    searchApi,
    actions,
    viewModeToggle,
    selectionSummary = false,
    bulkCta,
    defaultFiltersExpanded = false,
  } = props;
  const testId = useTestIds(props, "gridTableLayoutActions");
  // Separate prefix so inline filter controls match FilterPanel's `filter_*` test ids.
  const filterTid = useTestIds({}, filterTestIdPrefix);

  const showEditColumns = !!(hasHideableColumns && view === "list" && columns && api);
  const hasRightItems =
    ((selectionSummary || !!bulkCta) && !!api) ||
    !!viewModeToggle?.length ||
    showEditColumns ||
    (!!withCardView && view !== undefined && !!setView) ||
    !!actions?.length;
  const { sm: smBreakpoint } = useBreakpoint();
  // Below `sm`, or once the slots are within 40px of each other, use the mobile format.
  // Without a right slot there's no gap to measure, so the 40px rule doesn't apply.
  const { rowRef, leftRef, rightRef, compact } = useToolbarCompact(!smBreakpoint && hasRightItems);
  const sm = smBreakpoint || compact;
  const { inModal } = useModalContext();
  const inDocumentScrollLayout = useDocumentScrollLayout();
  const insetHandled = useContentInsetHandled();
  // An inset ancestor (e.g. CenteredLayout) already pads us in from the viewport edge.
  const withPagePadding = inDocumentScrollLayout && !insetHandled;
  const [showSearch, setShowSearch] = useState(false);
  const [showFilters, setShowFilters] = useState(defaultFiltersExpanded);

  const [{ search: initialValue }, setQueryParams] = useQueryParams({ search: StringParam });
  // A modal table must not read or write the page's `search` query param.
  const [searchValue, setSearchValue] = useState<string>(inModal ? "" : initialValue || "");
  const handleSearchDebounced = useDebouncedCallback((value: string) => {
    if (searchProps) {
      searchProps.onSearch(value);
      if (!inModal) setQueryParams({ search: value || undefined }, "replaceIn");
    }
  }, 300);

  const hasSearch = !!searchProps;
  const filterCount = Object.keys(filterDefs ?? {}).length;
  const hasGroupBy = !!groupBy;
  const controlCount = filterCount + (hasGroupBy ? 1 : 0);
  const hasFilterControls = controlCount > 0;
  // On desktop, at most two controls follow search: Group By stays inline, and the filters show inline only
  // while they fit alongside it. Otherwise they condense behind the Filter button. Mobile/modals nest everything.
  const canInline = !inModal && !sm;
  const groupByInline = canInline && hasGroupBy;
  const filtersInline = canInline && filterCount > 0 && controlCount <= 2 && !!(filter && setFilter);
  const showFilterPanel = (filterCount > 0 && !filtersInline) || (hasGroupBy && !groupByInline);
  const filterImpls = useMemo(() => (filterDefs ? buildFilterImpls(filterDefs) : ({} as FilterImpls<F>)), [filterDefs]);
  // Matches the pills in the collapsed filter panel: one per selected value, not one per filter.
  const activeFilterCount = useMemo(
    () => (filter ? getFilterPills(filterImpls, filter).length : 0),
    [filter, filterImpls],
  );
  // In the mobile format the toggle moves to the top of the columns menu, unless there's no columns menu to hold it
  const viewModeToggleInColumnsMenu = !!viewModeToggle?.length && sm && showEditColumns;

  const searchTextField = (
    <TextField
      label="Search"
      labelStyle="hidden"
      value={searchValue}
      onChange={(v) => {
        setSearchValue(v ?? "");
        handleSearchDebounced(v ?? "");
      }}
      placeholder="Search"
      clearable
      fullWidth
      startAdornment={<Icon icon="search" color={Tokens.OnSurfaceMuted} />}
    />
  );

  // Construct our SearchBoxApi to give callers (e.g. the empty state's "Clear Filters" button, which
  // lives outside this component) an imperative way to reset the search box.
  if (searchApi) {
    searchApi.current = {
      clear: () => {
        handleSearchDebounced.cancel(); // discard any in-flight debounce so it can't reintroduce the stale value
        setSearchValue("");
        if (!inModal) setQueryParams({ search: undefined }, "replaceIn");
      },
    };
  }

  return (
    <div css={Css.df.fdc.gap1.pt3.pb2.if(view === "card").pb3.$}>
      <div
        ref={rowRef}
        css={{
          // Holds the row at the 40px button height, so a pill alone in it doesn't shift the table when it appears
          ...Css.df.gap1.jcsb.if(selectionSummary || !!bulkCta).mhPx(40).$,
          ...(withPagePadding ? pageContentPaddingX : undefined),
        }}
        {...testId.toolbar}
      >
        <div ref={leftRef} css={Css.df.fs0.gapPx(12).aic.$}>
          {/* Large screen: 244px inline search field */}
          {!sm && hasSearch && <div css={Css.wPx(244).$}>{searchTextField}</div>}

          {/* Small screen: search icon toggle */}
          {sm && hasSearch && (
            <IconButton
              variant="outline"
              icon={searchValue ? "searchBadged" : "search"}
              label="Search"
              onClick={() => setShowSearch(!showSearch)}
              active={showSearch}
              {...testId.searchButton}
            />
          )}

          {/* Small screen: filter icon toggle */}
          {sm && hasFilterControls && (
            <IconButton
              variant="outline"
              icon={activeFilterCount > 0 ? "filterBadged" : "filter"}
              label="Filter"
              onClick={() => setShowFilters(!showFilters)}
              active={showFilters}
              {...testId.filterSmallButton}
            />
          )}

          {/* Desktop: filters inline when they fit, else the Filter button */}
          {filtersInline && filter && setFilter && buildFilterControls(filterImpls, filter, setFilter, filterTid)}
          {!sm && showFilterPanel && (
            <Button
              label="Filter"
              icon="filter"
              size="md"
              endAdornment={
                <div css={Css.df.aic.gap1.$}>
                  {activeFilterCount > 0 && <CountBadge count={activeFilterCount} />}
                  <Icon icon={showFilters ? "chevronUp" : "chevronDown"} />
                </div>
              }
              variant="secondaryBlack"
              onClick={() => setShowFilters(!showFilters)}
              active={showFilters}
              {...testId.filterButton}
            />
          )}

          {/* Desktop: Group By sits to the right of the filters */}
          {groupByInline && groupBy && (
            // Wrapping in a div to prevent the GroupByField from growing unnecessarily. The MenuSelectField has a `w100` width, which caused it to take up more space than necessary on this row.
            <div>
              <GroupByField {...groupBy} />
            </div>
          )}

          {/* Inline filters have no panel to clear them from */}
          {filtersInline && activeFilterCount > 0 && (
            <Button label="Clear" variant="tertiary" onClick={() => maybeCall(clearFilters)} {...filterTid.clearBtn} />
          )}
        </div>
        {/* Order: selection, view mode, columns, view, actions */}
        {hasRightItems && (
          <div ref={rightRef} css={Css.df.fs0.aic.gapPx(12).$}>
            {api &&
              (bulkCta ? (
                <BulkActionCta api={api} bulkCta={bulkCta} compact={sm} />
              ) : (
                selectionSummary && <SelectionSummaryAction api={api} numberOnly={sm} />
              ))}
            {!!viewModeToggle?.length && !viewModeToggleInColumnsMenu && (
              <ButtonGroup buttons={viewModeToggle} {...testId.viewModeToggle} />
            )}
            {showEditColumns && columns && api && (
              <EditColumnsButton
                columns={columns}
                api={api}
                shareColumnVisibility={shareColumnVisibility}
                tooltip="Display columns"
                compact={sm}
                viewToggle={viewModeToggleInColumnsMenu ? { buttons: viewModeToggle } : undefined}
              />
            )}
            {withCardView && view !== undefined && setView && (
              <ViewToggleButton view={view} onChange={setView} compact={sm} />
            )}
            {!!actions?.length && <HeaderActions actions={actions} {...testId.actions} />}
          </div>
        )}
      </div>

      {/* Search row — spans full width below TableActions (including under right-side buttons) */}
      {sm && showSearch && <div css={withPagePadding ? pageContentPaddingX : undefined}>{searchTextField}</div>}

      {/* Filter panel for whatever isn't inline in the toolbar */}
      {showFilterPanel && (
        <FilterPanel
          isOpen={showFilters}
          groupBy={groupByInline ? undefined : groupBy}
          filterImpls={filterImpls}
          filter={filter}
          setFilter={setFilter}
          onClear={clearFilters}
        />
      )}
    </div>
  );
}

// memo doesn't support generic parameters, so cast the result to the correct type
const _GridTableLayoutActions = memo(GridTableLayoutActionsComponent) as typeof GridTableLayoutActionsComponent;
export { _GridTableLayoutActions as GridTableLayoutActions };

/** Owns the selected count, so a selection change re-renders just the pill. */
function SelectionSummaryAction<R extends Kinded>(props: { api: GridTableApi<R>; numberOnly: boolean }) {
  const { api, numberOnly } = props;
  const count = useComputed(() => api.getSelectedLeafRowCount(), [api]);
  if (count === 0) return null;
  return (
    <SelectionSummaryPill
      text={`${count} ${pluralize(count, "Row")} Selected`}
      count={count}
      onClick={() => api.clearSelections()}
      numberOnly={numberOnly}
    />
  );
}

/** Owns the selected count, so a selection change re-renders just the button. */
function BulkActionCta<R extends Kinded>(props: {
  api: GridTableApi<R>;
  bulkCta: GridTableBulkCta<R>;
  compact: boolean;
}) {
  const { api, bulkCta, compact } = props;
  const { label, onClick, onBeforeClear, onClear } = bulkCta;
  const count = useComputed(() => api.getSelectedLeafRowCount(), [api]);
  if (count === 0) return null;
  return (
    <BulkActionButton
      label={label}
      count={count}
      onClick={() => onClick(api.getSelectedRows())}
      onClear={async () => {
        // Only an explicit `false` cancels, so a handler with no return value still clears
        if (onBeforeClear && (await onBeforeClear()) === false) return;
        api.clearSelections();
        onClear?.();
      }}
      compact={compact}
    />
  );
}
