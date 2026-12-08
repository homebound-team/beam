import { type ObjectConfig, required, useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { useToast } from "src/components/Toast/useToast";
import { boundTextAreaField, boundTextField } from "src/forms/BoundForm";
import type { AuthorInput } from "src/forms/formStateDomain";
import { FormPageLayout as FormPageLayoutComponent, type FormSectionConfig } from "src/index";
import { noop } from "src/utils/helpers";
import { withBeamDecorator, withDimensions, withRouter } from "src/utils/sb";

export default {
  title: "Playground/FormPageLayout",
  component: FormPageLayoutComponent,
  decorators: [withBeamDecorator, withDimensions(), withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} as Meta;

export function WithToastVisible() {
  const formState = useFormState({
    config: createFormConfig(),
    init: { input: { firstName: "John", middleInitial: "C", lastName: "Doe" } },
  });
  const { showToast } = useToast();
  useEffect(() => {
    showToast({ type: "error", message: "Validation failed: something went wrong while saving." });
  }, [showToast]);

  return (
    <FormPageLayoutComponent
      pageTitle="Detail Title"
      submitAction={{ label: "Save", onClick: noop }}
      cancelAction={{ label: "Cancel", onClick: noop }}
      breadCrumb={[{ label: "Breadcrumb A", href: "/breadcrumb-a" }]}
      formSections={createFormSections()}
      formState={formState}
    />
  );
}

function createFormConfig(): ObjectConfig<AuthorInput> {
  return {
    firstName: { type: "value", rules: [required] },
    middleInitial: { type: "value" },
    lastName: { type: "value", rules: [required] },
    birthday: { type: "value", rules: [required] },
    heightInInches: { type: "value" },
    favoriteSport: { type: "value" },
    favoriteColors: { type: "value" },
    bio: { type: "value" },
    isAvailable: { type: "value" },
    favoriteShapes: { type: "value" },
  };
}

function createFormSections(): FormSectionConfig<AuthorInput> {
  return [
    {
      title: "Author Overview",
      icon: "userCircle",
      rows: [
        { firstName: boundTextField(), middleInitial: boundTextField(), lastName: boundTextField() },
        { bio: boundTextAreaField() },
      ],
    },
  ];
}
