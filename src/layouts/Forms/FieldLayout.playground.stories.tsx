import { type ObjectConfig, useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { useMemo } from "react";
import { RightPanePanel } from "src/components/Layout/RightPaneLayout/RightPanePanel";
import { useRightPaneActions } from "src/components/Layout/RightPaneLayout/useRightPane";
import { BoundMenuSelectField } from "src/forms/BoundMenuSelectField";
import { BoundTextAreaField } from "src/forms/BoundTextAreaField";
import { BoundTextField } from "src/forms/BoundTextField";
import { EnvironmentBannerLayout } from "src/layouts/EnvironmentBannerLayout/EnvironmentBannerLayout";
import { FieldLayout } from "src/layouts/Forms/FieldLayout";
import { FieldRow, FieldRowItem } from "src/layouts/Forms/FieldRow";
import { FormSectionLayout } from "src/layouts/FormSectionLayout/FormSectionLayout";
import { NavbarLayout } from "src/layouts/NavbarLayout/NavbarLayout";
import { PageHeaderLayout } from "src/layouts/PageHeaderLayout/PageHeaderLayout";
import { newStory, withBeamDecorator, withRouter } from "src/utils/sb";
import { createNavbar } from "src/utils/sbComponents";
import { userEvent, waitFor, within } from "storybook/test";

export default {
  title: "Playground/Field Layout",
  decorators: [withBeamDecorator, withRouter()],
  parameters: {
    layout: "fullscreen",
    chromatic: { disableSnapshot: true },
  },
} satisfies Meta;

/** A form in the 448px right pane. Its 400px body shows 2 columns, and a span of 2 or more is a full row. */
export const RightPane = newStory(() => <RightPaneForm />, {
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    await waitFor(async () => {
      await userEvent.click(canvas.getByText("Edit address"));
    });
  },
});

function RightPaneForm() {
  const { openRightPane } = useRightPaneActions();
  const config = useMemo(() => createAddressConfig(), []);
  const formState = useFormState({ config, init: { input: createAddressInput() } });
  return (
    <EnvironmentBannerLayout environmentBanner={{ env: "qa" }}>
      <NavbarLayout navbar={createNavbar()}>
        <PageHeaderLayout pageHeader={{ title: "Create Contact" }}>
          <FormSectionLayout
            withRightPane
            title="Create Contact"
            actions={[
              {
                label: "Edit address",
                variant: "secondary",
                onClick: () =>
                  openRightPane({
                    content: (
                      <RightPanePanel title="Address">
                        <FieldLayout>
                          <FieldRow columns={4}>
                            <FieldRowItem span={2}>
                              <BoundTextField field={formState.street} />
                            </FieldRowItem>
                            <BoundTextField field={formState.city} />
                            <BoundMenuSelectField field={formState.state} options={createStates()} />
                          </FieldRow>
                          <FieldRow>
                            <BoundTextField field={formState.postalCode} />
                            <BoundMenuSelectField field={formState.country} options={createCountries()} />
                          </FieldRow>
                          <BoundTextAreaField field={formState.notes} />
                        </FieldLayout>
                      </RightPanePanel>
                    ),
                  }),
              },
            ]}
            sections={[
              {
                title: "Contact",
                fields: (
                  <FieldLayout>
                    <FieldRow>
                      <BoundTextField field={formState.street} />
                      <BoundTextField field={formState.city} />
                    </FieldRow>
                  </FieldLayout>
                ),
              },
            ]}
          />
        </PageHeaderLayout>
      </NavbarLayout>
    </EnvironmentBannerLayout>
  );
}

type AddressInput = {
  street?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  notes?: string | null;
};

function createAddressConfig(): ObjectConfig<AddressInput> {
  return {
    street: { type: "value" },
    city: { type: "value" },
    state: { type: "value" },
    postalCode: { type: "value" },
    country: { type: "value" },
    notes: { type: "value" },
  };
}

function createAddressInput(): AddressInput {
  return {
    street: "1200 S Lamar Blvd",
    city: "Austin",
    state: "TX",
    postalCode: "78704",
    country: "US",
    notes: "Billing signatory. Send purchase orders to this contact.",
  };
}

function createStates() {
  return [
    { id: "TX", name: "Texas" },
    { id: "CO", name: "Colorado" },
    { id: "GA", name: "Georgia" },
  ];
}

function createCountries() {
  return [
    { id: "US", name: "United States" },
    { id: "CA", name: "Canada" },
  ];
}
