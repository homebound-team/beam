import type { Meta } from "@storybook/react-vite";
import { AutoSaveIndicator } from "src/components/AutoSaveIndicator";
import { AutoSaveStatusContext, AutoSaveStatusProvider } from "src/components/AutoSaveStatus/AutoSaveStatusProvider";
import { Button } from "src/components/Button";

export default {
  title: "Playground/AutoSaveIndicator",
  component: AutoSaveIndicator,
} as Meta;

export const AutoSaveIndicatorInAction = () => (
  <AutoSaveStatusProvider resetToIdleTimeout={2000}>
    <AutoSaveIndicator />
    <AutoSaveStatusContext.Consumer>
      {({ triggerAutoSave, resolveAutoSave }) => (
        <Button
          label="Do a Save"
          variant="secondary"
          onClick={() => {
            triggerAutoSave();
            setTimeout(resolveAutoSave, 1500);
          }}
        />
      )}
    </AutoSaveStatusContext.Consumer>
  </AutoSaveStatusProvider>
);

AutoSaveIndicatorInAction.parameters = { chromatic: { disableSnapshot: true } };
