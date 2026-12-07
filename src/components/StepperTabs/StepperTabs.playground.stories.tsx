import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "src/components/Button";
import { StepperTabs, type StepperTabsStep } from "src/components/StepperTabs/StepperTabs";
import { Css } from "src/Css";

export default {
  title: "Playground/StepperTabs",
  component: StepperTabs,
} as Meta;

export function InteractiveStepperTabs() {
  const [steps, setSteps] = useState<StepperTabsStep[]>([
    { label: "Trade Partners", value: "trade" },
    { label: "Draft Email", value: "draft", disabled: true },
    { label: "Send Email", value: "send", disabled: true },
  ]);
  const [currentStep, setCurrentStep] = useState(steps[0].value);

  function setStep(stepIdx: number, stepData: Partial<StepperTabsStep>) {
    setSteps(steps.map((s, idx) => (idx === stepIdx ? { ...steps[stepIdx], ...stepData } : s)));
  }

  return (
    <div>
      <StepperTabs steps={steps} currentStep={currentStep} onChange={setCurrentStep} />

      <div css={Css.mt2.df.gap1.$}>
        {currentStep === "trade" && (
          <>
            <Button label="Enable Draft Email step" onClick={() => setStep(1, { disabled: false })} />
            <Button label="To Draft Email" onClick={() => setCurrentStep("draft")} disabled={steps[1].disabled} />
          </>
        )}
        {currentStep === "draft" && (
          <>
            <Button label="Enable Send Email step" onClick={() => setStep(2, { disabled: false })} />
            <Button label="To Send Email" onClick={() => setCurrentStep("send")} disabled={steps[2].disabled} />
          </>
        )}
        {currentStep === "send" && <Button label="Back to Trade Partners" onClick={() => setCurrentStep("trade")} />}
      </div>
    </div>
  );
}

InteractiveStepperTabs.parameters = { chromatic: { disableSnapshot: true } };
