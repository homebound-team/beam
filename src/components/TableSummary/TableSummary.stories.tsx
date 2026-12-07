import type { Meta } from "@storybook/react-vite";
import { StackBarGraph, type StackBarGraphSegment } from "src/components/StackBarGraph";
import { TableSummary, type TableSummaryProps } from "src/components/TableSummary/TableSummary";
import { Palette } from "src/Css";
import { LabeledExamples, viewportModes } from "src/utils/sb";

export default {
  title: "Components/TableSummary/TableSummary",
  component: TableSummary,
  parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } },
} as Meta;

export function SummaryVariants() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default", children: <TableSummary {...createProps()} /> },
        { label: "No metrics", children: <TableSummary {...createProps({ metrics: [] })} /> },
        {
          label: "Four statuses",
          children: (
            <TableSummary
              {...createProps({
                metrics: [
                  { label: "Status", count: 4, icon: "errorCircle", color: Palette.Orange500 },
                  { label: "Missing", count: 4, icon: "xCircle", color: Palette.Red500 },
                  { label: "Incomplete", count: 9, icon: "errorCircle", color: Palette.Orange500 },
                  { label: "Warnings", count: 3, icon: "errorCircle", color: Palette.Orange500 },
                ],
              })}
            />
          ),
        },
      ]}
    />
  );
}

function createProps(overrides: Partial<TableSummaryProps> = {}): TableSummaryProps {
  const { footer, ...rest } = overrides;
  return {
    title: "Bid Package Coverage",
    metrics: [
      { label: "Missing", count: 4, icon: "xCircle", color: Palette.Red500 },
      { label: "Incomplete", count: 9, icon: "errorCircle", color: Palette.Orange500 },
      { label: "Warnings", count: 3, icon: "errorCircle", color: Palette.Orange500 },
    ],
    action: { label: "View Items", onClick: () => {} },
    footer: footer ?? <StackBarGraph title="Coverage by status" totalLabel="Cost Codes" segments={defaultSegments()} />,
    ...rest,
  };
}

function defaultSegments(): StackBarGraphSegment[] {
  return [
    { label: "Complete", count: 40, color: Palette.Green500 },
    { label: "In Progress", count: 32, color: Palette.Gray500 },
    { label: "Incomplete", count: 9, color: Palette.Orange500 },
    { label: "Missing", count: 4, color: Palette.Red500 },
  ];
}
