import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { ButtonDatePicker } from "src/components/ButtonDatePicker";
import { jan1 } from "src/forms/formStateDomain";
import { withDimensions } from "src/utils/sb";

export default {
  title: "Playground/ButtonDatePicker",
  component: ButtonDatePicker,
  decorators: [withDimensions()],
} as Meta;

export function InteractiveMenu() {
  const [date, setDate] = useState(jan1);
  return <ButtonDatePicker trigger={{ label: "Select Date" }} value={date} onSelect={setDate} />;
}

InteractiveMenu.parameters = { chromatic: { disableSnapshot: true } };
