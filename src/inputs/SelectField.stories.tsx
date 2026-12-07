import type { Meta } from "@storybook/react-vite";
import { type JSX, useState } from "react";
import { Icon, type IconKey } from "src/components/Icon";
import { Css } from "src/Css";
import { SelectField, type SelectFieldProps } from "src/inputs/SelectField";
import type { Value } from "src/inputs/Value";
import type { HasIdAndName, Optional } from "src/types";
import { action } from "storybook/actions";

export default {
  title: "Inputs/SelectField",
  component: SelectField,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=1287%3A789",
    },
  },
} as Meta;

/** The deprecated `SelectField`; new code uses `MenuSelectField`. */
export function Regular() {
  const options = createOptions();
  const autoSortOptions = createAutoSortOptions();
  const optionsWithNumericIds = [
    { id: 1, name: "One" },
    { id: 2, name: "Two" },
    { id: 3, name: "Three" },
    { id: 4, name: "Four" },
  ];
  const booleanOptions = [
    { label: "Yes", value: true },
    { label: "No", value: false },
    { label: "Unset", value: undefined },
  ];
  const optionsWithUnset = [{ id: undefined, name: "No Selection", icon: "x" as IconKey }, ...options];

  return (
    <div css={Css.df.fdc.gap2.p2.$}>
      <TestSelectField
        label="Auto Sort - Default"
        required={true}
        value={autoSortOptions[0].id}
        options={autoSortOptions}
        unsetLabel="N/A"
      />
      <TestSelectField
        label="Auto Sort - False"
        required={true}
        value={autoSortOptions[2].id}
        options={autoSortOptions}
        unsetLabel="N/A"
        autoSort={false}
      />
      <TestSelectField
        label="Favorite Icon"
        required={true}
        value={options[2].id}
        options={options}
        unsetLabel="N/A"
        getOptionMenuLabel={(o) => (
          <div css={Css.df.aic.$}>
            {o.icon && (
              <span css={Css.fs0.mr2.$}>
                <Icon icon={o.icon} />
              </span>
            )}
            {o.name ?? "None"}
          </div>
        )}
      />
      <TestSelectField
        label="Favorite Icon - with field decoration"
        options={options}
        fieldDecoration={(o) => o.icon && <Icon icon={o.icon} />}
        value={options[1].id}
      />
      <TestSelectField<TestOption, string>
        label="Favorite Icon - Disabled"
        value={undefined}
        options={options}
        disabled="Disabled reason"
      />
      <TestSelectField
        label="Favorite Icon - Read Only"
        options={options}
        value={options[2].id}
        required={true}
        readOnly="Read only reason"
      />
      <TestSelectField<TestOption, string>
        label="With Placeholder"
        value={undefined}
        options={options}
        placeholder="Placeholder Content"
      />
      <TestSelectField<TestOption, string> label="Favorite Icon - Invalid" value={undefined} options={options} />
      <TestSelectField
        label="Favorite Icon - Helper Text"
        value={options[0].id}
        options={options}
        helperText="Some really long helper text that we expect to wrap."
      />
      <TestSelectField
        label="Favorite Number - Numeric"
        value={1}
        options={optionsWithNumericIds}
        getOptionValue={(o) => o.id}
        getOptionLabel={(o) => o.name}
      />
      <TestSelectField
        label="Is Available - Boolean"
        value={false}
        options={booleanOptions}
        getOptionValue={(o) => o.value}
        getOptionLabel={(o) => o.label}
      />
      <TestSelectField
        label="Inline Label"
        labelStyle="inline"
        value={undefined}
        options={optionsWithUnset}
        getOptionValue={(o) => o.id}
        getOptionLabel={(o) => o.name}
      />
      <TestSelectField
        label="Hidden Label"
        labelStyle="hidden"
        value={undefined}
        options={optionsWithUnset}
        getOptionValue={(o) => o.id}
        getOptionLabel={(o) => o.name}
        hideErrorMessage
      />
      <TestSelectField
        label="Disabled Options"
        value={options[2].id}
        options={options}
        disabledOptions={[options[0].id, { value: options[3].id, reason: "Example disabled tooltip" }]}
        helperText="Disabled options can optionally have tooltip text"
      />
      <TestSelectField
        compact
        label="Compact"
        value={options[2].id}
        options={options}
        tooltip="What this field is for"
      />
    </div>
  );
}

type TestOption = {
  id: string;
  name: string;
  icon?: IconKey;
};

function createOptions(): TestOption[] {
  return [
    { id: "1", name: "Download", icon: "download" },
    { id: "2", name: "Camera", icon: "camera" },
    { id: "3", name: "Info Circle", icon: "infoCircle" },
    { id: "4", name: "Calendar", icon: "calendar" },
    { id: "5", name: "Dollar dollar bill, ya'll! ".repeat(5), icon: "dollar" },
  ];
}

function createAutoSortOptions(): TestOption[] {
  return [
    { id: "1", name: "Apple" },
    { id: "2", name: "Cherry" },
    { id: "3", name: "Date" },
    { id: "4", name: "Elderberry" },
    { id: "5", name: "Banana" },
  ];
}

// Kind of annoying but to get type inference for HasIdAndName working, we
// have to re-copy/paste the overload here.
function TestSelectField<T extends object, V extends Value>(
  props: Omit<SelectFieldProps<T, V>, "onSelect">,
): JSX.Element;
function TestSelectField<O extends HasIdAndName<V>, V extends Value>(
  props: Optional<Omit<SelectFieldProps<O, V>, "onSelect">, "getOptionValue" | "getOptionLabel">,
): JSX.Element;
function TestSelectField<T extends object, V extends Value>(
  props: Optional<Omit<SelectFieldProps<T, V>, "onSelect">, "getOptionValue" | "getOptionLabel">,
): JSX.Element {
  const [selectedOption, setSelectedOption] = useState<V | undefined>(props.value);
  return (
    <div css={Css.df.$}>
      <SelectField<T, V>
        // The `as any` is due to something related to https://github.com/emotion-js/emotion/issues/2169
        // We may have to redo the conditional getOptionValue/getOptionLabel
        {...(props as any)}
        value={selectedOption}
        onSelect={setSelectedOption}
        errorMsg={
          selectedOption !== undefined || props.disabled
            ? ""
            : "Select an option. Plus more error text to force it to wrap."
        }
        onBlur={action("onBlur")}
        onFocus={action("onFocus")}
      />
      <div css={Css.m3.$}>value = {`${selectedOption}`}</div>
    </div>
  );
}
