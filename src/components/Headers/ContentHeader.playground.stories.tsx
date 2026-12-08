import type { Meta } from "@storybook/react-vite";
import { ContentHeader } from "src/components/Headers/ContentHeader";
import { withBeamDecorator } from "src/utils/sb";

export default {
  title: "Playground/ContentHeader",
  component: ContentHeader,
  decorators: [withBeamDecorator],
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
  },
} as Meta;

export function WithAutoSave() {
  return (
    <ContentHeader
      title="Trade Partners"
      description="Assign and manage trade partners for this project."
      withAutoSave
      actions={[{ label: "Add", onClick: () => {} }]}
    />
  );
}
