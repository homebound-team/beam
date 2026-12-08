import type { Meta } from "@storybook/react-vite";
import { StepperLayoutFormApp as StepperLayoutFormAppComponent } from "src/forms/StepperLayoutFormApp";
import { withBeamDecorator, withRouter } from "src/utils/sb";

export default {
  title: "Playground/StepperLayoutFormApp",
  component: StepperLayoutFormAppComponent,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} as Meta;

export function StepperLayoutFormApp() {
  return <StepperLayoutFormAppComponent />;
}
