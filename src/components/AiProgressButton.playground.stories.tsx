import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { AiProgressButton, type AiProgressButtonProps } from "src/components/AiProgressButton";
import { Button } from "src/components/Button";
import { Css } from "src/Css";
import { withRouter } from "src/utils/sb";
import { action } from "storybook/actions";
import { userEvent, waitFor, within } from "storybook/test";

export default {
  title: "Playground/AiProgressButton",
  component: AiProgressButton,
  decorators: [withRouter()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function Hovered() {
  return <Sample />;
}
Hovered.play = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement);
  return waitFor(() => userEvent.hover(canvas.getByTestId("viewImportProgress")));
};

export function Focused() {
  return <Sample />;
}
Focused.play = async () => userEvent.tab();

/** Finish the work to watch the label slide out on its own. */
export function ExpandOnComplete() {
  const [inProgress, setInProgress] = useState(true);
  return (
    <div css={Css.df.aic.gap1.$}>
      <Sample inProgress={inProgress} expandOnComplete />
      <Button
        variant="secondary"
        label={inProgress ? "Finish" : "Restart"}
        onClick={() => setInProgress(!inProgress)}
      />
    </div>
  );
}

function Sample(props: Partial<AiProgressButtonProps>) {
  return <AiProgressButton label="View import Progress" inProgress onClick={action("Clicked")} {...props} />;
}
