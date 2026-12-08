import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { Button } from "src/components/Button";
import { withBeamDecorator } from "src/utils/sb";
import { Toast } from "./Toast";
import type { ToastNoticeProps } from "./ToastContext";
import { useToast } from "./useToast";

type ToastStoryProps = Omit<ToastNoticeProps, "action">;

export default {
  title: "Components/Toast/Toast",
  component: Toast,
  decorators: [withBeamDecorator],
  args: {
    message: "This is a success message",
    type: "success",
  },
} as Meta<ToastStoryProps>;

export function DefaultToast(args: ToastStoryProps) {
  const { message, type } = args;
  const { showToast } = useToast();
  // Immediately show a toast for Chromatic snapshots; the button shows one from the story args.
  useEffect(
    () =>
      showToast({
        message: "Initial notice for chromatic diff purposes to ensure proper placement.",
        type: "success",
      }),
    [showToast],
  );
  return (
    <>
      <Toast />
      <Button onClick={() => showToast({ message, type })} label={"Toast"} />
    </>
  );
}
