import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { MenuSelectField } from "src/inputs/MenuSelectField/MenuSelectField";
import { FieldFrame, groupByOptions, open } from "src/inputs/MenuSelectField/storyHelpers";
import { newStory, withBeamDecorator, withDimensions } from "src/utils/sb";
import { userEvent, within } from "storybook/test";

export default {
  title: "Playground/Menu Select Behavior",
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

/** Nothing picked across records holding three values. The legend explains each value's dot. */
export const Mixed = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>();
    return (
      <FieldFrame>
        <MenuSelectField
          label="Group by"
          options={groupByOptions()}
          value={value}
          onSelect={setValue}
          mixedValues={["cc", "level", "room"]}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** Disabled rows, including one with a reason. */
export const DisabledOptions = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>();
    return (
      <FieldFrame>
        <MenuSelectField
          label="Group by"
          options={groupByOptions()}
          disabledOptions={["feature", { value: "level", reason: "Levels aren't configured for this project" }]}
          value={value}
          onSelect={setValue}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** `unsetLabel` stays first and is selected when the value is empty. */
export const UnsetLabel = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>();
    return (
      <FieldFrame>
        <MenuSelectField
          label="Group by"
          options={groupByOptions()}
          unsetLabel="None"
          value={value}
          onSelect={setValue}
        />
      </FieldFrame>
    );
  },
  { play: open("groupBy") },
);

/** `onAddNew` lists `Add "<search>"`; the caller creates and selects the option. */
export const AddNew = newStory(
  () => {
    const [options, setOptions] = useState(groupByOptions());
    const [value, setValue] = useState<string | undefined>();
    return (
      <FieldFrame>
        <MenuSelectField
          label="Group by"
          options={options}
          value={value}
          onSelect={setValue}
          onAddNew={(name) => {
            const id = `new-${options.length}`;
            setOptions([...options, { id, name }]);
            setValue(id);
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

/** `getOptionMenuLabel` replaces the row. The closed field still shows the option name. */
export const CustomLabel = newStory(
  () => {
    const [value, setValue] = useState<string | undefined>("cc");
    return (
      <FieldFrame>
        <MenuSelectField
          label="Group by"
          options={groupByOptions()}
          value={value}
          onSelect={setValue}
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
