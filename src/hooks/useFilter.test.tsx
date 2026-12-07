import { withRouter } from "@homebound/rtl-react-router-utils";
import { useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { booleanFilter } from "src/components/Filters/BooleanFilter";
import { Filters } from "src/components/Filters/Filters";
import { singleFilter } from "src/components/Filters/SingleFilter";
import { type ProjectFilter, Stage, taskCompleteFilter, taskDueFilter } from "src/components/Filters/testDomain";
import type { FilterDefs } from "src/components/Filters/types";
import { ModalProvider } from "src/components/Modal/ModalContext";
import { useFilter } from "src/hooks/useFilter";
import { objectId } from "src/utils/objectId";
import { click, render, wait } from "src/utils/rtl";

describe("useFilter", () => {
  it("initializes with no default values", async () => {
    // Given a singleFilter with no default value
    type StageFilter = FilterDefs<ProjectFilter>["stageSingle"];
    const stage: StageFilter = singleFilter({
      options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
      getOptionValue: (s) => s.stage,
      getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
    });
    const r = await render(<TestPage filterDefs={{ stageSingle: stage }} />, withRouter());
    // Then the filter is initially empty
    expect(r.filter_stageSingle).toHaveTextContent("All");
    expect(r.applied.textContent).toEqual("{}");
  });

  it("uses default filter", async () => {
    // Given a filter with a default value
    type StageFilter = FilterDefs<ProjectFilter>["stageSingle"];
    const stage: StageFilter = singleFilter({
      options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
      getOptionValue: (s) => s.stage,
      getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
      defaultValue: Stage.StageOne,
    });
    const r = await render(<TestPage filterDefs={{ stageSingle: stage }} />, withRouter());
    await wait();
    // Then the filter renders with one
    expect(r.filter_stageSingle).toHaveTextContent("One");
    expect(r.applied.textContent).toEqual(`{"stageSingle":"ONE"}`);
  });

  it("uses default filter for booleans", async () => {
    // Given a filter with a default value
    type FavoriteFilter = FilterDefs<ProjectFilter>["favorite"];
    const favorite: FavoriteFilter = booleanFilter({ defaultValue: true });
    const r = await render(<TestPage filterDefs={{ favorite }} />, withRouter());
    await wait();
    // Then the filter renders with one
    expect(r.applied.textContent).toEqual(`{"favorite":true}`);
  });

  describe("without a storageKey", () => {
    it("keeps the filter in component state", async () => {
      // Given a filter with no storage key and a page query param for it
      const r = await render(<TestMemoryFilter />, withRouter(createFilterRoute({ stageSingle: "ONE" })));
      // Then the query param is ignored
      expect(r.applied).toHaveTextContent("{}");
      // When the filter changes
      click(r.applyStage);
      // Then the filter updates, and neither the page query nor session storage changes
      expect(r.applied).toHaveTextContent('{"stageSingle":"TWO"}');
      expect(r.locationSearch).toHaveTextContent("ONE");
      expect(sessionStorage.length).toBe(0);
    });

    it("keeps the same filter and setFilter across rerenders", async () => {
      // Given a filter with a default value and no storage key
      const stage = singleFilter({
        options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
        getOptionValue: (s) => s.stage,
        getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
        defaultValue: Stage.StageOne,
      });
      const r = await render(<StableFilterTestPage filterDefs={{ stageSingle: stage }} />, withRouter());
      // When the component rerenders
      click(r.rerenderButton);
      // Then the filter and setFilter keep their identity, with one id per render
      const filterIds = JSON.parse(r.filterIds.textContent!) as number[];
      const setFilterIds = JSON.parse(r.setFilterIds.textContent!) as number[];
      expect(filterIds.length).toBe(2);
      expect(new Set(filterIds).size).toBe(1);
      expect(new Set(setFilterIds).size).toBe(1);
    });
  });

  describe("with a storageKey", () => {
    it("keeps a stable filter value across rerenders", async () => {
      type StageFilter = FilterDefs<ProjectFilter>["stageSingle"];
      const stage: StageFilter = singleFilter({
        options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
        getOptionValue: (s) => s.stage,
        getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
        defaultValue: Stage.StageOne,
      });
      const r = await render(
        <StableFilterTestPage filterDefs={{ stageSingle: stage }} storageKey="test" />,
        withRouter(),
      );
      // The ids come from a process-wide counter, so compare them to each other rather than to absolute values
      const [firstId, ...rest] = JSON.parse(r.filterIds.textContent!) as number[];
      expect(rest).toEqual([firstId]);
      click(r.rerenderButton);
      expect(JSON.parse(r.filterIds.textContent!)).toEqual([firstId, firstId, firstId]);
    });

    it("stores a modal filter in session storage without changing the page query", async () => {
      // Given a page filter query param and no stored modal filter
      sessionStorage.removeItem("modal-filter");
      const r = await render(
        <ModalProvider>
          <TestMemoryFilter storageKey="modal-filter" />
        </ModalProvider>,
        withRouter(createFilterRoute({ stageSingle: "ONE" })),
      );
      // Then the modal filter ignores the page param
      expect(r.applied).toHaveTextContent("{}");
      expect(r.locationSearch).toHaveTextContent("ONE");
      // When the filter changes
      click(r.applyStage);
      // Then it is stored, and the page query is unchanged
      expect(r.applied).toHaveTextContent('{"stageSingle":"TWO"}');
      expect(sessionStorage.getItem("modal-filter")).toContain("TWO");
      expect(r.locationSearch).toHaveTextContent("ONE");
      expect(r.locationSearch.textContent).not.toContain("TWO");
    });

    it("restores a modal filter from session storage instead of the page query", async () => {
      // Given a stored filter that differs from the page query
      sessionStorage.setItem("modal-filter", JSON.stringify({ stageSingle: "TWO" }));
      const r = await render(
        <ModalProvider>
          <TestMemoryFilter storageKey="modal-filter" />
        </ModalProvider>,
        withRouter(createFilterRoute({ stageSingle: "ONE" })),
      );
      // Then the stored filter is applied and the page query is left alone
      expect(r.applied).toHaveTextContent('{"stageSingle":"TWO"}');
      expect(r.locationSearch).toHaveTextContent("ONE");
    });

    it("rehydrates plain date strings for persisted date filters", async () => {
      const r = await render(
        <TestPage filterDefs={{ date: taskDueFilter }} storageKey="test" />,
        withRouter(createFilterRoute({ date: { op: "ON", value: "2020-01-29" } })),
      );
      expect(r.filter_taskDue_dateOperation).toHaveValue("On");
      expect(r.filter_taskDue_dateField).toHaveValue("01/29/20");
      expect(r.applied.textContent).toEqual('{"date":{"op":"ON","value":"2020-01-29"}}');
    });

    it("rehydrates legacy timestamp strings for persisted date range filters", async () => {
      const r = await render(
        <TestPage filterDefs={{ dateRange: taskCompleteFilter }} storageKey="test" />,
        withRouter(
          createFilterRoute({
            dateRange: {
              op: "BETWEEN",
              value: { from: "2020-01-02T12:00:00.000Z", to: "2020-01-19T12:00:00.000Z" },
            },
          }),
        ),
      );
      expect(r.filter_taskCompleted_dateField).toHaveValue("01/02/20 - 01/19/20");
      expect(r.applied.textContent).toEqual(
        '{"dateRange":{"op":"BETWEEN","value":{"from":"2020-01-02","to":"2020-01-19"}}}',
      );
    });
  });
});

function TestPage(props: { filterDefs: FilterDefs<ProjectFilter>; storageKey?: string }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filterDefs = useMemo(() => props.filterDefs, []);
  const { filter, setFilter } = useFilter({ storageKey: props.storageKey, filterDefs });
  return (
    <div>
      <Filters filter={filter} filterDefs={filterDefs} onChange={setFilter} />
      Applied: <div data-testid="applied">{JSON.stringify(filter)}</div>
    </div>
  );
}

function StableFilterTestPage(props: { filterDefs: FilterDefs<ProjectFilter>; storageKey?: string }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filterDefs = useMemo(() => props.filterDefs, []);
  const { filter, setFilter } = useFilter({ storageKey: props.storageKey, filterDefs });
  const [tick, setTick] = useState(0);
  const filterIds = useRef<number[]>([]);
  const setFilterIds = useRef<number[]>([]);
  filterIds.current.push(objectId(filter));
  setFilterIds.current.push(objectId(setFilter));
  return (
    <div>
      <button data-testid="rerenderButton" onClick={() => setTick((tick) => tick + 1)}>
        {tick}
      </button>
      <div data-testid="filterIds">{JSON.stringify(filterIds.current)}</div>
      <div data-testid="setFilterIds">{JSON.stringify(setFilterIds.current)}</div>
    </div>
  );
}

function TestMemoryFilter(props: { storageKey?: string }) {
  const filterDefs = useMemo(() => ({ stageSingle: createStageFilter() }), []);
  const { filter, setFilter } = useFilter<ProjectFilter>({ storageKey: props.storageKey, filterDefs });
  const { search } = useLocation();
  return (
    <div>
      <button data-testid="applyStage" onClick={() => setFilter({ stageSingle: Stage.StageTwo })}>
        apply
      </button>
      <div data-testid="applied">{JSON.stringify(filter)}</div>
      <div data-testid="locationSearch">{search}</div>
    </div>
  );
}

function createStageFilter(): FilterDefs<ProjectFilter>["stageSingle"] {
  return singleFilter({
    options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
    getOptionValue: (s) => s.stage,
    getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
  });
}

function createFilterRoute(filter: unknown): string {
  return `/?filter=${encodeURIComponent(JSON.stringify(filter))}`;
}
