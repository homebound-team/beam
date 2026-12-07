import type { Meta } from "@storybook/react-vite";
import { useState, type JSX } from "react";
import type { IconKey } from "src/components/Icon";
import { Icon } from "src/components/Icon";
import { Css } from "src/Css";
import { MultiSelectField, type MultiSelectFieldProps } from "src/inputs/MultiSelectField";
import type { Value } from "src/inputs/Value";
import type { HasIdAndName, Optional } from "src/types";
import { action } from "storybook/actions";

export default {
  title: "Inputs/MultiSelectField",
  component: MultiSelectField,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36053%3A101882",
    },
  },
} as Meta;

/** The deprecated `MultiSelectField`; new code uses `MenuMultiSelectField`. */
export function MultiSelectFields() {
  const options = createOptions();
  const autoSortOptions = createAutoSortOptions();

  return (
    <div css={Css.df.fdc.gap5.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Regular</h1>
        <TestMultiSelectField label="Auto Sort - Default" values={[autoSortOptions[0].id]} options={autoSortOptions} />
        <TestMultiSelectField
          label="Auto Sort - False"
          values={[autoSortOptions[2].id]}
          options={autoSortOptions}
          autoSort={false}
        />
        <TestMultiSelectField
          label="Favorite Icon - with field decoration"
          options={options}
          fieldDecoration={(o) => o.icon && <Icon icon={o.icon} />}
          values={[options[1].id]}
        />
        <TestMultiSelectField
          label="Icons - Multiple selected"
          options={options}
          fieldDecoration={(o) => o.icon && <Icon icon={o.icon} />}
          values={[options[1].id, options[2].id]}
        />
        <TestMultiSelectField
          label="Icons - none selected (All case)"
          options={options}
          fieldDecoration={(o) => o.icon && <Icon icon={o.icon} />}
          values={[] as Value[]}
        />
        <TestMultiSelectField
          label="With Placeholder"
          options={options}
          placeholder="Placeholder Content"
          values={[] as Value[]}
        />
        <TestMultiSelectField
          label="With Disabled Options"
          options={options}
          values={[] as Value[]}
          disabledOptions={[options[0].id, { value: options[2].id, reason: "Example disabled tooltip" }]}
        />
        <TestMultiSelectField
          label="With pill list"
          values={[options[1].id, options[2].id, options[3].id]}
          options={options}
          withPillList
        />
      </div>

      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Compact</h1>
        <TestMultiSelectField
          compact
          label="Icons - Multiple selected"
          options={options}
          fieldDecoration={(o) => o.icon && <Icon icon={o.icon} />}
          values={[options[1].id, options[2].id]}
        />
      </div>

      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Inline Label</h1>
        <TestMultiSelectField labelStyle="inline" label="Favorite Icon" values={[options[2].id]} options={options} />
      </div>
    </div>
  );
}

type TestOption = {
  id: Value;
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
function TestMultiSelectField<T extends object, V extends Value>(
  props: Omit<MultiSelectFieldProps<T, V>, "onSelect">,
): JSX.Element;
function TestMultiSelectField<O extends HasIdAndName<V>, V extends Value>(
  props: Optional<Omit<MultiSelectFieldProps<O, V>, "onSelect">, "getOptionValue" | "getOptionLabel">,
): JSX.Element;
function TestMultiSelectField<T extends object, V extends Value>(
  props: Optional<Omit<MultiSelectFieldProps<T, V>, "onSelect">, "getOptionValue" | "getOptionLabel">,
): JSX.Element {
  const [selectedOptions, setSelectedOptions] = useState<V[]>(props.values);
  return (
    <MultiSelectField<T, V>
      // The `as any` is due to something related to https://github.com/emotion-js/emotion/issues/2169
      // We may have to redo the conditional getOptionValue/getOptionLabel
      {...(props as any)}
      values={selectedOptions}
      onSelect={setSelectedOptions}
      onBlur={action("onBlur")}
      onFocus={action("onFocus")}
    />
  );
}
