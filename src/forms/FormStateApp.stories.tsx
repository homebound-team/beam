import type { Meta } from "@storybook/react-vite";
import { FormStateApp as FormStateAppComponent } from "src/forms/FormStateApp";

export default {
  title: "Playground/FormStateApp",
  component: FormStateAppComponent,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function FormStateApp() {
  return <FormStateAppComponent />;
}
