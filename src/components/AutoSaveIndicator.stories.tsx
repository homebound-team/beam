import type { Meta } from "@storybook/react-vite";
import { AutoSaveIndicator } from "src/components/AutoSaveIndicator";
import { AutoSaveStatus, AutoSaveStatusContext } from "src/components/AutoSaveStatus/AutoSaveStatusProvider";

export default {
  title: "Components/AutoSaveIndicator",
  component: AutoSaveIndicator,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=31572%3A99609",
    },
  },
} as Meta;

export const AutoSaveIndicatorStatuses = () => (
  <>
    <AutoSaveStatusContext.Provider value={autoSaveProviderValue(AutoSaveStatus.IDLE)}>
      <AutoSaveIndicator />
    </AutoSaveStatusContext.Provider>
    <AutoSaveStatusContext.Provider value={autoSaveProviderValue(AutoSaveStatus.SAVING)}>
      <AutoSaveIndicator />
    </AutoSaveStatusContext.Provider>
    <AutoSaveStatusContext.Provider value={autoSaveProviderValue(AutoSaveStatus.DONE)}>
      <AutoSaveIndicator />
    </AutoSaveStatusContext.Provider>
    <AutoSaveStatusContext.Provider
      value={{ ...autoSaveProviderValue(AutoSaveStatus.ERROR), errors: [new Error("Some issue happened saving")] }}
    >
      <AutoSaveIndicator />
    </AutoSaveStatusContext.Provider>
  </>
);

const autoSaveProviderValue = (status: AutoSaveStatus) => ({
  status,
  resetStatus() {},
  errors: [],
  resolveAutoSave() {},
  triggerAutoSave() {},
});
