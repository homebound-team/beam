import type { Meta } from "@storybook/react-vite";
import { StackBarGraph } from "src/components/StackBarGraph";
import { Palette } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/StackBarGraph",
  component: StackBarGraph,
} as Meta;

export function Examples() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Default",
          children: (
            <StackBarGraph
              title="Coverage by status"
              totalLabel="Cost Codes"
              segments={[
                { label: "Complete", count: 40, color: Palette.Green500 },
                { label: "In Progress", count: 32, color: Palette.Gray500 },
                { label: "Incomplete", count: 9, color: Palette.Orange500 },
                { label: "Missing", count: 4, color: Palette.Red500 },
              ]}
            />
          ),
        },
        {
          label: "Zero total",
          children: (
            <StackBarGraph
              title="Coverage by status"
              totalLabel="Cost Codes"
              segments={[
                { label: "Complete", count: 0, color: Palette.Green500 },
                { label: "Missing", count: 0, color: Palette.Red500 },
              ]}
            />
          ),
        },
      ]}
    />
  );
}
