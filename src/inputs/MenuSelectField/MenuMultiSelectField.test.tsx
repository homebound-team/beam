import { fireEvent } from "@testing-library/react";
import { useState } from "react";
import { MenuMultiSelectField, type MenuMultiSelectFieldProps } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import type { MixedValueCounts } from "src/inputs/MenuSelectField/types";
import type { DistributiveOmit } from "src/types";
import { click, getOption, getOptions, getSelected, render, select, type } from "src/utils/rtl";
import { vi } from "vitest";

describe("MenuMultiSelectField", () => {
  it("toggles and stays open", async () => {
    // Given a multi select
    const onSelect = vi.fn();
    const r = await render(<MultiHarness onSelectSpy={onSelect} />);
    // When selecting two options
    select(r.color, ["Red", "Blue"]);
    // Then both are selected, the menu stays open, and the count badge shows 2
    expect(onSelect).toHaveBeenLastCalledWith(
      ["r", "b"],
      [
        { id: "r", name: "Red" },
        { id: "b", name: "Blue" },
      ],
    );
    expect(r.color_overlay).toBeInTheDocument();
    expect(r.color_count).toHaveTextContent("2");
  });

  it("shows selected options as pills above the search", async () => {
    // Given a multi select with two values and a long enough list to search
    const r = await render(<MultiHarness initial={["r", "b"]} options={manyColors()} />);
    // When opening it
    click(r.color);
    // Then both selected options are listed
    expect(r.color_selections_pill_0).toHaveTextContent("Red");
    expect(r.color_selections_pill_1).toHaveTextContent("Blue");
    // And the row fits, so there is no expand control
    expect(r.query.color_selections_toggle).toBeNull();
  });

  it("hides the pill row when nothing is selected", async () => {
    // Given a multi select with nothing selected
    const r = await render(<MultiHarness options={manyColors()} />);
    // When opening it
    click(r.color);
    // Then there is no pill row
    expect(r.query.color_selections).toBeNull();
  });

  it("toggles a dotted option like any other checkbox", async () => {
    // Given some records hold Red, and nothing is selected
    const onSelect = vi.fn();
    const r = await render(<MultiHarness mixedValues={["r"]} onSelectSpy={onSelect} />);
    click(r.color);
    expect(getOption(r.color, "Red")).toHaveAttribute("aria-selected", "false");
    expect(getOption(r.color, "Red")).toHaveAccessibleDescription("Mixed Selected rows have different values.");
    // When checking Red
    select(r.color, "Red");
    // Then it's selected and loses its dot
    expect(onSelect).toHaveBeenLastCalledWith(["r"], [{ id: "r", name: "Red" }]);
    expect(getOption(r.color, "Red")).toHaveAttribute("aria-selected", "true");
    expect(getOption(r.color, "Red")).not.toHaveAccessibleDescription();
    // And when unchecking it, it's dotted again
    select(r.color, "Red");
    expect(onSelect).toHaveBeenLastCalledWith([], []);
    expect(getOption(r.color, "Red")).toHaveAccessibleDescription("Mixed Selected rows have different values.");
  });

  it("counts dotted values in the badge but not in the pills", async () => {
    // Given every record holds Red, and some hold Blue or Green
    const r = await render(<MultiHarness initial={["r"]} mixedValues={["b", "g"]} />);
    // Then the field reads Mixed, counting Red plus the dotted Blue and Green
    expect(r.color).toHaveTextContent(/^Mixed3$/);
    expect(r.color_count).toHaveTextContent("3");
    // And when opened, only Red is a pill, since only a selection can be removed
    click(r.color);
    expect(r.color_selections_pill_0).toHaveTextContent("Red");
    expect(r.query.color_selections_pill_1).toBeNull();
  });

  it("removes a selection when its pill is clicked", async () => {
    // Given Red and Blue selected
    const onSelect = vi.fn();
    const r = await render(<MultiHarness initial={["r", "b"]} options={manyColors()} onSelectSpy={onSelect} />);
    click(r.color);
    // When clicking the Red pill
    click(r.color_selections_pill_0);
    // Then Red is removed and the menu stays open
    expect(onSelect).toHaveBeenLastCalledWith(["b"], [{ id: "b", name: "Blue" }]);
    expect(r.color_selections_pill_0).toHaveTextContent("Blue");
    expect(r.query.color_selections_pill_1).toBeNull();
    expect(r.color_overlay).toBeInTheDocument();
  });

  it("keeps every selected pill while search hides some options", async () => {
    // Given Red and Blue selected
    const onSelect = vi.fn();
    const r = await render(<MultiHarness initial={["r", "b"]} options={manyColors()} onSelectSpy={onSelect} />);
    click(r.color);
    // When search hides Red
    type(r.color_search, "blu");
    // Then both pills remain, and clicking Red still clears it
    expect(r.color_selections_pill_0).toHaveTextContent("Red");
    expect(r.color_selections_pill_1).toHaveTextContent("Blue");
    click(r.color_selections_pill_0);
    expect(onSelect).toHaveBeenLastCalledWith(["b"], [{ id: "b", name: "Blue" }]);
  });

  it("does not remove a disabled selection from its pill", async () => {
    // Given Red selected and disabled, with a reason
    const onSelect = vi.fn();
    const r = await render(
      <MultiHarness
        initial={["r", "b"]}
        options={manyColors()}
        disabledOptions={[{ value: "r", reason: "Required" }]}
        onSelectSpy={onSelect}
      />,
    );
    click(r.color);
    // When clicking the Red pill
    const red = r.color_selections_pill_0;
    click(red);
    // Then Red stays selected, and the pill shows why
    expect(red).toBeDisabled();
    expect(red.parentElement).toHaveAttribute("title", "Required");
    expect(onSelect).not.toHaveBeenCalled();
    expect(r.color_selections_pill_0).toHaveTextContent("Red");
    expect(r.color_selections_pill_1).toHaveTextContent("Blue");
  });

  it("wraps the pills and caps the row when expanded", async () => {
    // Given an open menu whose pills overflow the row
    const restore = mockSelectionsLineOverflow("color_selections_line");
    try {
      const r = await render(<MultiHarness initial={["r", "b"]} options={manyColors()} />);
      click(r.color);
      // Then the clipped line fades, and the expand control is shown
      expect(r.color_selections_line.style.getPropertyValue("--maskImage")).toContain("linear-gradient");
      // When expanding the pill row
      click(r.color_selections_toggle);
      // Then the pills wrap
      expect(r.color_selections_toggle).toHaveAttribute("aria-expanded", "true");
      expect(r.color_selections_options).toBeInTheDocument();
      // When collapsing it
      click(r.color_selections_toggle);
      // Then the pills are a single line again
      expect(r.color_selections_pill_0).toBeInTheDocument();
      expect(r.query.color_selections_options).toBeNull();
    } finally {
      restore();
    }
  });

  it("does not render chips", async () => {
    // Given a multi select with selections
    const r = await render(<MultiHarness initial={["r", "b"]} />);
    // Then the trigger has no chip UI, only the count badge
    expect(r.query.chip).toBeNull();
    expect(r.query.chips).toBeNull();
    expect(r.color).toHaveTextContent("2");
    expect(r.color_count).toHaveTextContent("2");
  });

  it("keeps hidden selections when selecting while filtered", async () => {
    // Given a multi select with Red selected
    const onSelect = vi.fn();
    const r = await render(<MultiHarness initial={["r"]} options={manyColors()} onSelectSpy={onSelect} />);
    click(r.color);
    // When filtering Red out and selecting Blue
    type(r.color_search, "blu");
    select(r.color, "Blue");
    // Then Red is still selected
    expect(onSelect).toHaveBeenLastCalledWith(
      ["r", "b"],
      [
        { id: "r", name: "Red" },
        { id: "b", name: "Blue" },
      ],
    );
  });

  it("keeps a selected pill when the options list drops it", async () => {
    // Given a multi select
    const onSelect = vi.fn();
    function Page() {
      const [options, setOptions] = useState(colors());
      const [values, setValues] = useState<string[]>([]);
      return (
        <>
          <button data-testid="showBlue" onClick={() => setOptions([{ id: "b", name: "Blue" }])} />
          <MenuMultiSelectField
            label="Color"
            options={options}
            values={values}
            onSelect={(next, opts) => {
              onSelect(next, opts);
              setValues(next);
            }}
          />
        </>
      );
    }
    const r = await render(<Page />);
    // When Red is selected and the list is replaced with Blue
    select(r.color, "Red");
    click(r.showBlue);
    // Then the menu lists Blue only, and Red stays a pill
    expect(getOptions(r.color)).toEqual(["Blue"]);
    expect(r.color_selections_pill_0).toHaveTextContent("Red");
    expect(r.query.color_selections_pill_1).toBeNull();
    expect(r.color_count).toHaveTextContent("1");
    // When Blue is selected too
    select(r.color, "Blue");
    // Then Red is still part of the selection
    expect(onSelect).toHaveBeenLastCalledWith(
      ["r", "b"],
      [
        { id: "r", name: "Red" },
        { id: "b", name: "Blue" },
      ],
    );
    // When the Red pill is clicked
    click(r.color_selections_pill_0);
    // Then Red is cleared even though it is no longer in the list
    expect(onSelect).toHaveBeenLastCalledWith(["b"], [{ id: "b", name: "Blue" }]);
  });

  it("keeps hidden selections when deselecting while filtered", async () => {
    // Given Red and Blue selected
    const onSelect = vi.fn();
    const r = await render(<MultiHarness initial={["r", "b"]} options={manyColors()} onSelectSpy={onSelect} />);
    click(r.color);
    // When filtering Red out and deselecting Blue
    type(r.color_search, "blu");
    select(r.color, "Blue");
    // Then only Red remains
    expect(onSelect).toHaveBeenLastCalledWith(["r"], [{ id: "r", name: "Red" }]);
  });

  it("treats a reordered proposal as unchanged", async () => {
    // Given the same colors on record and proposed, in opposite orders
    const r = await render(<MultiHarness initial={["b", "r"]} proposedValues={["r", "b"]} />);
    // Then nothing is struck through
    expect(r.query.color_originalValue).toBeNull();
  });

  it("keeps focus in the list when pressing an option", async () => {
    // Given an open multi select with no search field
    const r = await render(<MultiHarness />);
    click(r.color);
    // When pressing down on an option
    const notPrevented = fireEvent.mouseDown(r.getAllByTestId("color_option")[0]);
    // Then the browser's default focus change is prevented and the list keeps focus
    expect(notPrevented).toBe(false);
    expect(r.color_listbox).toHaveFocus();
  });

  describe("selectionView", () => {
    it("shows in-field pills and count badge by default", async () => {
      // Given a multi select with two values
      const r = await render(<MultiHarness initial={["r", "b"]} />);
      // Then each selection is a pill, and the count badge is present
      expect(r.color_pill_0).toHaveTextContent("Red");
      expect(r.color_pill_1).toHaveTextContent("Blue");
      expect(r.color_count).toHaveTextContent("2");
      expect(r.query.selectedOptionPillList).toBeNull();
    });

    it("shows only a count badge when badgeOnly", async () => {
      // Given a multi select with two values, shown as badge only
      const r = await render(<MultiHarness initial={["r", "b"]} selectionView="badgeOnly" />);
      // Then the field shows the count and no pills
      expect(r.color_count).toHaveTextContent("2");
      expect(r.query.color_pill_0).toBeNull();
      expect(r.query.selectedOptionPillList).toBeNull();
    });

    it("opens the menu when an in-field pill is clicked", async () => {
      // Given a multi select with a value shown as a pill in the field
      const r = await render(<MultiHarness initial={["r"]} selectionView="inField" />);
      // When clicking the pill
      click(r.color_pill_0);
      // Then the menu opens
      expect(r.color).toHaveAttribute("aria-expanded", "true");
    });

    it("shows the proposed values as in-field pills", async () => {
      // Given Red on record and Blue and Green proposed, shown in the field
      const r = await render(<MultiHarness initial={["r"]} proposedValues={["b", "g"]} selectionView="inField" />);
      // Then the pills and the count are the proposal, and Red sits below
      expect(r.color_pill_0).toHaveTextContent("Blue");
      expect(r.color_pill_1).toHaveTextContent("Green");
      expect(r.color_count).toHaveTextContent("2");
      expect(r.color).toHaveAttribute("data-ai-mode", "true");
      expect(r.color_originalValue).toHaveTextContent("Red");
    });

    it("draws the original and the proposal as text when read-only", async () => {
      // Given a read-only field with Red on record and Blue and Green proposed
      const r = await render(
        <MultiHarness initial={["r"]} proposedValues={["b", "g"]} selectionView="inField" readOnly />,
      );
      // Then both halves are text, and there are no pills
      expect(r.color_proposedValue).toHaveTextContent("Red Blue, Green");
      expect(r.query.color_pill_0).toBeNull();
      expect(r.query.color_originalValue).toBeNull();
    });

    it("keeps the Mixed label instead of pills when some values are dotted", async () => {
      // Given Red on every record and Blue on some, shown in the field
      const r = await render(<MultiHarness initial={["r"]} mixedValues={["b"]} selectionView="inField" />);
      // Then the field reads Mixed, with no pills
      expect(r.color).toHaveTextContent(/^Mixed2$/);
      expect(r.query.color_pill_0).toBeNull();
    });

    it("shows the placeholder in the field while selections are listed", async () => {
      // Given a selection list with two values and a field placeholder
      const r = await render(
        <MultiHarness initial={["r", "b"]} selectionView="selectionList" placeholder="Add an option" />,
      );
      // Then the field reads the placeholder, and the selections stay listed below it
      expect(r.color).toHaveTextContent("Add an option");
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("Blue");
    });

    it("lists each selection below the field when selectionList", async () => {
      // Given a multi select with two values, listed below the field
      const r = await render(<MultiHarness initial={["r", "b"]} selectionView="selectionList" />);
      // Then each selection is a pill below the field, and the count badge stays
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("Blue");
      expect(r.color_count).toHaveTextContent("2");
      expect(r.query.color_pill_0).toBeNull();
      // And without `mixedValueCounts`, the pills have no caption
      expect(r.color_selectionGroup).toHaveTextContent(/^RedBlue$/);
    });

    it("renders no list when nothing is selected", async () => {
      // Given a multi select with nothing selected, listed below the field
      const r = await render(<MultiHarness selectionView="selectionList" />);
      // Then there is no list
      expect(r.query.selectedOptionPillList).toBeNull();
    });

    it("uses the menu label for each list pill", async () => {
      // Given a menu label that differs from the field label
      const r = await render(
        <MultiHarness
          initial={["r"]}
          selectionView="selectionList"
          getOptionMenuLabel={(option) => `Menu ${option.name}`}
        />,
      );
      // Then the list pill shows the menu label
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Menu Red");
    });

    it("removes a selection from its list pill", async () => {
      // Given Red and Blue listed below the field
      const onSelect = vi.fn();
      const r = await render(
        <MultiHarness initial={["r", "b"]} selectionView="selectionList" onSelectSpy={onSelect} />,
      );
      // When removing the Red pill
      click(r.selectedOptionPillList_pill_remove_0);
      // Then Red is cleared
      expect(onSelect).toHaveBeenLastCalledWith(["b"], [{ id: "b", name: "Blue" }]);
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Blue");
    });

    it("hides list remove controls when the field is disabled", async () => {
      // Given a disabled field with Red listed below it
      const r = await render(<MultiHarness initial={["r"]} selectionView="selectionList" disabled />);
      // Then Red shows as a pill without a remove control
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.query.selectedOptionPillList_pill_remove_0).toBeNull();
    });

    it("hides list remove controls when the field is readOnly", async () => {
      // Given a read-only field with Red listed below it
      const r = await render(<MultiHarness initial={["r"]} selectionView="selectionList" readOnly />);
      // Then Red shows as a pill without a remove control
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.query.selectedOptionPillList_pill_remove_0).toBeNull();
    });

    it("groups pills by how many records hold each value, most first", async () => {
      // Given Red on all 3 lines, Blue on 2, and Black and Green on 1, and no `onRemoveMixedValue`
      const r = await render(
        <MultiHarness
          initial={["r"]}
          mixedValues={["b", "k", "g"]}
          selectionView="selectionList"
          mixedValueCounts={lineCounts()}
        />,
      );
      // Then Red is applied to all, then Blue, then Black and Green share a group, though Blue sits between them in the menu
      expect(r.color_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.Red$/);
      expect(r.color_selectionGroup_1).toHaveTextContent(/^Applied to 2 of 3 lines\.Blue$/);
      expect(r.color_selectionGroup_2).toHaveTextContent(/^Applied to 1 of 3 lines\.BlackGreen$/);
      // And only Red can be removed
      expect(r.getAllByTestId("selectedOptionPillList_pill_remove")).toHaveLength(1);
    });

    it("keeps a value the proposal removes with the values applied to all", async () => {
      // Given Red and Blue on all 3 lines, Green on 1, and a proposal that removes Blue
      const r = await render(
        <MultiHarness
          initial={["r", "b"]}
          proposedValues={["r"]}
          mixedValues={["g"]}
          selectionView="selectionList"
          mixedValueCounts={lineCounts()}
        />,
      );
      // Then Blue is listed with Ignore under "Applied to all", ahead of the mixed Green
      expect(r.color_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.RedBlueIgnore$/);
      expect(r.color_selectionGroup_1).toHaveTextContent(/^Applied to 1 of 3 lines\.Green$/);
    });

    it("reports a mixed value removed from its pill without changing the selection", async () => {
      // Given Red on every line, Blue and Green on some, and a caller that drops a removed value from `mixedValues`
      const onSelect = vi.fn();
      const onRemoveMixedValue = vi.fn();
      const r = await render(
        <TestMixedField
          initial={["r"]}
          mixedValues={["b", "g"]}
          onSelectSpy={onSelect}
          onRemoveMixedValueSpy={onRemoveMixedValue}
        />,
      );
      // When removing Blue from its pill
      click(r.selectedOptionPillList_pill_remove_1);
      // Then Blue is reported, Red stays selected, and only Green is still listed as mixed
      expect(onRemoveMixedValue).toHaveBeenCalledExactlyOnceWith("b");
      expect(onSelect).not.toHaveBeenCalled();
      expect(r.color_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.Red$/);
      expect(r.color_selectionGroup_1).toHaveTextContent(/^Applied to 1 of 3 lines\.Green$/);
      expect(r.query.color_selectionGroup_2).toBeNull();
      // And Blue's menu row loses its dot, while Green keeps its
      click(r.color);
      expect(getOption(r.color, "Blue")).not.toHaveAccessibleDescription();
      expect(getOption(r.color, "Green")).toHaveAccessibleDescription("Mixed Selected rows have different values.");
    });

    it.each(["disabled", "readOnly"] as const)(
      "hides a mixed pill's remove control when the field is %s",
      async (state) => {
        // Given a field that lets mixed values be removed, but is disabled or read-only
        const r = await render(
          <MultiHarness
            mixedValues={["b"]}
            selectionView="selectionList"
            mixedValueCounts={lineCounts()}
            onRemoveMixedValue={vi.fn()}
            {...{ [state]: true }}
          />,
        );
        // Then Blue is the only group, with no empty "Applied to all", and its pill has no remove control
        expect(r.color_selectionGroup).toHaveTextContent(/^Applied to 2 of 3 lines\.Blue$/);
        expect(r.query.selectedOptionPillList_pill_remove).toBeNull();
      },
    );

    it("hides a mixed pill's remove control when its option is disabled", async () => {
      // Given a field that lets mixed values be removed, with Blue disabled
      const r = await render(
        <MultiHarness
          mixedValues={["b"]}
          disabledOptions={["b"]}
          selectionView="selectionList"
          mixedValueCounts={lineCounts()}
          onRemoveMixedValue={vi.fn()}
        />,
      );
      // Then Blue's pill has no remove control
      expect(r.selectedOptionPillList_pill).toHaveTextContent(/^Blue$/);
      expect(r.query.selectedOptionPillList_pill_remove).toBeNull();
    });

    it("turns a mixed value's pill into a selection when checked", async () => {
      // Given Blue on some lines
      const r = await render(
        <MultiHarness
          initial={["r"]}
          mixedValues={["b", "g"]}
          selectionView="selectionList"
          mixedValueCounts={lineCounts()}
        />,
      );
      // When checking Blue
      select(r.color, ["Blue"]);
      // Then Blue moves under "Applied to all" and is removable, and Green stays in its own group
      expect(r.color_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.RedBlue$/);
      expect(r.selectedOptionPillList_pill_remove_1).toBeInTheDocument();
      expect(r.color_selectionGroup_1).toHaveTextContent(/^Applied to 1 of 3 lines\.Green$/);
    });

    it("lists a value the proposal removes after the selected pills with an ignore control", async () => {
      // Given Red, Blue, and Green on record and a proposal that keeps Red and Green
      const r = await render(
        <MultiHarness initial={["r", "b", "g"]} proposedValues={["r", "g"]} selectionView="selectionList" />,
      );
      // Then Blue is listed last with Ignore and no remove control, after the selected Green and Red
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("Green");
      expect(r.selectedOptionPillList_pill_value_2).toHaveTextContent("Blue");
      expect(r.selectedOptionPillList_pill_ignore).toBeInTheDocument();
      expect(r.getAllByTestId("selectedOptionPillList_pill_remove")).toHaveLength(2);
      // And the removal is not also struck through below the field
      expect(r.query.color_originalValue).toBeNull();
    });

    it("keeps a removed value when Ignore is clicked", async () => {
      // Given Red, Blue, and Green on record and a proposal that removes Blue
      const onSelect = vi.fn();
      const r = await render(
        <MultiHarness
          initial={["r", "b", "g"]}
          proposedValues={["r", "g"]}
          selectionView="selectionList"
          onSelectSpy={onSelect}
        />,
      );
      // When ignoring the removal of Blue
      click(r.selectedOptionPillList_pill_ignore);
      // Then Blue is selected again, the field leaves AI mode, and Blue is a normal pill
      expect(onSelect).toHaveBeenLastCalledWith(
        ["r", "g", "b"],
        [
          { id: "r", name: "Red" },
          { id: "g", name: "Green" },
          { id: "b", name: "Blue" },
        ],
      );
      expect(r.color).not.toHaveAttribute("data-ai-mode");
      expect(r.selectedOptionPillList_pill_value_2).toHaveTextContent("Blue");
      expect(r.getAllByTestId("selectedOptionPillList_pill_remove")).toHaveLength(3);
      expect(r.query.selectedOptionPillList_pill_ignore).toBeNull();
      expect(r.query.color_originalValue).toBeNull();
    });

    it("drops an ignored value from the list when the user removes it", async () => {
      // Given Red, Blue, and Green on record and a proposal that removes Blue
      const r = await render(
        <MultiHarness initial={["r", "b", "g"]} proposedValues={["r", "g"]} selectionView="selectionList" />,
      );
      // When ignoring the removal of Blue, then removing Blue as a normal pill
      click(r.selectedOptionPillList_pill_ignore);
      click(r.selectedOptionPillList_pill_remove_2);
      // Then Blue is gone rather than listed again as an AI removal
      expect(r.query.selectedOptionPillList_pill_ignore).toBeNull();
      expect(r.getAllByTestId("selectedOptionPillList_pill_remove")).toHaveLength(2);
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Red");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("Green");
      expect(r.query.selectedOptionPillList_pill_value_2).toBeNull();
    });

    it("lists no removed pills when the proposal removes nothing", async () => {
      // Given a proposal that only adds a value
      const r = await render(
        <MultiHarness initial={["r"]} proposedValues={["r", "b"]} selectionView="selectionList" />,
      );
      // Then there is no ignore control
      expect(r.query.selectedOptionPillList_pill_ignore).toBeNull();
    });

    it("shows a removal struck through below the field instead of a pill list", async () => {
      // Given a proposal that removes Blue, shown in the field
      const r = await render(<MultiHarness initial={["r", "b"]} proposedValues={["r"]} selectionView="inField" />);
      // Then Blue is struck through below the field, and there is no pill list
      expect(r.color_originalValue).toHaveTextContent("Blue");
      expect(r.color_originalValue).toHaveStyle({ textDecoration: "line-through" });
      expect(r.query.selectedOptionPillList).toBeNull();
    });

    it("hides the ignore control when the field is disabled", async () => {
      // Given a disabled field whose proposal removes Blue
      const r = await render(
        <MultiHarness initial={["r", "b"]} proposedValues={["r"]} selectionView="selectionList" disabled />,
      );
      // Then Blue is listed struck through, without an ignore control
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("Blue");
      expect(r.selectedOptionPillList_pill_value_1).toHaveStyle({ textDecoration: "line-through" });
      expect(r.query.selectedOptionPillList_pill_ignore).toBeNull();
    });
  });

  describe("onAddNew", () => {
    it("passes the text, clears the search, and stays open", async () => {
      // Given an open multi select with Red selected and onAddNew
      const onAddNew = vi.fn();
      const onSelect = vi.fn();
      const r = await render(<MultiHarness initial={["r"]} onAddNew={onAddNew} onSelectSpy={onSelect} />);
      click(r.color);
      // When typing text that names no option and choosing the add row
      type(r.color_search, "Teal");
      select(r.color, 'Add "Teal"');
      // Then onAddNew gets the text, the selection is untouched, and the menu stays open on the full list
      expect(onAddNew).toHaveBeenCalledWith("Teal");
      expect(onSelect).not.toHaveBeenCalled();
      expect(r.color_overlay).toBeInTheDocument();
      expect(r.color_search).toHaveValue("");
      expect(getOptions(r.color)).toEqual(["Black", "Blue", "Green", "Red"]);
    });

    it("adds the new value to the AI proposal", async () => {
      // Given Red on record, Blue and Green proposed, and a caller that creates the option and adds its value
      const r = await render(<TestAddNewField initial={["r"]} proposedValues={["b", "g"]} />);
      // When adding Teal
      click(r.color);
      type(r.color_search, "Teal");
      select(r.color, 'Add "Teal"');
      // Then the proposal and Teal are selected, and the field has left AI mode
      expect(getSelected(r.color)).toEqual(["Blue", "Green", "Teal"]);
      expect(r.color).not.toHaveAttribute("data-ai-mode");
    });
  });

  describe("AI mode", () => {
    it("counts the proposed values", async () => {
      // Given Red on record and Blue and Green proposed
      const r = await render(<MultiHarness initial={["r"]} proposedValues={["b", "g"]} />);
      // Then the badge counts the proposal and the original sits below
      expect(r.color_count).toHaveTextContent("2");
      expect(r.color).toHaveAttribute("data-ai-mode", "true");
      expect(r.color_originalValue).toHaveTextContent("Red");
    });

    it("strikes only the on-record value the proposal drops", async () => {
      // Given Red, Blue, and Green on record, and a proposal that keeps Red and Green
      const r = await render(<MultiHarness initial={["r", "b", "g"]} proposedValues={["r", "g"]} />);
      // Then Red and Green are the proposal, and only Blue is struck
      expect(r.color_count).toHaveTextContent("2");
      expect(r.color_originalValue.textContent).toBe("Blue");
    });
  });

  it("scopes the selection-count tooltip to an explicit field prefix", async () => {
    // Given a multi-select with selected values and an explicit prefix
    // When rendered
    const r = await render(
      <MenuMultiSelectField
        label="Color"
        options={colors()}
        values={["r", "b"]}
        onSelect={() => {}}
        data-testid="productColors"
      />,
    );
    // Then the count has its own tooltip, separate from field reasons
    expect(r.productColors_count_tooltip).toBeInTheDocument();
  });

  it("supports indexed tooltips for multiple disabled checkbox options", async () => {
    // Given Red and Black enabled, and Blue and Green disabled
    const r = await render(
      <MultiHarness
        disabledOptions={[
          { value: "b", reason: "Out of stock" },
          { value: "g", reason: "Discontinued" },
        ]}
      />,
    );
    // When opening it
    click(r.color);
    // Then the suffix indexes tooltip wrappers, not the full option list
    expect(r.color_option_tooltip_0).toHaveAttribute("title", "Out of stock");
    expect(r.color_option_tooltip_1).toHaveAttribute("title", "Discontinued");
  });
});

