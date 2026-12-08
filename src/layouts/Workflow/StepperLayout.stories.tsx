import type { Meta } from "@storybook/react-vite";
import { type ReactNode, useEffect } from "react";
import { AiLoadingPanel } from "src/components/AiLoadingPanel";
import { Button } from "src/components/Button";
import { ContentHeader } from "src/components/Headers/ContentHeader";
import { useSnackbar } from "src/components/Snackbar/useSnackbar";
import { Css } from "src/Css";
import { StepperLayoutFormApp } from "src/forms/StepperLayoutFormApp";
import { CenteredLayout } from "src/layouts/CenteredLayout/CenteredLayout";
import { EnvironmentBannerLayout } from "src/layouts/EnvironmentBannerLayout/EnvironmentBannerLayout";
import { FormSectionLayout } from "src/layouts/FormSectionLayout/FormSectionLayout";
import { StepperLayout } from "src/layouts/Workflow/StepperLayout";
import { LabeledExamples, viewportModes, withBeamDecorator, withRouter } from "src/utils/sb";
import {
  createFormSections,
  createRightPaneTriggers,
  GridTableLayoutExample,
  PlaceholderFields,
} from "src/utils/sbComponents";
import { action } from "storybook/actions";

export default {
  title: "Layouts/Workflows/Stepper",
  component: StepperLayout,
  decorators: [withBeamDecorator, withRouter()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop", "mobile1") },
  },
} satisfies Meta;

/** Interactive form-state steps in `FormSectionLayout`, under an environment banner. */
export function WithFormSections() {
  return (
    <WorkflowChrome>
      <StepperLayoutFormApp />
    </WorkflowChrome>
  );
}

/** `aiMode` on the interactive form steps, and on a loading step that shows `AiLoadingPanel` with `omitBg`. */
export function AiMode() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Form steps",
          children: (
            <WorkflowChrome>
              <StepperLayoutFormApp aiMode />
            </WorkflowChrome>
          ),
        },
        {
          label: "Loading step",
          children: (
            <WorkflowChrome>
              <StepperLayout
                aiMode
                title="Import Materials"
                defaultStep="importing"
                onCancel={action("cancel clicked")}
                completeLabel="Save"
                onComplete={action("complete clicked")}
                steps={[
                  {
                    label: "Details",
                    content: (
                      <FormSectionLayout
                        aiMode
                        title="Import Details"
                        description="Connect a source and we'll pull in the details."
                        sections={[{ title: "Source", fields: <PlaceholderFields count={2} /> }]}
                      />
                    ),
                  },
                  {
                    label: "Importing",
                    primaryDisabled: "Import is still running.",
                    content: (
                      <CenteredLayout size="sm">
                        <AiLoadingPanel omitBg />
                      </CenteredLayout>
                    ),
                  },
                ]}
              />
            </WorkflowChrome>
          ),
        },
      ]}
    />
  );
}
AiMode.storyName = "AI Mode";

/** Table step: `ContentHeader` above `GridTableLayout`; row click opens the document-scroll pane. */
export function WithTable() {
  return (
    <WorkflowChrome>
      <StepperLayout
        title="Trade Partners"
        onCancel={action("cancel clicked")}
        completeLabel="Save"
        onComplete={action("complete clicked")}
        steps={[
          {
            label: "Trade Partners",
            content: (
              <div css={Css.df.fdc.gap3.$}>
                <ContentHeader
                  title="Trade Partners"
                  description="Assign and manage trade partners for this project."
                  actions={[{ label: "Add", onClick: action("add clicked") }]}
                />
                <GridTableLayoutExample storageKey="layouts-stepper-table" withRightPane />
              </div>
            ),
          },
        ]}
      />
    </WorkflowChrome>
  );
}

