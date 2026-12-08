import type { Meta } from "@storybook/react-vite";
import { StepperLayoutMultiFormApp as StepperLayoutMultiFormAppComponent } from "src/forms/StepperLayoutMultiFormApp";
import { withBeamDecorator, withRouter } from "src/utils/sb";

export default {
  title: "Playground/StepperLayoutMultiFormApp",
  component: StepperLayoutMultiFormAppComponent,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} as Meta;

export function StepperLayoutMultiFormApp() {
  return <StepperLayoutMultiFormAppComponent />;
}
