import type { Meta } from "@storybook/react-vite";
import { noop } from "src/utils/helpers";
import { LabeledExamples, withDimensions } from "src/utils/sb";
import { ContextualModal } from "./ContextualModal";

export default {
  title: "Components/internal/ContextualModal",
  component: ContextualModal,
  decorators: [withDimensions()],

  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=32720%3A99727",
    },
  },
} as Meta;

export function BasicContextualModal() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Without title", children: <ContextualModal content="Hello" close={noop} /> },
        { label: "With title", children: <ContextualModal content="Hello" title="Modal title" close={noop} /> },
      ]}
    />
  );
}
