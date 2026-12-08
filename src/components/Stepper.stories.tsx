import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { type Step, Stepper } from "src/components/Stepper";
import { Css } from "src/Css";
import { noop } from "src/utils/helpers";

export default {
  title: "Components/Stepper",
  component: Stepper,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36152%3A101985",
    },
  },
} as Meta;

export function StepperStates() {
  const steps: Step[] = [
    { state: "complete", label: "Completed Step", value: "complete" },
    { state: "incomplete", label: "Incomplete Step", value: "incomplete" },
    { state: "error", label: "Step in error", value: "error" },
  ];

  const [currentStep, setCurrentStep] = useState(steps[0].value);

  return (
    <div css={Css.df.fdc.gap4.$}>
      <div>
        <h2>Enabled Steps</h2>
        <Stepper steps={steps} currentStep={currentStep} onChange={setCurrentStep} />
      </div>
      <div>
        <h2>Disabled Steps</h2>
        <Stepper steps={steps.map((s) => ({ ...s, disabled: true }))} currentStep={steps[0].value} onChange={noop} />
      </div>
    </div>
  );
}
