import { type ObjectConfig, required, useFormState } from "@homebound/form-state";
import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "src/components/Button";
import { Css } from "src/Css";
import { BoundDateField } from "src/forms/BoundDateField";
import { BoundMultiSelectField } from "src/forms/BoundMultiSelectField";
import { BoundNumberField } from "src/forms/BoundNumberField";
import { BoundSelectField } from "src/forms/BoundSelectField";
import { BoundTextAreaField } from "src/forms/BoundTextAreaField";
import { BoundTextField } from "src/forms/BoundTextField";
import { FormLines } from "src/forms/FormLines";
import type { HasIdAndName, PlainDate } from "src/types";
import { withBeamDecorator } from "src/utils/sb";
import { jan2, jan29 } from "src/utils/testDates";

export default {
  title: "Playground/AI Proposals Form",
  decorators: [withBeamDecorator],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

/**
 * An auto-saving form (no Submit button) with AI proposals, the way `internal-frontend` pages wire it.
 *
 * Tabbing through every field saves nothing: auto-save is gated on `form.dirty`, and a proposal does
 * not dirty anything until the user edits. A proposal the user agrees with never reaches the server.
 *
 * The `savedRecord` round-trip stands in for the Apollo cache and is what un-dirties the form after a
 * save; without it every later blur re-fires the same save.
 */
export function AutoSaveWithProposals() {
  const [attempt, setAttempt] = useState(0);
  return <AutoSavePlanForm key={attempt} onStartOver={() => setAttempt((a) => a + 1)} />;
}

function AutoSavePlanForm({ onStartOver }: { onStartOver: VoidFunction }) {
  const proposals = createProposals();
  const locations = createLocations();
  const [saves, setSaves] = useState<string[]>([]);
  const [savedRecord, setSavedRecord] = useState<SavedPlanInput>({ id: "rp:1", ...createOnRecord() });

  const formState = useFormState({
    config: createAutoSaveConfig(),
    init: { input: savedRecord },
    autoSave: async (state) => {
      // Snapshot `changedValue` synchronously, before awaiting, as a real caller does when building `variables`.
      const payload = state.changedValue;
      const json = JSON.stringify(payload, jsonReplacer, 2);
      await new Promise((resolve) => setTimeout(resolve, 400));
      setSavedRecord((prev) => ({ ...prev, ...payload }));
      setSaves((prev) => [...prev, json]);
    },
  });

  return (
    <div css={Css.df.gap4.aifs.$}>
      <div css={Css.fg1.maxwPx(460).$}>
        <h1 css={Css.lg.mb2.$}>Plan details</h1>
        <p css={Css.sm.gray700.mb2.$}>Saves on blur. Tab through without editing and nothing is sent.</p>
        <FormLines width="full">
          <BoundTextField field={formState.name} proposedValue={proposals.name} />
          <BoundNumberField field={formState.stories} proposedValue={proposals.stories} />
          <BoundNumberField field={formState.ceilingHeight} proposedValue={proposals.ceilingHeight} />
          <BoundSelectField
            field={formState.primaryBedroomLocation}
            proposedValue={proposals.primaryBedroomLocation}
            options={locations}
          />
          <BoundMultiSelectField
            field={formState.bedroomLocations}
            proposedValues={proposals.bedroomLocations}
            options={locations}
          />
          <BoundDateField field={formState.startDate} proposedValue={proposals.startDate} />
          <BoundTextAreaField field={formState.notes} proposedValue={proposals.notes} />
          <BoundTextField
            field={formState.disabledState}
            proposedValue={proposals.disabledState}
            disabled="This field is disabled because it's an AI-controlled field, intentionally"
          />
        </FormLines>
        <div css={Css.df.gap1.mt3.$}>
          <Button label="Start over" variant="tertiary" onClick={onStartOver} />
        </div>
      </div>

      <div css={Css.fg1.maxwPx(460).$}>
        <h1 css={Css.lg.mb2.$}>Auto-save log</h1>
        {saves.length === 0 ? (
          <p css={Css.sm.gray700.$}>No saves yet — the form isn't dirty, so `autoSave` hasn't fired.</p>
        ) : (
          saves.map((payload, i) => (
            <div key={i} css={Css.mb3.$}>
              <h2 css={Css.smSb.mb1.$}>{`Save #${i + 1} — changedValue`}</h2>
              <pre css={Css.xs.bgGray100.br4.p2.oa.$}>{payload}</pre>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

type SavedPlanInput = {
  id?: string | null;
  name?: string | null;
  stories?: number | null;
  ceilingHeight?: number | null;
  primaryBedroomLocation?: string | null;
  bedroomLocations?: string[] | null;
  startDate?: PlainDate | null;
  notes?: string | null;
  disabledState?: string | null;
};

/** The same fields plus an `id`, so `changedValue` always includes the record being patched. */
function createAutoSaveConfig(): ObjectConfig<SavedPlanInput> {
  return {
    id: { type: "value" },
    name: { type: "value", rules: [required] },
    stories: { type: "value" },
    ceilingHeight: { type: "value" },
    primaryBedroomLocation: { type: "value" },
    bedroomLocations: { type: "value" },
    startDate: { type: "value" },
    notes: { type: "value" },
    disabledState: { type: "value" },
  };
}

function createLocations(): HasIdAndName[] {
  return [
    { id: "up", name: "Up" },
    { id: "down", name: "Down" },
    { id: "sideways", name: "Sideways" },
  ];
}

/** What the AI extracted from the doc, i.e. what a caller would pass as `proposedValue`. */
function createProposals() {
  return {
    name: "Janes Cottage",
    stories: 3,
    ceilingHeight: 25,
    primaryBedroomLocation: "down",
    bedroomLocations: ["up", "down", "sideways"],
    startDate: jan29,
    notes: "Framing inspection passed on 1/19.",
    disabledState: "AI-locked value",
  };
}

/** What's already on record, i.e. the form's `init` and each field's struck-through original. */
function createOnRecord(): Omit<SavedPlanInput, "id"> {
  return {
    name: "Old Cottage",
    stories: 2,
    ceilingHeight: 20,
    primaryBedroomLocation: "up",
    bedroomLocations: ["up", "down"],
    startDate: jan2,
    notes: "Old note about the framing.",
    disabledState: "Locked value",
  };
}

/** `PlainDate` doesn't stringify usefully on its own. */
function jsonReplacer(_key: string, value: unknown) {
  if (value && typeof value === "object" && "toString" in value && value.constructor?.name === "PlainDate") {
    return String(value);
  }
  return value;
}
