import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { MenuMultiSelectField } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import {
  FieldFrame,
  groupByOptions,
  open,
  optionItems,
  optionTreeItems,
  optionTreeLabel,
} from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";
import { userEvent, within } from "storybook/test";

export default {
  title: "Inputs/Select Fields (new)/Menu Behavior/Multi Selection",
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop", "mobile1") },
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=2828-5144",
    },
  },
} as Meta;

/** A checkbox on each row. The menu stays open while options are toggled. */
export const Menu = newStory(() => <MultiField initial={["cc", "room"]} />, { play: open("groupBy") });

/** Every record holds Cost Code; some hold Level or Room, so those get a dot in front of the label. */
export const Mixed = newStory(() => <MultiField initial={["cc"]} mixedValues={["level", "room"]} />, {
  play: open("groupBy"),
});

/** Disabled rows, including one with a reason. */
export const DisabledOptions = newStory(
  () => {
    const [values, setValues] = useState<string[]>([]);
    return (
      <FieldFrame>
        <MenuMultiSelectField
          label="Group by"
          options={groupByOptions()}
          disabledOptions={["feature", { value: "level", reason: "Levels aren't configured for this project" }]}
          values={values}
          onSelect={setValues}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** `onAddNew` lists `Add "<search>"` with a plus; the caller creates the option and adds it to `values`. */
export const AddNew = newStory(
  () => {
    const [options, setOptions] = useState(groupByOptions());
    const [values, setValues] = useState<string[]>(["cc"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField
          label="Group by"
          options={options}
          values={values}
          onSelect={setValues}
          onAddNew={(name) => {
            const id = `new-${options.length}`;
            setOptions([...options, { id, name }]);
            setValues([...values, id]);
          }}
        />
      </FieldFrame>
    );
  },
  {
    play: async (context) => {
      open("groupBy")(context);
      await userEvent.type(await within(document.body).findByTestId("groupBy_search"), "Co");
    },
  },
);

/** `getOptionMenuLabel` replaces the row. The closed field still shows option names. */
export const CustomLabel = newStory(
  () => {
    const [values, setValues] = useState<string[]>(["cc"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField
          label="Group by"
          options={groupByOptions()}
          values={values}
          onSelect={setValues}
          getOptionMenuLabel={(option) => (
            <span css={Css.df.aic.gap1.$}>
              <span css={Css.xsSb.$}>{option.id.toUpperCase()}</span>
              <span>{option.name}</span>
            </span>
          )}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** Expanding the row wraps every pill. The row scrolls once it reaches 40% of the menu. */
export const SelectedPillsExpanded = newStory(
  () => {
    const [values, setValues] = useState(["o1", "o2", "o3", "o4", "o5", "o6"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField label="Community" options={optionItems()} values={values} onSelect={setValues} />
      </FieldFrame>
    );
  },
  {
    play: async (context) => {
      open("community")(context);
      await userEvent.click(await within(document.body).findByTestId("community_selections_toggle"));
    },
  },
);

/** Options with `children` become a tree. Groups holding a selection open expanded, with a partial check on the parent. Other groups start collapsed. */
export const NestedMenu = newStory(() => <NestedField initial={["spkr-109", "o8", "o9"]} />, {
  play: open("options"),
});

/** Every group collapsed when nothing nested is selected. */
export const NestedCollapsed = newStory(() => <NestedField initial={["o8", "o9"]} />, { play: open("options") });

/** `defaultExpanded` starts every group open. */
export const NestedExpanded = newStory(() => <NestedField defaultExpanded />, { play: open("options") });

/** Dots sit between an unchecked box and its label, and a group holding one opens like a group holding a selection. */
export const NestedMixed = newStory(
  () => <NestedField initial={["o2", "spkr-109"]} mixedValues={["o1", "o7", "bath-205"]} />,
  { play: open("options") },
);

/** Searching a code that isn't in the name still finds the group, and keeps its children. */
export const NestedSearch = newStory(() => <NestedField />, {
  play: async (context) => {
    open("options")(context);
    await userEvent.type(await within(document.body).findByTestId("options_search"), "cabdin");
  },
});

/** Disabled rows, including a child that a parent selection skips. */
export const NestedDisabledOptions = newStory(
  () => (
    <NestedField
      initial={["bath"]}
      disabledOptions={["o3", { value: "bath-210", reason: "This bath already has a shower" }]}
    />
  ),
  { play: open("options") },
);

function MultiField(props: { initial?: string[]; mixedValues?: string[] }) {
  const [values, setValues] = useState(props.initial ?? []);
  return (
    <FieldFrame>
      <MenuMultiSelectField
        label="Group by"
        options={groupByOptions()}
        values={values}
        onSelect={setValues}
        mixedValues={props.mixedValues}
      />
    </FieldFrame>
  );
}

function NestedField(props: {
  initial?: string[];
  defaultExpanded?: boolean;
  disabledOptions?: (string | { value: string; reason: string })[];
  mixedValues?: string[];
}) {
  const [values, setValues] = useState(props.initial ?? []);
  return (
    <FieldFrame>
      <MenuMultiSelectField
        label="Options"
        options={optionTreeItems()}
        values={values}
        onSelect={setValues}
        getOptionMenuLabel={optionTreeLabel}
        getOptionSearchText={(option) => option.code ?? []}
        disabledOptions={props.disabledOptions}
        defaultExpanded={props.defaultExpanded}
        mixedValues={props.mixedValues}
      />
    </FieldFrame>
  );
}
