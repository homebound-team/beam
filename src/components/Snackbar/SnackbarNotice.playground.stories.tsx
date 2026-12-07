import type { Meta } from "@storybook/react-vite";
import { SnackbarNotice } from "src/components/Snackbar/SnackbarNotice";
import { newStory, withBeamDecorator } from "src/utils/sb";
import { action } from "storybook/actions";
import { userEvent, within } from "storybook/test";

export default {
  title: "Playground/SnackbarNotice",
  component: SnackbarNotice,
  decorators: [withBeamDecorator],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export const NoticeOverflowExpanded = newStory(
  () => (
    <SnackbarNotice
      onClose={action("Close notice")}
      id="1"
      icon="error"
      message={"Snackbar notice that will truncate past three lines. ".repeat(3)}
      action={{ label: "Action", onClick: action("Action clicked"), variant: "tertiary" }}
    />
  ),
  {
    play: async ({ canvasElement }) => {
      await userEvent.click(within(canvasElement).getByTestId("snackbar_expand"));
    },
  },
);
