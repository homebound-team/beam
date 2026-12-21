import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { MenuMultiSelectField } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import {
  FieldFrame,
  groupByOptions,
  open,
  optionTreeItems,
  optionTreeLabel,
} from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, withBeamDecorator, withDimensions } from "src/utils/sb";
import { userEvent, within } from "storybook/test";

export default {
  title: "Playground/Menu Multi Select Behavior",
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=2828-5144",
    },
  },
} as Meta;

/** Every record holds Cost Code; some hold Level or Room, so those get a dot in front of the label. */
export const Mixed = newStory(
  () => {
    const [values, setValues] = useState(["cc"]);
    return (
      <FieldFrame>
        <MenuMultiSelectField
          label="Group by"
          options={groupByOptions()}
          values={values}
          onSelect={setValues}
          mixedValues={["level", "room"]}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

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

/** Every group collapsed when nothing nested is selected. */
export const NestedCollapsed = newStory(() => <NestedField initial={["o8", "o9"]} />, { play: open("options") });

/** Dots sit between an unchecked box and its label, and a group holding one opens like a group holding a selection. */
export const NestedMixed = newStory(
  () => <NestedField initial={["o2", "spkr-109"]} mixedValues={["o1", "o7", "bath-205"]} />,
  { play: open("options") },
);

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

function NestedField(props: {
  initial?: string[];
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
        mixedValues={props.mixedValues}
      />
    </FieldFrame>
  );
}
