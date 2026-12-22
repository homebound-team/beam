import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import type { FilterDefs } from "src/components/Filters/types";
import { click, render, withRouter } from "src/utils/rtl";
import { vi } from "vitest";
import { buildFilterImpls, FilterPanel } from "./FilterPanel";

describe("FilterPanel", () => {
  it("renders nothing when closed with no active filters", async () => {
    // Given the panel is closed with no active filters
    const r = await render(
      <FilterPanel isOpen={false} filterImpls={filterImpls} filter={{}} setFilter={vi.fn()} onClear={vi.fn()} />,
      withRouter(),
    );
    // Then no pills or clear button are shown
    expect(r.query.filter_clearBtn).not.toBeInTheDocument();
    expect(r.query.filter_pill_needsRevision).not.toBeInTheDocument();
  });

  it("renders pills when closed with active filters", async () => {
    // Given the panel is closed with an active filter
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{ needsRevision: true }}
        setFilter={vi.fn()}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then the pill and clear button are shown
    expect(r.filter_pill_needsRevision).toBeInTheDocument();
    expect(r.filter_clearBtn).toBeInTheDocument();
  });

  it("does not render pills when open", async () => {
    // Given the panel is open with an active filter
    const r = await render(
      <FilterPanel
        isOpen={true}
        filterImpls={filterImpls}
        filter={{ needsRevision: true }}
        setFilter={vi.fn()}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then no pills are shown (pills are only shown in the collapsed state)
    expect(r.query.filter_pill_needsRevision).not.toBeInTheDocument();
  });

  it("shows Clear button when open and active filters exist", async () => {
    // Given the panel is open with an active filter
    const r = await render(
      <FilterPanel
        isOpen={true}
        filterImpls={filterImpls}
        filter={{ needsRevision: true }}
        setFilter={vi.fn()}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then the clear button is shown
    expect(r.filter_clearBtn).toBeInTheDocument();
  });

  it("hides Clear button when open and no active filters", async () => {
    // Given the panel is open with no active filters
    const r = await render(
      <FilterPanel isOpen={true} filterImpls={filterImpls} filter={{}} setFilter={vi.fn()} onClear={vi.fn()} />,
      withRouter(),
    );
    // Then the clear button is hidden
    expect(r.query.filter_clearBtn).not.toBeInTheDocument();
  });

  it("calls onClear when the Clear button is clicked", async () => {
    // Given the panel is closed with an active filter
    const onClear = vi.fn();
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{ needsRevision: true }}
        setFilter={vi.fn()}
        onClear={onClear}
      />,
      withRouter(),
    );
    // When the Clear button is clicked
    click(r.filter_clearBtn);
    // Then onClear is called once
    expect(onClear).toHaveBeenCalledTimes(1);
  });
  it("renders a search pill ahead of the filter pills when closed with a search value", async () => {
    // Given the panel is closed with a search value and an active filter
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{ needsRevision: true }}
        setFilter={vi.fn()}
        search={{ value: "windows", onChange: vi.fn() }}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then the search pill shows the quoted value, before the filter pill
    expect(r.filter_searchPill).toHaveTextContent("Search: “windows”");
    expect(r.filter_searchPill.compareDocumentPosition(r.filter_pill_needsRevision)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("renders the search pill and Clear with no active filters", async () => {
    // Given the panel is closed with only a search value
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{}}
        setFilter={vi.fn()}
        search={{ value: "windows", onChange: vi.fn() }}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then the search pill and Clear are shown
    expect(r.filter_searchPill).toBeInTheDocument();
    expect(r.filter_clearBtn).toBeInTheDocument();
  });

  it("does not render a search pill for a blank search value", async () => {
    // Given the panel is closed with a whitespace-only search value and no filters
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{}}
        setFilter={vi.fn()}
        search={{ value: "  ", onChange: vi.fn() }}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then nothing is shown
    expect(r.query.filter_searchPill).not.toBeInTheDocument();
    expect(r.query.filter_clearBtn).not.toBeInTheDocument();
  });

  it("clears the search when the search pill is clicked", async () => {
    // Given the panel is closed with a search value
    const onChange = vi.fn();
    const r = await render(
      <FilterPanel
        isOpen={false}
        filterImpls={filterImpls}
        filter={{}}
        setFilter={vi.fn()}
        search={{ value: "windows", onChange }}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // When the search pill is clicked
    click(r.filter_searchPill);
    // Then the search is cleared
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("does not render the search pill when open", async () => {
    // Given the panel is open with a search value
    const r = await render(
      <FilterPanel
        isOpen={true}
        filterImpls={filterImpls}
        filter={{}}
        setFilter={vi.fn()}
        search={{ value: "windows", onChange: vi.fn() }}
        onClear={vi.fn()}
      />,
      withRouter(),
    );
    // Then no search pill is shown
    expect(r.query.filter_searchPill).not.toBeInTheDocument();
  });
});

type TestFilter = { needsRevision?: boolean };
const filterDefs: FilterDefs<TestFilter> = {
  needsRevision: checkboxFilter({ label: "Needs Revision" }),
};
const filterImpls = buildFilterImpls(filterDefs);
