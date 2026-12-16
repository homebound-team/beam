import type { Meta } from "@storybook/react-vite";
import { useState, type JSX } from "react";
import { Css } from "src/Css";
import { TreeSelectField, type TreeSelectFieldProps } from "src/inputs/TreeSelectField/TreeSelectField";
import type { NestedOption } from "src/inputs/TreeSelectField/utils";
import type { Value } from "src/inputs/Value";
import type { HasIdAndName } from "src/types";
import { zeroTo } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Inputs/TreeSelectField/TreeSelectField",
  component: TreeSelectField,
} as Meta<TreeSelectFieldProps<HasIdAndName, string>>;

/** The deprecated `TreeSelectField`; new code uses `MenuMultiSelectField`. */
export function Regular() {
  const options: NestedOption<HasIdAndName>[] = zeroTo(10).map((dIdx) => ({
    id: `d:${dIdx}`,
    name: `Development ${dIdx}`,
    children: zeroTo(5).map((cIdx) => ({
      id: `c:${cIdx}:d:${dIdx}`,
      name: `Cohort ${cIdx}`,
      children: zeroTo(40).map((pIdx) => ({
        id: `p:${pIdx}:c:${cIdx}:d:${dIdx}`,
        name: `Project ${pIdx}`,
      })),
    })),
  }));

  const multipleValuesWithParents = [
    options[0]!.id, // Development:0
    options[0]!.children![0]!.id, // Cohort:0
    options[1]!.children![1]!.id, // Cohort:1
    options[2]!.children![0]!.children![2]!.id, // Project:3
  ];
  const singleValueId = [options[0]!.children![0]!.children![0].id];
  const multipleValueIds = [...singleValueId, options[0]!.children![0].children![1].id];

  return (
    <div css={Css.df.fdc.gap3.p2.$}>
      <TestTreeSelectField
        values={["c:1:d:0"]}
        options={options}
        placeholder="Select a project"
        label="Single option selected"
      />
      <TestTreeSelectField
        values={multipleValueIds}
        options={options}
        placeholder="Select a project"
        label="Multiple options selected"
      />
      <TestTreeSelectField
        multiline
        values={multipleValueIds}
        options={options}
        placeholder="Select a project"
        label="Multiple options selected - multiline prop"
      />
      <TestTreeSelectField values={[]} options={options} placeholder="Select a project" label="No options selected" />
      <TestTreeSelectField
        disabled="Disabled reason tooltip text"
        label="Disabled"
        values={singleValueId}
        options={options}
      />
      <TestTreeSelectField
        readOnly="Read-only reason tooltip text"
        label="Read-only"
        values={multipleValuesWithParents}
        options={options}
      />
      <TestTreeSelectField
        label="With error message"
        values={singleValueId}
        options={options}
        errorMsg="This is an error message"
      />
      <TestTreeSelectField
        label="With helper text"
        values={singleValueId}
        options={options}
        helperText="This is the helper text that gives more context to this field"
      />
      <TestTreeSelectField
        compact
        label="Compact"
        values={multipleValueIds}
        options={options}
        placeholder="Select a project"
      />
      <TestTreeSelectField values={multipleValueIds} labelStyle="inline" options={options} label="Inline label" />
      <div css={Css.maxwPx(550).$}>
        <TestTreeSelectField values={multipleValueIds} labelStyle="left" options={options} label="Left label" />
      </div>
      <div css={Css.maxwPx(550).$}>
        <TestTreeSelectField
          values={[]}
          labelStyle="hidden"
          options={options}
          label="Hidden label"
          placeholder="Hidden label"
        />
      </div>
    </div>
  );
}

function TestTreeSelectField<T extends HasIdAndName, V extends Value>(
  props: Omit<TreeSelectFieldProps<T, V>, "onSelect" | "getOptionValue" | "getOptionLabel">,
): JSX.Element {
  const [selectedOptions, setSelectedOptions] = useState<V[] | undefined>(props.values);
  return (
    <TreeSelectField<T, V>
      {...(props as any)}
      values={selectedOptions}
      onSelect={({ all }) => setSelectedOptions(all.values)}
      onBlur={action("onBlur")}
      onFocus={action("onFocus")}
      getOptionLabel={(o) => o.name}
      getOptionValue={(o) => o.id}
    />
  );
}
