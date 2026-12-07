import { withRouter } from "@homebound/rtl-react-router-utils";
import { useMemo } from "react";
import { singleFilter } from "src/components/Filters/SingleFilter";
import { Stage, type ProjectFilter } from "src/components/Filters/testDomain";
import { ModalProvider } from "src/components/Modal/ModalContext";
import { usePersistedFilter } from "src/hooks/usePersistedFilter";
import { click, render } from "src/utils/rtl";

describe("usePersistedFilter", () => {
  it("persists the filter under the storage key", async () => {
    // Given a filter rendered with a storage key
    const r = await render(
      <ModalProvider>
        <TestPersistedFilter />
      </ModalProvider>,
      withRouter(),
    );
    // When the filter changes
    click(r.applyStage);
    // Then it is stored in session storage under that key
    expect(r.applied).toHaveTextContent('{"stageSingle":"TWO"}');
    expect(sessionStorage.getItem("persisted-filter")).toBe('{"stageSingle":"TWO"}');
  });
});

function TestPersistedFilter() {
  const filterDefs = useMemo(
    () => ({
      stageSingle: singleFilter({
        options: [{ stage: Stage.StageOne }, { stage: Stage.StageTwo }],
        getOptionValue: (s) => s.stage,
        getOptionLabel: (s) => (s.stage === Stage.StageOne ? "One" : "Two"),
      }),
    }),
    [],
  );
  const { filter, setFilter } = usePersistedFilter<ProjectFilter>({ storageKey: "persisted-filter", filterDefs });
  return (
    <div>
      <button data-testid="applyStage" onClick={() => setFilter({ stageSingle: Stage.StageTwo })}>
        apply
      </button>
      <div data-testid="applied">{JSON.stringify(filter)}</div>
    </div>
  );
}
