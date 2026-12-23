import { fireEvent } from "@testing-library/react";
import { useState } from "react";
import { MenuMultiSelectField, type MenuMultiSelectFieldProps } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import { optionDomId } from "src/inputs/MenuSelectField/internal/OptionList";
import type { MixedValueCounts } from "src/inputs/MenuSelectField/types";
import type { NestedOption, TreeSelectResponse } from "src/inputs/TreeSelectField/utils";
import type { OptionsOrLoad } from "src/inputs/internal/selectFieldHelpers";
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

    it("uses the pill label over the menu label for each list pill", async () => {
      // Given a pill label and a menu label
      const r = await render(
        <MultiHarness
          initial={["r"]}
          selectionView="selectionList"
          getOptionMenuLabel={(option) => `Menu ${option.name}`}
          getOptionPillLabel={(option) => `Pill ${option.name}`}
        />,
      );
      // Then the list pill shows the pill label
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Pill Red");
      // And when opening the menu
      click(r.color);
      // Then its row keeps the menu label
      expect(getOption(r.color, "Red")).toHaveTextContent("Menu Red");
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

  describe("nested options", () => {
    it("starts with every group collapsed", async () => {
      // Given a tree with nothing selected
      const r = await render(<NestedHarness />);
      // When opening it
      click(r.sports);
      // Then only the roots show
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "Golf"]);
    });

    it("starts with every group open when defaultExpanded", async () => {
      // Given a tree that starts expanded
      const r = await render(<NestedHarness defaultExpanded />);
      // When opening it
      click(r.sports);
      // Then each group's children show
      expect(getOptions(r.sports)).toEqual(["Baseball", "MLB", "MiLB", "Basketball", "NBA", "WNBA", "Golf"]);
      // And a chevron can still collapse its group
      click(r.sports_expand_baseball);
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
    });

    it("expands the groups that hold a selection", async () => {
      // Given a nested option selected
      const r = await render(<NestedHarness initial={["nba"]} />);
      // When opening it
      click(r.sports);
      // Then its group is expanded and partially checked, and other groups stay collapsed
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
      expect(getSelected(r.sports)).toBe("NBA");
      expect(checkboxOf(r.sports, "Basketball")).toHaveAttribute("data-checked", "mixed");
    });

    it("expands the groups that hold a dotted value", async () => {
      // Given some records hold NBA, and nothing is selected
      const r = await render(<NestedHarness mixedValues={["nba"]} />);
      // When opening it
      click(r.sports);
      // Then NBA's group is open and NBA is dotted
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
      expect(getOption(r.sports, "NBA")).toHaveAccessibleDescription("Mixed Selected rows have different values.");
      // And the checkboxes ignore the dot: NBA is unchecked, Basketball isn't partial
      expect(checkboxOf(r.sports, "NBA")).toHaveAttribute("data-checked", "false");
      expect(checkboxOf(r.sports, "Basketball")).toHaveAttribute("data-checked", "false");
    });

    it("does not dot a value its selected parent covers", async () => {
      // Given Basketball selected, and records holding NBA
      const r = await render(<NestedHarness initial={["basketball"]} mixedValues={["nba"]} />);
      // When opening it
      click(r.sports);
      // Then NBA is checked through its parent, so nothing is dotted
      expect(getOption(r.sports, "NBA")).toHaveAttribute("aria-selected", "true");
      expect(getOption(r.sports, "NBA")).not.toHaveAccessibleDescription();
      expect(r.query.sports_mixedLegend).toBeNull();
    });

    it("groups mixed leaves by how many records hold them, with an X that reports the removal", async () => {
      // Given Golf on all 3 lines, NBA on 2, and MLB on 1
      const onSelect = vi.fn();
      const onRemoveMixedValue = vi.fn();
      const r = await render(
        <NestedHarness
          initial={["golf"]}
          selectionView="selectionList"
          selectionDisplay="leaf"
          mixedValues={["nba", "mlb"]}
          mixedValueCounts={{ total: 3, subject: "lines", getCount: (value) => (value === "nba" ? 2 : 1) }}
          onRemoveMixedValue={onRemoveMixedValue}
          onSelectSpy={onSelect}
        />,
      );
      // Then each count gets its own caption
      expect(r.sports_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.Golf$/);
      expect(r.sports_selectionGroup_1).toHaveTextContent(/^Applied to 2 of 3 lines\.NBA$/);
      expect(r.sports_selectionGroup_2).toHaveTextContent(/^Applied to 1 of 3 lines\.MLB$/);
      // When removing NBA with its X
      click(r.selectedOptionPillList_pill_remove_1);
      // Then the field reports it, and leaves the selection alone
      expect(onRemoveMixedValue).toHaveBeenCalledExactlyOnceWith("nba");
      expect(onSelect).not.toHaveBeenCalled();
      // When selecting Basketball
      select(r.sports, "Basketball");
      // Then both its leagues are selected, so NBA is applied to all lines and no longer mixed
      expect(onSelect.mock.calls[0][2].leaf.values).toEqual(["nba", "wnba", "golf"]);
      expect(r.sports_selectionGroup_0).toHaveTextContent(/^Applied to all lines\.NBAWNBAGolf$/);
      expect(r.sports_selectionGroup_1).toHaveTextContent(/^Applied to 1 of 3 lines\.MLB$/);
    });

    it("selects every child when a parent is selected", async () => {
      // Given a tree with nothing selected
      const onSelect = vi.fn();
      const r = await render(<NestedHarness onSelectSpy={onSelect} />);
      // When selecting a parent
      select(r.sports, "Basketball");
      // Then the response covers the parent and its children
      expect(onSelect).toHaveBeenLastCalledWith(["basketball", "nba", "wnba"], [basketball(), nba(), wnba()], {
        all: { values: ["basketball", "nba", "wnba"], options: [basketball(), nba(), wnba()] },
        leaf: { values: ["nba", "wnba"], options: [nba(), wnba()] },
        root: { values: ["basketball"], options: [basketball()] },
      });
      // And the badge counts every selected option
      expect(r.sports_count).toHaveTextContent("3");
    });

    it("selects the parent once every child is selected", async () => {
      // Given one child selected
      const onSelect = vi.fn();
      const r = await render(<NestedHarness initial={["nba"]} onSelectSpy={onSelect} />);
      // When selecting its sibling
      select(r.sports, "WNBA");
      // Then the parent is selected too
      expect(onSelect).toHaveBeenLastCalledWith(["basketball", "nba", "wnba"], [basketball(), nba(), wnba()], {
        all: { values: ["basketball", "nba", "wnba"], options: [basketball(), nba(), wnba()] },
        leaf: { values: ["nba", "wnba"], options: [nba(), wnba()] },
        root: { values: ["basketball"], options: [basketball()] },
      });
    });

    it("deselects the parent when a child is deselected", async () => {
      // Given a selected parent
      const onSelect = vi.fn();
      const r = await render(<NestedHarness initial={["basketball"]} onSelectSpy={onSelect} />);
      // When deselecting one of its children
      select(r.sports, "NBA");
      // Then only the other child remains
      expect(onSelect).toHaveBeenLastCalledWith(["wnba"], [wnba()], {
        all: { values: ["wnba"], options: [wnba()] },
        leaf: { values: ["wnba"], options: [wnba()] },
        root: { values: ["wnba"], options: [wnba()] },
      });
    });

    it("keeps a selected pill when the next options omit that node", async () => {
      // Given a tree
      function Page() {
        const [options, setOptions] = useState(sports());
        const [values, setValues] = useState<string[]>([]);
        return (
          <>
            <button
              data-testid="showBaseball"
              onClick={() => setOptions([{ id: "baseball", name: "Baseball", children: [{ id: "mlb", name: "MLB" }] }])}
            />
            <MenuMultiSelectField label="Sports" options={options} values={values} onSelect={setValues} />
          </>
        );
      }
      const r = await render(<Page />);
      // When Golf is selected and the list is replaced with Baseball
      select(r.sports, "Golf");
      click(r.showBaseball);
      // Then the menu lists Baseball only, and Golf stays a pill
      expect(getOptions(r.sports)).toEqual(["Baseball"]);
      expect(r.sports_selections_pill_0).toHaveTextContent("Golf");
      expect(r.sports_count).toHaveTextContent("1");
    });

    it("removes a child and its parent when that child's pill is clicked", async () => {
      // Given a selected parent, listed as pills for the parent and its children
      const onSelect = vi.fn();
      const r = await render(<NestedHarness initial={["basketball"]} onSelectSpy={onSelect} />);
      click(r.sports);
      // When clicking the NBA pill
      const nba = r.getAllByTestId("sports_selections_pill").find((pill) => pill.textContent === "NBA");
      expect(nba).toBeDefined();
      if (!nba) return;
      click(nba);
      // Then the parent comes off with it, and only WNBA remains
      expect(onSelect).toHaveBeenLastCalledWith(["wnba"], [wnba()], {
        all: { values: ["wnba"], options: [wnba()] },
        leaf: { values: ["wnba"], options: [wnba()] },
        root: { values: ["wnba"], options: [wnba()] },
      });
    });

    it("treats a parent value as its whole subtree", async () => {
      // Given only the parent's value on record
      const r = await render(<NestedHarness initial={["basketball"]} />);
      // When opening it
      click(r.sports);
      // Then the parent and its children are all checked
      expect(getSelected(r.sports)).toEqual(["Basketball", "NBA", "WNBA"]);
    });

    it("expands only from the chevron", async () => {
      // Given an open tree
      const onSelect = vi.fn();
      const r = await render(<NestedHarness onSelectSpy={onSelect} />);
      click(r.sports);
      // When clicking the chevron
      click(r.sports_expand_basketball);
      // Then the group expands without selecting anything
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
      expect(r.sports_expand_basketball).toHaveAttribute("aria-expanded", "true");
      expect(onSelect).not.toHaveBeenCalled();
      // And clicking the chevron again collapses it
      click(r.sports_expand_basketball);
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "Golf"]);
    });

    it("selects from the row without expanding it", async () => {
      // Given an open tree
      const r = await render(<NestedHarness />);
      // When selecting a parent row
      select(r.sports, "Baseball");
      // Then the group stays collapsed
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "Golf"]);
      expect(getSelected(r.sports)).toBe("Baseball");
    });

    it("does not render a leaf chevron", async () => {
      // Given an open tree
      const r = await render(<NestedHarness />);
      click(r.sports);
      // Then only groups have a chevron
      expect(r.query.sports_expand_golf).toBeNull();
      expect(r.sports_expand_baseball).toBeInTheDocument();
    });

    it("expands and collapses with the arrow keys", async () => {
      // Given an open tree with Basketball focused
      const r = await render(<NestedHarness />);
      click(r.sports);
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowDown" });
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowDown" });
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 1));
      // When pressing ArrowRight
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowRight" });
      // Then the group expands and focus stays on it
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 1));
      // And ArrowRight again steps into the first child, ArrowLeft steps back out
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowRight" });
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 2));
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowLeft" });
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 1));
      // And ArrowLeft on the group collapses it
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowLeft" });
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "Golf"]);
    });

    it("moves focus to the group when collapsing over a focused child", async () => {
      // Given a focused child
      const r = await render(<NestedHarness initial={["nba"]} />);
      click(r.sports);
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowDown" });
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowDown" });
      fireEvent.keyDown(r.sports_listbox, { key: "ArrowDown" });
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 2));
      // When collapsing its group from the chevron
      click(r.sports_expand_basketball);
      // Then focus is on the group
      expect(activeOption(r.sports_listbox)).toBe(optionDomId(r.sports_listbox.id, 1));
    });

    it("keeps expanded and collapsed groups when reopened", async () => {
      // Given NBA selected, so Basketball opens expanded
      const r = await render(<NestedHarness initial={["nba"]} />);
      click(r.sports);
      // When expanding Baseball, collapsing Basketball, and closing the menu
      click(r.sports_expand_baseball);
      click(r.sports_expand_basketball);
      fireEvent.keyDown(r.sports_listbox, { key: "Escape" });
      // Then reopening shows the groups as the user left them, even though Basketball holds a selection
      click(r.sports);
      expect(getOptions(r.sports)).toEqual(["Baseball", "MLB", "MiLB", "Basketball", "Golf"]);
    });

    it("shows matches with their ancestors and descendants while searching", async () => {
      // Given a tree long enough to search
      const r = await render(<NestedHarness options={manySports()} />);
      click(r.sports);
      // When searching for a nested option
      type(r.sports_search, "wnba");
      // Then the match shows under its parent
      expect(getOptions(r.sports)).toEqual(["Basketball", "WNBA"]);
      // When searching for a parent
      type(r.sports_search, "basket");
      // Then all of its children show
      expect(getOptions(r.sports)).toEqual(["Basketball", "NBA", "WNBA"]);
      // When clearing the search
      type(r.sports_search, "");
      // Then the groups are collapsed again
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "Football", "Golf", "Hockey"]);
    });

    it("does not cascade into disabled children", async () => {
      // Given a disabled child
      const onSelect = vi.fn();
      const r = await render(<NestedHarness onSelectSpy={onSelect} disabledOptions={["wnba"]} />);
      // When selecting its parent
      select(r.sports, "Basketball");
      // Then the disabled child stays unselected
      expect(onSelect).toHaveBeenLastCalledWith(["basketball", "nba"], [basketball(), nba()], {
        all: { values: ["basketball", "nba"], options: [basketball(), nba()] },
        leaf: { values: ["nba"], options: [nba()] },
        root: { values: ["basketball"], options: [basketball()] },
      });
    });

    it("shows one value under each parent that contains it", async () => {
      // Given the same child under two parents
      const onSelect = vi.fn();
      const r = await render(<NestedHarness options={sharedChild()} onSelectSpy={onSelect} />);
      // When opening it and expanding both groups
      click(r.sports);
      click(r.sports_expand_p1);
      click(r.sports_expand_p2);
      // Then the child is listed twice
      expect(getOptions(r.sports)).toEqual(["Parent 1", "Child 1", "Parent 2", "Child 1"]);
      // When selecting the first copy
      select(r.sports, "Child 1");
      // Then both copies are selected, and the value is returned once
      const [p1, p2] = sharedChild();
      const c1 = { id: "c1", name: "Child 1" };
      expect(getSelected(r.sports)).toEqual(["Parent 1", "Child 1", "Parent 2", "Child 1"]);
      expect(onSelect).toHaveBeenLastCalledWith(["p1", "c1", "p2"], [p1, c1, p2], {
        all: { values: ["p1", "c1", "p2"], options: [p1, c1, p2] },
        leaf: { values: ["c1"], options: [c1] },
        root: { values: ["p1", "p2"], options: [p1, p2] },
      });
    });

    it("selects every copy when only one parent is the value", async () => {
      // Given one parent selected
      const r = await render(<NestedHarness options={sharedChild()} initial={["p1"]} />);
      // When opening it
      click(r.sports);
      // Then both groups are open and both copies of the child are checked
      expect(getSelected(r.sports)).toEqual(["Parent 1", "Child 1", "Parent 2", "Child 1"]);
    });

    it("names a repeated value once in a proposal", async () => {
      // Given the same child under two parents, and a proposal for its parent
      const r = await render(<NestedHarness options={sharedChild()} initial={["c1"]} proposedValues={["p1"]} />);
      // Then the struck-through original names that child once
      expect(r.sports_originalValue).toHaveTextContent(/^Child 1$/);
    });

    it("does not list a nested current value as its own root", async () => {
      // Given a selected leaf as `current`, and the loaded tree that already contains it
      const r = await render(
        <NestedHarness
          initial={["nba"]}
          options={{
            current: { id: "nba", name: "NBA" },
            load: async () => {},
            options: sports(),
          }}
        />,
      );

      // When the menu opens
      click(r.sports);

      // Then NBA stays under Basketball
      expect(getOptions(r.sports)).toEqual(["Baseball", "Basketball", "NBA", "WNBA", "Golf"]);
    });

    it("counts every selection by default", async () => {
      // Given a selected parent and a lone leaf
      const r = await render(<NestedHarness initial={["basketball", "golf"]} />);
      // Then the count badge counts the parent and each selected child
      expect(r.sports_count).toHaveTextContent("4");
    });

    it("counts root selections when asked", async () => {
      // Given a selected parent and a lone leaf, counted by the highest selection
      const r = await render(<NestedHarness initial={["basketball", "golf"]} selectionDisplay="root" />);
      // Then the count badge collapses the parent's children
      expect(r.sports_count).toHaveTextContent("2");
    });

    it("counts leaf selections when asked", async () => {
      // Given a selected parent and a lone leaf, counted by leaf
      const r = await render(<NestedHarness initial={["basketball", "golf"]} selectionDisplay="leaf" />);
      // Then the count badge counts every selected leaf
      expect(r.sports_count).toHaveTextContent("3");
    });

    it("shows every selection as an in-field pill by default", async () => {
      // Given a selected parent and a lone leaf, shown in the field
      const r = await render(<NestedHarness initial={["basketball", "golf"]} />);
      // Then each option the count includes is a pill, parents and children alike
      expect(r.sports_pill_0).toHaveTextContent("Basketball");
      expect(r.sports_pill_1).toHaveTextContent("NBA");
      expect(r.sports_pill_2).toHaveTextContent("WNBA");
      expect(r.sports_pill_3).toHaveTextContent("Golf");
      expect(r.sports_count).toHaveTextContent("4");
    });

    it("shows only a count badge when selectionView is badgeOnly", async () => {
      // Given a selected parent and a lone leaf, shown as badge only
      const r = await render(<NestedHarness initial={["basketball", "golf"]} selectionView="badgeOnly" />);
      // Then only the count badge is shown, and no in-field pills
      expect(r.sports_count).toHaveTextContent("4");
      expect(r.query.sports_pill_0).toBeNull();
    });

    it("shows only the root selections as in-field pills when selectionDisplay is root", async () => {
      // Given a selected parent and a lone leaf, shown in the field by root
      const r = await render(
        <NestedHarness initial={["basketball", "golf"]} selectionView="inField" selectionDisplay="root" />,
      );
      // Then the parent's children are not pills, and the badge counts the two roots
      expect(r.sports_pill_0).toHaveTextContent("Basketball");
      expect(r.sports_pill_1).toHaveTextContent("Golf");
      expect(r.query.sports_pill_2).toBeNull();
      expect(r.sports_count).toHaveTextContent("2");
    });

    it("lists the selectionDisplay bucket below the field when selectionList", async () => {
      // Given a selected parent and a lone leaf, listed below the field by leaf
      const r = await render(
        <NestedHarness initial={["basketball", "golf"]} selectionView="selectionList" selectionDisplay="leaf" />,
      );
      // Then every selected leaf is a pill below the field
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("NBA");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("WNBA");
      expect(r.selectedOptionPillList_pill_value_2).toHaveTextContent("Golf");
    });

    it("lists a removed leaf with an ignore control and restores it", async () => {
      // Given NBA and WNBA on record and a proposal that keeps only NBA, listed by leaf
      const onSelect = vi.fn();
      const r = await render(
        <NestedHarness
          initial={["nba", "wnba"]}
          proposedValues={["nba"]}
          selectionView="selectionList"
          selectionDisplay="leaf"
          onSelectSpy={onSelect}
        />,
      );
      // Then WNBA is listed after NBA as a removal
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("NBA");
      expect(r.selectedOptionPillList_pill_value_1).toHaveTextContent("WNBA");
      expect(r.selectedOptionPillList_pill_ignore).toBeInTheDocument();
      // When ignoring the removal
      click(r.selectedOptionPillList_pill_ignore);
      // Then WNBA is selected again with its parent, and the removal is gone
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenLastCalledWith(["basketball", "nba", "wnba"], [basketball(), nba(), wnba()], {
        all: { values: ["basketball", "nba", "wnba"], options: [basketball(), nba(), wnba()] },
        leaf: { values: ["nba", "wnba"], options: [nba(), wnba()] },
        root: { values: ["basketball"], options: [basketball()] },
      });
      expect(r.query.selectedOptionPillList_pill_ignore).toBeNull();
    });

    it("removes a selection from its list pill", async () => {
      // Given Golf listed below the field
      const r = await render(<NestedHarness initial={["golf"]} selectionView="selectionList" />);
      // When removing the Golf pill
      click(r.selectedOptionPillList_pill_remove_0);
      // Then no selection is listed
      expect(r.query.selectedOptionPillList).toBeNull();
    });

    it("hides list remove controls when the field is readOnly", async () => {
      // Given a read-only tree with Golf listed below the field
      const r = await render(<NestedHarness initial={["golf"]} selectionView="selectionList" readOnly />);
      // Then Golf shows as a pill without a remove control
      expect(r.selectedOptionPillList_pill_value_0).toHaveTextContent("Golf");
      expect(r.query.selectedOptionPillList_pill_remove_0).toBeNull();
    });

    it("scopes a disabled nested option tooltip to the field prefix", async () => {
      // Given a nested select with a disabled leaf and an explicit prefix
      const r = await render(
        <MenuMultiSelectField
          label="Sports"
          options={[{ id: "basketball", name: "Basketball", children: [{ id: "nba", name: "NBA" }] }]}
          values={[]}
          onSelect={() => {}}
          disabledOptions={[{ value: "nba", reason: "No access" }]}
          defaultExpanded
          data-testid="leagues"
        />,
      );
      // When opening the tree
      click(r.leagues);
      // Then the leaf tooltip is directly addressable
      expect(r.leagues_option_tooltip).toHaveAttribute("title", "No access");
    });

    it("shows a tooltip on parent and leaf rows", async () => {
      // Given an open tree whose rows each have a tooltip
      const r = await render(
        <NestedHarness options={[basketball()]} defaultExpanded getOptionTooltip={(sport) => `About ${sport.name}`} />,
      );
      // When opening it
      click(r.sports);
      // Then the parent and both leaves have theirs
      expect(r.sports_option_tooltip_0).toHaveAttribute("title", "About Basketball");
      expect(r.sports_option_tooltip_1).toHaveAttribute("title", "About NBA");
      expect(r.sports_option_tooltip_2).toHaveAttribute("title", "About WNBA");
    });

    it("passes selection buckets for a flat list", async () => {
      // Given a list without nested options
      const onSelect = vi.fn();
      const golf = { id: "golf", name: "Golf" };
      const r = await render(
        <NestedHarness options={[golf, { id: "tennis", name: "Tennis" }]} onSelectSpy={onSelect} />,
      );
      // When selecting one
      select(r.sports, "Golf");
      // Then onSelect gets the values, options, and selection buckets
      expect(onSelect).toHaveBeenLastCalledWith(["golf"], [golf], {
        all: { values: ["golf"], options: [golf] },
        leaf: { values: ["golf"], options: [golf] },
        root: { values: ["golf"], options: [golf] },
      });
    });

    it("keeps the caller's option order", async () => {
      // Given nested options listed out of alphabetical order
      const r = await render(
        <NestedHarness
          options={[
            { id: "zulu", name: "Zulu", children: [{ id: "yankee", name: "Yankee" }] },
            { id: "alpha", name: "Alpha" },
          ]}
        />,
      );
      // When opening it
      click(r.sports);
      // Then the roots keep that order
      expect(getOptions(r.sports)).toEqual(["Zulu", "Alpha"]);
    });

    it("offers onAddNew over nested options", async () => {
      // Given nested options and onAddNew
      const onAddNew = vi.fn();
      const onSelect = vi.fn();
      const r = await render(<NestedHarness onAddNew={onAddNew} onSelectSpy={onSelect} />);
      click(r.sports);
      // When typing text that names no option and choosing the add row
      type(r.sports_search, "Rugby");
      select(r.sports, 'Add "Rugby"');
      // Then onAddNew gets the text, and the selection is untouched
      expect(onAddNew).toHaveBeenCalledWith("Rugby");
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("commits the normalized tree proposal when onAddNew runs in AI mode", async () => {
      // Given a parent-only AI proposal and onAddNew
      const onAddNew = vi.fn();
      const onSelect = vi.fn();
      const r = await render(
        <NestedHarness initial={["golf"]} proposedValues={["basketball"]} onAddNew={onAddNew} onSelectSpy={onSelect} />,
      );
      click(r.sports);
      // When choosing the add row
      type(r.sports_search, "Rugby");
      select(r.sports, 'Add "Rugby"');
      // Then the committed proposal includes the parent's children before onAddNew runs
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(["basketball", "nba", "wnba"], [basketball(), nba(), wnba()], {
        all: { values: ["basketball", "nba", "wnba"], options: [basketball(), nba(), wnba()] },
        leaf: { values: ["nba", "wnba"], options: [nba(), wnba()] },
        root: { values: ["basketball"], options: [basketball()] },
      });
      expect(onAddNew).toHaveBeenCalledExactlyOnceWith("Rugby");
    });

    it("keeps tree mode when the options become a flat list", async () => {
      // Given a tree with selectionDisplay="root" and Basketball selected
      const onSelect = vi.fn();
      const golf = { id: "golf", name: "Golf" };
      const r = await render(
        <TestSwapOptionsField
          initialOptions={sports()}
          nextOptions={[golf]}
          initialValues={["basketball", "nba", "wnba"]}
          selectionDisplay="root"
          onSelectSpy={onSelect}
        />,
      );
      expect(r.sports_count).toHaveTextContent("1");
      // When options become a flat leaf-only list
      click(r.swapOptions);
      // Then the badge and pills keep root bucketing instead of expanding to every node
      expect(r.sports_count).toHaveTextContent("1");
      expect(r.sports_pill_0).toHaveTextContent("Basketball");
      expect(r.query.sports_pill_1).toBeNull();
      // And selecting Golf still passes selection buckets
      select(r.sports, "Golf");
      expect(onSelect).toHaveBeenLastCalledWith(
        ["golf", "basketball", "nba", "wnba"],
        [golf, basketball(), nba(), wnba()],
        {
          all: { values: ["golf", "basketball", "nba", "wnba"], options: [golf, basketball(), nba(), wnba()] },
          leaf: { values: ["golf", "nba", "wnba"], options: [golf, nba(), wnba()] },
          root: { values: ["golf", "basketball"], options: [golf, basketball()] },
        },
      );
    });

    it("keeps the caller's order after the options become flat leaves", async () => {
      // Given a tree with neither selectionDisplay nor defaultExpanded set
      const onSelect = vi.fn();
      const zulu = { id: "z", name: "Zulu" };
      const alpha = { id: "a", name: "Alpha" };
      const r = await render(
        <TestSwapOptionsField initialOptions={sports()} nextOptions={[zulu, alpha]} onSelectSpy={onSelect} />,
      );
      // When options become flat leaves out of alphabetical order
      click(r.swapOptions);
      click(r.sports);
      // Then autoSort stays off and selecting still passes selection buckets
      expect(getOptions(r.sports)).toEqual(["Zulu", "Alpha"]);
      select(r.sports, "Zulu");
      expect(onSelect).toHaveBeenLastCalledWith(["z"], [zulu], {
        all: { values: ["z"], options: [zulu] },
        leaf: { values: ["z"], options: [zulu] },
        root: { values: ["z"], options: [zulu] },
      });
    });

    it("treats options with empty children as a flat list", async () => {
      // Given options whose `children` arrays are empty
      const r = await render(
        <NestedHarness
          options={[
            { id: "z", name: "Zulu", children: [] },
            { id: "a", name: "Alpha", children: [] },
          ]}
        />,
      );
      // When opening the menu
      click(r.sports);
      // Then the list stays flat (auto-sorted, with no expand toggle)
      expect(getOptions(r.sports)).toEqual(["Alpha", "Zulu"]);
      expect(r.query.sports_expand_z).toBeNull();
    });

    it("passes selection buckets before lazy options load", async () => {
      // Given a lazy-loaded tree whose current option is a leaf, with selectionDisplay set
      const onSelect = vi.fn();
      const r = await render(
        <NestedHarness
          initial={["nba"]}
          selectionView="selectionList"
          selectionDisplay="leaf"
          onSelectSpy={onSelect}
          options={{
            current: { id: "nba", name: "NBA" },
            load: async () => {},
            options: undefined,
          }}
        />,
      );
      // When removing the pill before opening the menu
      click(r.selectedOptionPillList_pill_remove_0);
      // Then onSelect still receives the selection buckets
      expect(onSelect).toHaveBeenLastCalledWith([], [], {
        all: { values: [], options: [] },
        leaf: { values: [], options: [] },
        root: { values: [], options: [] },
      });
    });

    it("marks ancestors indeterminate and keeps descendants when ancestor and descendant both match search", async () => {
      // Given a 3-level tree where both a grandparent and a grandchild match the same search term
      const deepOptions: NestedOption<Sport>[] = [
        {
          id: "gp",
          name: "West Region",
          children: [
            {
              id: "p1",
              name: "North",
              children: [
                { id: "c1", name: "West Bay" },
                { id: "c2", name: "East Bay" },
              ],
            },
            { id: "p2", name: "South" },
          ],
        },
        ...manySports(),
      ];
      const r = await render(<NestedHarness options={deepOptions} initial={["c1"]} />);
      click(r.sports);
      // Then both parent and grandparent are indeterminate
      expect(checkboxOf(r.sports, "North")).toHaveAttribute("data-checked", "mixed");
      expect(checkboxOf(r.sports, "West Region")).toHaveAttribute("data-checked", "mixed");
      // When searching for a term matching both the grandparent and a grandchild
      type(r.sports_search, "west");
      // Then every descendant of the matching grandparent stays visible
      expect(getOptions(r.sports)).toEqual(["West Region", "North", "West Bay", "East Bay", "South"]);
    });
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

type Sport = { id: string; name: string };

type NestedHarnessProps = DistributiveOmit<
  MenuMultiSelectFieldProps<Sport, string>,
  "label" | "options" | "values" | "onSelect"
> & {
  onSelectSpy?: (values: string[], opts: Sport[], selection: TreeSelectResponse<Sport, string>) => void;
  initial?: string[];
  options?: OptionsOrLoad<NestedOption<Sport>>;
};

function NestedHarness(props: NestedHarnessProps) {
  const { onSelectSpy, initial = [], options = sports(), ...others } = props;
  const [values, setValues] = useState<string[]>(initial);
  return (
    <MenuMultiSelectField<Sport, string>
      label="Sports"
      options={options}
      values={values}
      onSelect={(next, opts, selection) => {
        onSelectSpy?.(next, opts, selection);
        setValues(next);
      }}
      {...others}
    />
  );
}

type TestSwapOptionsFieldProps = {
  initialOptions: NestedOption<Sport>[];
  nextOptions: NestedOption<Sport>[];
  initialValues?: string[];
  selectionDisplay?: MenuMultiSelectFieldProps<Sport, string>["selectionDisplay"];
  onSelectSpy?: (values: string[], opts: Sport[], selection: TreeSelectResponse<Sport, string>) => void;
};

function TestSwapOptionsField(props: TestSwapOptionsFieldProps) {
  const { initialOptions, nextOptions, initialValues = [], selectionDisplay, onSelectSpy } = props;
  const [options, setOptions] = useState<NestedOption<Sport>[]>(initialOptions);
  const [values, setValues] = useState<string[]>(initialValues);
  return (
    <>
      <button data-testid="swapOptions" onClick={() => setOptions(nextOptions)} />
      <MenuMultiSelectField
        label="Sports"
        options={options}
        values={values}
        selectionDisplay={selectionDisplay}
        onSelect={(next, opts, selection) => {
          onSelectSpy?.(next, opts, selection);
          setValues(next);
        }}
      />
    </>
  );
}

function activeOption(listbox: HTMLElement): string | null {
  return listbox.getAttribute("aria-activedescendant");
}

function checkboxOf(sports: HTMLElement, label: string): Element | null {
  return getOption(sports, label).querySelector("[data-checked]");
}

function nba(): NestedOption<Sport> {
  return { id: "nba", name: "NBA" };
}

function wnba(): NestedOption<Sport> {
  return { id: "wnba", name: "WNBA" };
}

function basketball(): NestedOption<Sport> {
  return { id: "basketball", name: "Basketball", children: [nba(), wnba()] };
}

function sports(): NestedOption<Sport>[] {
  return [
    {
      id: "baseball",
      name: "Baseball",
      children: [
        { id: "mlb", name: "MLB" },
        { id: "milb", name: "MiLB" },
      ],
    },
    basketball(),
    { id: "golf", name: "Golf" },
  ];
}

function sharedChild(): NestedOption<Sport>[] {
  return [
    { id: "p1", name: "Parent 1", children: [{ id: "c1", name: "Child 1" }] },
    { id: "p2", name: "Parent 2", children: [{ id: "c1", name: "Child 1" }] },
  ];
}

function manySports(): NestedOption<Sport>[] {
  const [baseball, basketballOption, golf] = sports();
  return [
    baseball,
    basketballOption,
    {
      id: "football",
      name: "Football",
      children: [
        { id: "nfl", name: "NFL" },
        { id: "ncaa", name: "NCAA" },
      ],
    },
    golf,
    { id: "hockey", name: "Hockey", children: [{ id: "nhl", name: "NHL" }] },
  ];
}
