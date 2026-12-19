import type { Meta } from "@storybook/react-vite";
import { Button } from "src/components/Button";
import { Css } from "src/Css";
import { EnvironmentBannerLayout } from "src/layouts/EnvironmentBannerLayout/EnvironmentBannerLayout";
import { FormSectionLayout } from "src/layouts/FormSectionLayout/FormSectionLayout";
import { StepperLayout } from "src/layouts/Workflow/StepperLayout";
import { useStepperLayout } from "src/layouts/Workflow/StepperLayoutContext";
import { withBeamDecorator, withRouter } from "src/utils/sb";
import { PlaceholderFields } from "src/utils/sbComponents";
import { action } from "storybook/actions";

export default {
  title: "Playground/StepperLayout",
  component: StepperLayout,
  decorators: [withBeamDecorator, withRouter()],
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
  },
} satisfies Meta;

/** Step content navigating back to an earlier step via `useStepperLayout()`. */
export function StepNavigationFromContent() {
  return (
    <EnvironmentBannerLayout environmentBanner={{ env: "qa" }}>
      <StepperLayout
        title="Cost Mapping"
        defaultStep="summary"
        onCancel={action("cancel clicked")}
        completeLabel="Save"
        onComplete={action("complete clicked")}
        steps={[
          {
            label: "Select Template",
            content: (
              <FormSectionLayout
                title="Select Template"
                description="Choose a schedule template to map."
                sections={[{ title: "Template", fields: <PlaceholderFields count={2} /> }]}
              />
            ),
          },
          {
            label: "Map Items",
            content: (
              <FormSectionLayout
                title="Map Items"
                description="Assign cost codes to each schedule item."
                sections={[{ title: "Mappings", fields: <PlaceholderFields count={3} /> }]}
              />
            ),
          },
          {
            label: "Summary",
            content: <SummaryJumpStep />,
          },
        ]}
      />
    </EnvironmentBannerLayout>
  );
}

function SummaryJumpStep() {
  const { goToStep } = useStepperLayout();
  return (
    <FormSectionLayout
      title="Summary"
      description="Review mapped templates or jump back to continue mapping."
      sections={[
        {
          title: "Continue mapping",
          fields: (
            <div css={Css.df.gap2.aifs.$}>
              <Button label="Map Items" variant="secondary" onClick={() => goToStep("Map Items")} />
              <Button label="Select Template" variant="secondary" onClick={() => goToStep("selectTemplate")} />
            </div>
          ),
        },
      ]}
    />
  );
}
