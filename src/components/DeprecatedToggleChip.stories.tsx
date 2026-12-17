import type { Meta } from "@storybook/react-vite";
import { Css, DeprecatedToggleChip, PresentationProvider } from "src/index";
import { newStory } from "src/utils/sb";
import { action } from "storybook/actions";
import { userEvent, waitFor, within } from "storybook/test";

export default {
  title: "Playground/DeprecatedToggleChip",
  component: DeprecatedToggleChip,
  parameters: {
    chromatic: { disableSnapshot: true },
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export const Default = newStory(
  () => (
    <div css={Css.bgWhite.p2.$}>
      <div css={Css.wPx(300).df.fdc.aifs.gap2.$}>
        <ExampleToggleChips />
      </div>
    </div>
  ),
  {
    play: hoverPlayFn(),
  },
);

export const Compact = newStory(
  () => (
    <div css={Css.bgWhite.p2.$}>
      <div css={Css.wPx(300).df.fdc.aifs.gap2.$}>
        <PresentationProvider fieldProps={{ compact: true }}>
          <ExampleToggleChips />
        </PresentationProvider>
      </div>
    </div>
  ),
  {
    play: hoverPlayFn(),
  },
);

function ExampleToggleChips() {
  return (
    <>
      <DeprecatedToggleChip text="Default" onClick={action("click")} />
      <DeprecatedToggleChip text="With Icon" icon="attachment" onClick={action("click")} />
      <DeprecatedToggleChip text="Disabled" disabled onClick={action("click")} />
      <DeprecatedToggleChip text="Hovered" onClick={action("click")} />
      <DeprecatedToggleChip text={"Long text ".repeat(5)} icon="attachment" onClick={action("click")} />
    </>
  );
}

function hoverPlayFn() {
  return async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const chip = canvas.getByText("Hovered");
    return waitFor(async () => {
      await userEvent.hover(chip);
    });
  };
}
