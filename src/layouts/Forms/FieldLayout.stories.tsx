import { type ObjectConfig, type ObjectState, useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { type ReactNode, useMemo } from "react";
import { RightPanePanel } from "src/components/Layout/RightPaneLayout/RightPanePanel";
import { useRightPaneActions } from "src/components/Layout/RightPaneLayout/useRightPane";
import { BoundMenuSelectField } from "src/forms/BoundMenuSelectField";
import { BoundNumberField } from "src/forms/BoundNumberField";
import { BoundTextAreaField } from "src/forms/BoundTextAreaField";
import { BoundTextField } from "src/forms/BoundTextField";
import { EnvironmentBannerLayout } from "src/layouts/EnvironmentBannerLayout/EnvironmentBannerLayout";
import { FieldLayout } from "src/layouts/Forms/FieldLayout";
import { FieldRow, FieldRowItem } from "src/layouts/Forms/FieldRow";
import { FormSectionLayout } from "src/layouts/FormSectionLayout/FormSectionLayout";
import { NavbarLayout } from "src/layouts/NavbarLayout/NavbarLayout";
import { PageHeaderLayout } from "src/layouts/PageHeaderLayout/PageHeaderLayout";
import { FocusedFormLayout } from "src/layouts/Workflow/FocusedFormLayout";
import { newStory, viewportModes, withBeamDecorator, withRouter } from "src/utils/sb";
import { createNavbar } from "src/utils/sbComponents";
import { action } from "storybook/actions";
import { userEvent, waitFor, within } from "storybook/test";

export default {
  title: "Layouts/Forms/Field Layout",
  decorators: [withBeamDecorator, withRouter()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop") },
  },
} satisfies Meta;

/** Env banner → navbar → page header → `FormSectionLayout`. Fields bind to `useFormState`. The 720px form column shows up to 4 across. */
export function FormPage() {
  const formState = useContactFormState();
  return (
    <PageChrome>
      <FormSectionLayout
        title="Create Contact"
        description="For billing signatories, include their business address."
        sections={createFieldLayoutSections(formState)}
      />
    </PageChrome>
  );
}

/** Env banner → `FocusedFormLayout` → `FormSectionLayout` with auto-save and a section of child sections, plus the page fields. */
export function Workflow() {
  const formState = useContactFormState();
  return (
    <EnvironmentBannerLayout environmentBanner={{ env: "qa" }}>
      <FocusedFormLayout
        title="Create Contact"
        onCancel={action("cancel clicked")}
        onComplete={action("complete clicked")}
      >
        <FormSectionLayout
          withJumpLinks
          withAutoSave
          title="Contact"
          description="For billing signatories, include their business address."
          sections={[...createFieldLayoutSections(formState), createSignatoriesSection(formState)]}
        />
      </FocusedFormLayout>
    </EnvironmentBannerLayout>
  );
}

/** A form in the 448px right pane. Its 400px body shows 2 columns, and a span of 2 or more is a full row. */
export const RightPane = newStory(
  () => (
    <PageChrome>
      <RightPaneForm />
    </PageChrome>
  ),
  {
    play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
      const canvas = within(canvasElement);
      await waitFor(async () => {
        await userEvent.click(canvas.getByText("Edit address"));
      });
    },
  },
);

function PageChrome({ children }: { children: ReactNode }) {
  return (
    <EnvironmentBannerLayout environmentBanner={{ env: "qa" }}>
      <NavbarLayout navbar={createNavbar()}>
        <PageHeaderLayout pageHeader={{ title: "Create Contact" }}>{children}</PageHeaderLayout>
      </NavbarLayout>
    </EnvironmentBannerLayout>
  );
}

function RightPaneForm() {
  const { openRightPane } = useRightPaneActions();
  const formState = useContactFormState();
  return (
    <FormSectionLayout
      withRightPane
      title="Create Contact"
      actions={[
        {
          label: "Edit address",
          variant: "secondary",
          onClick: () => openRightPane({ content: <AddressPanel formState={formState} /> }),
        },
      ]}
      sections={createFieldLayoutSections(formState)}
    />
  );
}

function AddressPanel({ formState }: { formState: ObjectState<ContactInput> }) {
  return (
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
  );
}

