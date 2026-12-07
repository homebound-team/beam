import { useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { Button } from "src/components/Button";
import { SuperDrawerHeader } from "src/components/SuperDrawer/components/SuperDrawerHeader";
import { SuperDrawer } from "src/components/SuperDrawer/SuperDrawer";
import { SuperDrawerContent } from "src/components/SuperDrawer/SuperDrawerContent";
import { useSuperDrawer } from "src/components/SuperDrawer/useSuperDrawer";
import { Css } from "src/Css";
import { withBeamDecorator, withDimensions } from "src/utils/sb";
import { BoundDateField } from "./BoundDateField";
import { BoundNumberField } from "./BoundNumberField";
import { BoundTextField } from "./BoundTextField";
import { formConfig } from "./FormStateApp";
import type { AuthorInput } from "./formStateDomain";

/**
 * Example app using Superdrawer and FormState.
 *
 * Key features:
 * - When attempting to close the drawer when the form is "dirty" a
 * confirmation message appears.
 * - When cancelling the close, the form values are untouched.
 * - When filling the form and successfully clicking "save", closing the form
 * does not show a confirmation message.
 */
export default {
  title: "Playground/SuperDrawerApp",
  component: SuperDrawer,
  decorators: [withBeamDecorator, withDimensions()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function SuperDrawerApp() {
  const { openInDrawer } = useSuperDrawer();

  useEffect(openSuperDrawer, [openInDrawer]);

  function openSuperDrawer() {
    openInDrawer({
      content: <SuperDrawerForm />,
    });
  }

  return (
    <>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer App</h1>
      <Button label="Open SuperDrawer" onClick={openSuperDrawer} />
    </>
  );
}

const initFormValue: AuthorInput = {};
function SuperDrawerForm() {
  const { closeDrawer, addCanCloseDrawerCheck } = useSuperDrawer();
  const formState = useFormState({ config: formConfig, init: { input: initFormValue } });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => addCanCloseDrawerCheck(() => !formState.dirty), []);

  return (
    <SuperDrawerContent
      actions={[
        { label: "Cancel", onClick: closeDrawer, variant: "quaternary" },
        {
          label: "Save",
          onClick: () => {
            formState.canSave();
            formState.commitChanges();
          },
        },
      ]}
    >
      <SuperDrawerHeader title="Create Author" />
      <fieldset>
        <legend css={Css.xl.mb2.$}>Author</legend>
        <BoundTextField field={formState.firstName} />
        <BoundTextField field={formState.lastName} />
        <BoundDateField field={formState.birthday} />
        <BoundNumberField field={formState.heightInInches} />
      </fieldset>
    </SuperDrawerContent>
  );
}
