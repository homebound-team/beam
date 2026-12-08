import type { Meta } from "@storybook/react-vite";
import { HbLoadingSpinner } from "src/components/HbLoadingSpinner";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/HbLoadingSpinner",
  component: HbLoadingSpinner,
} as Meta;

export function Spinners() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Default",
          children: (
            <HbLoadingSpinner
              extraQuips={["Loading..."]}
              // Don't want the snapshot triggering changes every time it randoms a new quip
              extraQuipsOnly
            />
          ),
        },
        { label: "Icon only", children: <HbLoadingSpinner iconOnly /> },
      ]}
    />
  );
}