type ContactInput = {
  name?: string | null;
  title?: string | null;
  email?: string | null;
  officePhone?: string | null;
  mobilePhone?: string | null;
  notes?: string | null;
  street?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  preCutoffMargin?: number | null;
  postCutoffMargin?: number | null;
  selectionFee?: number | null;
  minimumPrice?: number | null;
  updateNote?: string | null;
  primaryName?: string | null;
  primaryEmail?: string | null;
  secondaryName?: string | null;
  secondaryEmail?: string | null;
};

function useContactFormState() {
  const config = useMemo(() => createContactConfig(), []);
  return useFormState({ config, init: { input: createContactInput() } });
}

function createContactConfig(): ObjectConfig<ContactInput> {
  return {
    name: { type: "value" },
    title: { type: "value" },
    email: { type: "value" },
    officePhone: { type: "value" },
    mobilePhone: { type: "value" },
    notes: { type: "value" },
    street: { type: "value" },
    city: { type: "value" },
    state: { type: "value" },
    postalCode: { type: "value" },
    country: { type: "value" },
    preCutoffMargin: { type: "value" },
    postCutoffMargin: { type: "value" },
    selectionFee: { type: "value" },
    minimumPrice: { type: "value" },
    updateNote: { type: "value" },
    primaryName: { type: "value" },
    primaryEmail: { type: "value" },
    secondaryName: { type: "value" },
    secondaryEmail: { type: "value" },
  };
}

function createContactInput(): ContactInput {
  return {
    name: "Alex Morgan",
    title: "Project Manager",
    email: "alex.morgan@example.com",
    officePhone: "512-555-0148",
    mobilePhone: "512-555-0192",
    notes: "Billing signatory. Send purchase orders to this contact.",
    street: "1200 S Lamar Blvd",
    city: "Austin",
    state: "TX",
    postalCode: "78704",
    country: "US",
    preCutoffMargin: 40,
  };
}

/** `FormSectionLayout` sections that lay out `Bound*` fields with `FieldLayout`, `FieldRow`, and `FieldRowItem`. */
function createFieldLayoutSections(formState: ObjectState<ContactInput>) {
  return [
    {
      title: "Contact",
      fields: (
        <FieldLayout>
          <FieldRow>
            <BoundTextField field={formState.name} />
            <BoundTextField field={formState.title} />
          </FieldRow>
          <BoundTextField field={formState.email} />
          <FieldRow>
            <BoundTextField field={formState.officePhone} />
            <BoundTextField field={formState.mobilePhone} />
          </FieldRow>
          <BoundTextAreaField field={formState.notes} />
        </FieldLayout>
      ),
    },
    {
      title: "Address",
      fields: (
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
        </FieldLayout>
      ),
    },
    {
      title: "Margins",
      fields: (
        <FieldLayout>
          <FieldRow columns={4}>
            <BoundNumberField field={formState.preCutoffMargin} label="Pre-Cutoff Margin" type="percent" />
            <BoundNumberField field={formState.postCutoffMargin} label="Post-Cutoff Margin" type="percent" />
            <BoundNumberField field={formState.selectionFee} label="Selection Fee" type="cents" />
            <BoundNumberField field={formState.minimumPrice} label="Minimum Price" type="cents" />
          </FieldRow>
          <BoundTextAreaField field={formState.updateNote} />
        </FieldLayout>
      ),
    },
  ];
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

/** A `FormSectionLayout` section whose child sections each hold a `FieldLayout`. */
function createSignatoriesSection(formState: ObjectState<ContactInput>) {
  return {
    title: "Signatories",
    description: "People who can sign for this contact.",
    childSections: [
      {
        id: "primary",
        title: "Primary",
        fields: (
          <FieldLayout>
            <FieldRow>
              <BoundTextField field={formState.primaryName} label="Name" />
              <BoundTextField field={formState.primaryEmail} label="Email" />
            </FieldRow>
          </FieldLayout>
        ),
      },
      {
        id: "secondary",
        title: "Secondary",
        fields: (
          <FieldLayout>
            <FieldRow>
              <BoundTextField field={formState.secondaryName} label="Name" />
              <BoundTextField field={formState.secondaryEmail} label="Email" />
            </FieldRow>
          </FieldLayout>
        ),
      },
    ],
  };
}
