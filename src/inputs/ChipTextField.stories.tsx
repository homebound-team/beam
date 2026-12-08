import type { Meta } from "@storybook/react-vite";
import { Css } from "src/Css";
import { ChipTextField } from "src/inputs/ChipTextField";
import { noop } from "src/utils/helpers";
import { newStory } from "src/utils/sb";
import { action } from "storybook/actions";
import { waitFor, within } from "storybook/test";

export default {
  title: "Inputs/ChipTextField",
  component: ChipTextField,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export const DefaultChip = newStory(
  () => {
    return (
      <div css={Css.df.gap1.bgWhite.p2.$}>
        <ChipTextField
          value="Add new"
          label="Chip Field"
          onChange={noop}
          onFocus={action("onFocus")}
          onBlur={action("onBlur")}
          required
        />
        <ChipTextField
          value={"Focused"}
          label="Focused"
          onChange={noop}
          onFocus={action("onFocus")}
          onBlur={action("onBlur")}
          autoFocus
        />
      </div>
    );
  },
  {
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      return waitFor(async () => {
        await canvas.getByText("Focused").focus();
      });
    },
  },
);
