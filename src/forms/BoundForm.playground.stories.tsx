import { type ObjectConfig, required, useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";
import { Css } from "src/Css";
import { BoundForm as BoundFormComponent, boundTextAreaField, boundTextField } from "src/forms/BoundForm";
import type { AuthorInput } from "src/forms/formStateDomain";
import { withBeamDecorator } from "src/utils/sb";

export default {
  title: "Playground/BoundForm",
  component: BoundFormComponent,
  decorators: [withBeamDecorator],
} as Meta;

/** The form starts empty and fills in once the data loads. */
export function LoadingBoundForm() {
  const [loadedData, setLoadedData] = useState<AuthorInput | undefined>(undefined);
  const config = useMemo(() => createFormConfig(), []);

  const formState = useFormState({
    config,
    init: { input: loadedData, map: (a) => a },
  });

  useEffect(() => {
    if (loadedData) return;

    setTimeout(() => {
      setLoadedData({
        firstName: "John",
        middleInitial: "C",
        lastName: "Doe",
        bio: "Some bio",
      });
    }, 1000);
  }, [loadedData]);

  return (
    <div css={Css.bgWhite.p3.py5.$}>
      <BoundFormComponent
        rows={[
          { firstName: boundTextField(), middleInitial: boundTextField(), lastName: boundTextField() },
          { bio: boundTextAreaField() },
        ]}
        formState={formState}
      />
    </div>
  );
}
LoadingBoundForm.parameters = { chromatic: { disableSnapshot: true } };

function createFormConfig(): ObjectConfig<AuthorInput> {
  return {
    firstName: { type: "value", rules: [required] },
    middleInitial: { type: "value" },
    lastName: { type: "value", rules: [required] },
    bio: { type: "value" },
  };
}
