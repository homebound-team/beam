import type { Meta } from "@storybook/react-vite";
import { AutoSaveStatus, AutoSaveStatusContext } from "src/components/AutoSaveStatus/AutoSaveStatusProvider";
import { PageHeader } from "src/components/Headers/PageHeader";
import { withBeamDecorator, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Playground/PageHeader",
  component: PageHeader,
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
  },
  decorators: [withRouter(), withBeamDecorator],
} as Meta;

export function AutoSaveSaving() {
  return (
    <AutoSaveStatusContext.Provider
      value={{
        status: AutoSaveStatus.SAVING,
        resetStatus() {},
        errors: [],
        resolveAutoSave() {},
        triggerAutoSave() {},
      }}
    >
      <PageHeader
        title="Test Title"
        actions={[
          { label: "Upload", variant: "primary", onClick: action("upload") },
          { kind: "default", variant: "secondary", icon: "refresh", label: "Refresh", onClick: action("refresh") },
        ]}
      />
    </AutoSaveStatusContext.Provider>
  );
}
