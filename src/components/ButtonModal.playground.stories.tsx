import type { Meta } from "@storybook/react-vite";
import { ButtonModal } from "src/components/ButtonModal";
import { withDimensions, withRouter } from "src/utils/sb";

export default {
  title: "Playground/ButtonModal",
  component: ButtonModal,
  decorators: [withRouter(), withDimensions()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function ButtonModalInteractive() {
  return (
    <ButtonModal
      title={"Modal Title"}
      content={
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam ipsum purus, bibendum sit amet vulputate eget, porta semper ligula."
      }
      trigger={{ label: "Button Modal trigger" }}
    />
  );
}

export function ButtonModalWithTextSecondary() {
  return (
    <ButtonModal
      storybookDefaultOpen
      title={"Modal Title"}
      content={
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam ipsum purus, bibendum sit amet vulputate eget, porta semper ligula."
      }
      trigger={{ label: "Button Modal trigger" }}
      variant={"textSecondary"}
    />
  );
}
