import type { Meta } from "@storybook/react-vite";
import { StepperFormApp as StepperFormAppComponent } from "src/forms/StepperFormApp";

export default {
  title: "Playground/StepperFormApp",
  component: StepperFormAppComponent,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function StepperFormApp() {
  return <StepperFormAppComponent />;
}
