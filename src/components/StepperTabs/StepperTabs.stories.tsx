import type { Meta } from "@storybook/react-vite";
import { StepperTabs, type StepperTabsStep } from "src/components/StepperTabs/StepperTabs";
import { Css } from "src/Css";
import { noop } from "src/utils/helpers";
import { viewportModes } from "src/utils/sb";

export default {
  title: "Components/StepperTabs/StepperTabs",
  component: StepperTabs,
  parameters: {
    chromatic: { modes: viewportModes("desktop", "mobile1") },
  },
} as Meta;

const twoSteps: StepperTabsStep[] = [
  { label: "Trade Partners", value: "trade" },
  { label: "Send Email", value: "send" },
];

const threeSteps: StepperTabsStep[] = [
  { label: "Trade Partners", value: "trade" },
  { label: "Draft Email", value: "draft" },
  { label: "Send Email", value: "send" },
];

const fiveSteps: StepperTabsStep[] = [
  { label: "Trade Partners", value: "trade" },
  { label: "Plan Package", value: "plan" },
  { label: "Design Packages", value: "design" },
  { label: "Options", value: "options", disabled: true },
  { label: "Review", value: "review", disabled: true },
];

export function StepWidths() {
  return (
    <div css={Css.df.fdc.gap4.$}>
      <div>
        <h2>2 steps (each capped at 280px)</h2>
        <StepperTabs steps={twoSteps} currentStep="send" onChange={noop} />
      </div>
      <div>
        <h2>3 steps (each capped at 280px)</h2>
        <StepperTabs steps={threeSteps} currentStep="draft" onChange={noop} />
      </div>
      <div>
        <h2>5 steps (fills available width)</h2>
        <StepperTabs steps={fiveSteps} currentStep="design" onChange={noop} />
      </div>
    </div>
  );
}
