import type { Meta } from "@storybook/react-vite";
import { AiProgressButton, type AiProgressButtonProps } from "src/components/AiProgressButton";
import { Button } from "src/components/Button";
import { Css } from "src/Css";
import { LabeledExamples, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Components/AiProgressButton",
  component: AiProgressButton,
  decorators: [withRouter()],
} as Meta;

export function States() {
  return (
    <LabeledExamples
      examples={[
        { label: "In progress", children: <Sample /> },
        { label: "Idle", children: <Sample inProgress={false} /> },
        { label: "Expand on complete", children: <Sample inProgress={false} expandOnComplete /> },
        { label: "Disabled", children: <Sample inProgress={false} disabled="No import is running" /> },
      ]}
    />
  );
}

export function Sizes() {
  return (
    <LabeledExamples
      examples={[
        { label: "sm", children: <Sample size="sm" /> },
        { label: "md", children: <Sample size="md" /> },
        { label: "lg", children: <Sample size="lg" /> },
      ]}
    />
  );
}

/** Leading the action group, it grows left into the header's free space without nudging its neighbors. */
export function InPageHeader() {
  return (
    <div css={Css.df.aic.jcsb.gap2.p3.bgWhite.$}>
      <h1 css={Css.xl.$}>The Conroy · Plan 2401</h1>
      <div css={Css.df.aic.gap1.$}>
        <Sample />
        <Button variant="secondary" label="Export" onClick={action("Export")} />
        <Button label="Publish" onClick={action("Publish")} />
      </div>
    </div>
  );
}

function Sample(props: Partial<AiProgressButtonProps>) {
  return <AiProgressButton label="View import Progress" inProgress onClick={action("Clicked")} {...props} />;
}