type Color = { id: string; name: string };

type HarnessProps = DistributiveOmit<
  MenuMultiSelectFieldProps<Color, string>,
  "label" | "options" | "values" | "onSelect"
> & {
  onSelectSpy?: (values: string[], opts: Color[]) => void;
  options?: Color[];
  initial?: string[];
};

function MultiHarness(props: HarnessProps) {
  const { onSelectSpy, initial = [], options = colors(), proposedValues, ...others } = props;
  const [values, setValues] = useState<string[]>(initial);
  return (
    <MenuMultiSelectField
      label="Color"
      options={options}
      values={values}
      proposedValues={proposedValues}
      onSelect={(next, opts) => {
        onSelectSpy?.(next, opts);
        setValues(next);
      }}
      {...others}
    />
  );
}

/** `onAddNew` creates the option as `t` and adds it to `values`. */
function TestAddNewField(props: { initial: string[]; proposedValues?: string[] }) {
  const [options, setOptions] = useState(colors());
  const [values, setValues] = useState(props.initial);
  return (
    <MenuMultiSelectField
      label="Color"
      options={options}
      values={values}
      proposedValues={props.proposedValues}
      onSelect={setValues}
      onAddNew={(name) => {
        setOptions((prev) => [...prev, { id: "t", name }]);
        setValues((prev) => [...prev, "t"]);
      }}
    />
  );
}

