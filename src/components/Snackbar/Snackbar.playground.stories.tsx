import type { Meta } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { Button, type ButtonVariant } from "src/components/Button";
import { type Offset, Snackbar } from "src/components/Snackbar/Snackbar";
import type { SnackbarNoticeProps } from "src/components/Snackbar/SnackbarNotice";
import { useSnackbar } from "src/components/Snackbar/useSnackbar";
import { Css } from "src/Css";
import { withBeamDecorator } from "src/utils/sb";
import { action } from "storybook/actions";

type SnackBarStoryProps = {
  actionLabel?: string;
  actionVariant?: ButtonVariant;
  offset?: Offset;
  notices: SnackbarNoticeProps[];
} & Omit<SnackbarNoticeProps, "action">;

export default {
  title: "Playground/Snackbar",
  component: Snackbar,
  decorators: [withBeamDecorator],
  args: {
    icon: undefined,
    persistent: false,
    hideCloseButton: false,
    message: "Hey there, I am a snackbar notice!",
    actionLabel: "",
    actionVariant: undefined,
  },
  argTypes: {
    icon: { control: { type: "select" }, options: [undefined, "error", "info", "success", "warning"] },
    actionVariant: {
      options: ["primary", "secondary", "tertiary", "text", "danger"],
      control: { type: "select" },
      name: "action.variant",
    },
    actionLabel: { name: "action.label" },
  },
  parameters: {
    controls: { exclude: "notices" },
    chromatic: { disableSnapshot: true },
  },
} as Meta<SnackBarStoryProps>;

export function SystematicClose(args: SnackBarStoryProps) {
  const { triggerNotice, closeNotice } = useSnackbar();
  const [noticeOpen, setNoticeOpen] = useState(false);
  const noticeId = "customId";
  const { actionLabel, actionVariant, ...noticeProps } = args;

  const triggerOnClick = useCallback(
    () => {
      triggerNotice({
        ...noticeProps,
        ...(actionLabel
          ? { action: { label: actionLabel, variant: actionVariant, onClick: action(`${actionLabel} clicked`) } }
          : undefined),
        id: noticeId,
        persistent: true,
        onClose: () => setNoticeOpen(false),
      });
      setNoticeOpen(true);
    },
    // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [noticeId],
  );

  const closeOnClick = useCallback(() => {
    closeNotice(noticeId);
    setNoticeOpen(false);
  }, [closeNotice]);

  return (
    <div css={Css.df.gap2.$}>
      <Button onClick={triggerOnClick} label="Trigger notice" disabled={noticeOpen} />
      <Button variant="secondary" onClick={closeOnClick} label="Close notice" disabled={!noticeOpen} />
    </div>
  );
}
SystematicClose.parameters = { controls: { exclude: ["notices", "persistent", "hideCloseButton"] } };
