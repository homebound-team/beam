import type { Meta } from "@storybook/react-vite";
import { EnvironmentBanner, type ImpersonatedUser } from "src/components/EnvironmentBanner/EnvironmentBanner";
import { LabeledExamples, newStory, viewportModes } from "src/utils/sb";

export default {
  title: "Components/EnvironmentBanner/EnvironmentBanner",
  component: EnvironmentBanner,
} as Meta;

export const Environments = newStory(
  () => (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Without impersonating (qa)", children: <EnvironmentBanner env="qa" /> },
        {
          label: "Local prod",
          children: <EnvironmentBanner env="local-prod" impersonating={createImpersonatedUser()} />,
        },
        { label: "Dev", children: <EnvironmentBanner env="dev" impersonating={createImpersonatedUser()} /> },
        { label: "Qa", children: <EnvironmentBanner env="qa" impersonating={createImpersonatedUser()} /> },
        { label: "Prod", children: <EnvironmentBanner env="prod" impersonating={createImpersonatedUser()} /> },
        { label: "Prod warning", children: <EnvironmentBanner env="prod" showProdWarning /> },
      ]}
    />
  ),
  {
    parameters: {
      layout: "fullscreen",
      chromatic: {
        modes: viewportModes("desktop", "mobile1"),
      },
    },
  },
);

function createImpersonatedUser(): ImpersonatedUser {
  return { name: "Andrea Eppy" };
}