/** Removing a mixed value drops it from `mixedValues`, as a bulk edit would. */
function TestMixedField(props: {
  initial: string[];
  mixedValues: string[];
  onSelectSpy: (values: string[], opts: Color[]) => void;
  onRemoveMixedValueSpy: (value: string) => void;
}) {
  const { initial, onSelectSpy, onRemoveMixedValueSpy } = props;
  const [values, setValues] = useState(initial);
  const [mixedValues, setMixedValues] = useState(props.mixedValues);
  return (
    <MenuMultiSelectField
      label="Color"
      options={colors()}
      values={values}
      onSelect={(next, opts) => {
        onSelectSpy(next, opts);
        setValues(next);
      }}
      mixedValues={mixedValues}
      selectionView="selectionList"
      mixedValueCounts={lineCounts()}
      onRemoveMixedValue={(value) => {
        onRemoveMixedValueSpy(value);
        setMixedValues((prev) => prev.filter((mixed) => mixed !== value));
      }}
    />
  );
}

/** 3 lines: Blue is on 2 of them, and anything else on 1. */
function lineCounts(): MixedValueCounts<string> {
  return { total: 3, subject: "lines", getCount: (value) => (value === "b" ? 2 : 1) };
}

function colors(): Color[] {
  return [
    { id: "r", name: "Red" },
    { id: "b", name: "Blue" },
    { id: "k", name: "Black" },
    { id: "g", name: "Green" },
  ];
}

/** jsdom has no layout, so report the collapsed pill line as wider than its box. */
function mockSelectionsLineOverflow(testId: string) {
  const proto = HTMLElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "scrollWidth");
  Object.defineProperty(proto, "scrollWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset.testid === testId ? 400 : (descriptor?.get?.call(this) ?? 0);
    },
  });
  return () => {
    if (descriptor) Object.defineProperty(proto, "scrollWidth", descriptor);
    else delete (proto as { scrollWidth?: number }).scrollWidth;
  };
}

function manyColors(): Color[] {
  return [
    ...colors(),
    { id: "y", name: "Yellow" },
    { id: "o", name: "Orange" },
    { id: "p", name: "Purple" },
    { id: "w", name: "White" },
    { id: "n", name: "Brown" },
  ];
}