/** Per-step Comments / History triggers — the pane closes when the step changes. */
export function WithRightPaneTriggers() {
  return (
    <WorkflowChrome>
      <StepperLayout
        title="Create Design Package"
        onCancel={action("cancel clicked")}
        completeLabel="Create"
        onComplete={action("complete clicked")}
        steps={[
          {
            label: "Details",
            rightPaneTriggers: createRightPaneTriggers(),
            content: (
              <FormSectionLayout
                withJumpLinks
                title="Link Design Package"
                description="Connect this package to a market and give it a name."
                sections={createFormSections()}
              />
            ),
          },
          {
            label: "Review",
            content: (
              <FormSectionLayout
                title="Review"
                description="Confirm before creating."
                sections={[{ title: "Summary", fields: <PlaceholderFields count={2} /> }]}
              />
            ),
          },
        ]}
      />
    </WorkflowChrome>
  );
}

/** Stay-pinned page banner under the workflow header. */
export function WithBanner() {
  return (
    <WorkflowChrome>
      <StepperLayout
        title="Create Design Package"
        onCancel={action("cancel clicked")}
        completeLabel="Create"
        onComplete={action("complete clicked")}
        banner={{
          type: "info",
          title: "Updated Costs Ready",
          description: "Updated calculations are ready for 632 configurations.",
        }}
        steps={[
          {
            label: "Details",
            content: (
              <FormSectionLayout
                withJumpLinks
                title="Link Design Package"
                description="Connect this package to a market and give it a name."
                sections={createFormSections()}
              />
            ),
          },
          {
            label: "Review",
            content: (
              <FormSectionLayout
                title="Review"
                description="Confirm before creating."
                sections={[{ title: "Summary", fields: <PlaceholderFields count={2} /> }]}
              />
            ),
          },
        ]}
      />
    </WorkflowChrome>
  );
}

/** Steps taller than the viewport — scroll to the bottom, then Continue / Back / click a tab; the new step should start at the top. */
export function WithTallSteps() {
  const tallSections = (prefix: string) =>
    ["Setup", "Options", "Pricing", "Schedule", "Notes"].map((title) => ({
      title: `${prefix} ${title}`,
      fields: <PlaceholderFields count={8} />,
    }));
  return (
    <WorkflowChrome>
      <StepperLayout
        title="Add or Modify Options"
        onCancel={action("cancel clicked")}
        completeLabel="Save"
        onComplete={action("complete clicked")}
        steps={["Select Options", "Review Impact", "Confirm"].map((label) => ({
          label,
          content: (
            <FormSectionLayout
              title={label}
              description="Scroll to the bottom, then change steps."
              sections={tallSections(label)}
            />
          ),
        }))}
      />
    </WorkflowChrome>
  );
}

/** Snackbar notices stack above the mobile action footer instead of covering it. */
export function WithSnackbar() {
  return (
    <WorkflowChrome>
      <StepperLayout
        title="Create Design Package"
        onCancel={action("cancel clicked")}
        completeLabel="Create"
        onComplete={action("complete clicked")}
        steps={[
          {
            label: "Details",
            content: (
              <FormSectionLayout
                title="Link Design Package"
                description="Connect this package to a market and give it a name."
                sections={[{ title: "Notices", fields: <SnackbarTrigger /> }, ...createFormSections()]}
              />
            ),
          },
          {
            label: "Review",
            content: (
              <FormSectionLayout
                title="Review"
                description="Confirm before creating."
                sections={[{ title: "Summary", fields: <PlaceholderFields count={2} /> }]}
              />
            ),
          },
        ]}
      />
    </WorkflowChrome>
  );
}

function SnackbarTrigger() {
  const { triggerNotice } = useSnackbar();
  // Show notices immediately for Chromatic snapshots
  useEffect(() => {
    triggerNotice({ message: "Design package saved as a draft.", icon: "success", persistent: true });
    triggerNotice({
      message: "Costs are out of date and need to be refreshed.",
      action: { label: "Refresh", variant: "text", onClick: action("refresh clicked") },
      persistent: true,
    });
  }, [triggerNotice]);
  return (
    <Button
      label="Trigger notice"
      variant="secondary"
      onClick={() => triggerNotice({ message: "Hey there, I am a snackbar notice!" })}
    />
  );
}

function WorkflowChrome({ children }: { children: ReactNode }) {
  return <EnvironmentBannerLayout environmentBanner={{ env: "qa" }}>{children}</EnvironmentBannerLayout>;
}
