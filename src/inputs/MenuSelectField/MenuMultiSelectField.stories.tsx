import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuMultiSelectField, type MenuMultiSelectFieldProps } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import {
  type OptionTreeItem,
  optionItems,
  optionTreeItems,
  optionTreeLabel,
} from "src/inputs/MenuSelectField/storyHelpers";
import { TextField } from "src/inputs/TextField";
import type { DistributiveOmit } from "src/types";
import { noop } from "src/utils/helpers";
import { LabeledExamples, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Inputs/Select Fields (new)/Menu Multi Select Field",
  component: MenuMultiSelectField,
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop") },
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=2828-5144",
    },
  },
} as Meta;

/** Sizes and states, beside a text field. A selection shows as a count badge. */
export function Examples() {
  return (
    <LabeledExamples
      labelWidth={120}
      exampleWidth={360}
      examples={[
        { label: "Text field", children: <TextField label="Name" value="Kitchen" onChange={noop} /> },
        { label: "Label above", children: <Example label="Options" initial={["o4", "o8"]} /> },
        { label: "Inline label", children: <Example label="Options" labelStyle="inline" initial={["o4", "o8"]} /> },
        { label: "Compact", children: <Example label="Options" compact initial={["o4"]} /> },
        { label: "Disabled", children: <Example label="Options" disabled initial={["o4", "o8"]} /> },
        { label: "Read only", children: <Example label="Options" readOnly initial={["o4", "o8"]} /> },
        {
          label: "AI mode",
          children: <Example label="Options" initial={["o1", "o3", "o4"]} proposedValues={["o1", "o8"]} />,
        },
        { label: "Error", children: <Example label="Options" errorMsg="Required" /> },
        {
          label: "Helper text",
          children: <Example label="Options" helperText="Select every option that applies." initial={["o4"]} />,
        },
        { label: "Nothing selected", children: <Example label="Options" nothingSelectedText="All" /> },
        { label: "Placeholder", children: <Example label="Options" placeholder="Select options" /> },
        { label: "Mixed", children: <Example label="Options" initial={["o4"]} mixedValues={["o1", "o7"]} /> },
      ]}
    />
  );
}

/** Options with `children` are a tree. The count badge follows `selectionDisplay`. */
export function NestedExamples() {
  return (
    <LabeledExamples
      labelWidth={140}
      exampleWidth={360}
      examples={[
        { label: "All count", children: <NestedExample label="Options" initial={["spkr", "o8"]} /> },
        {
          label: "Leaf count",
          children: <NestedExample label="Options" initial={["spkr", "o8"]} selectionDisplay="leaf" />,
        },
        {
          label: "Root count",
          children: <NestedExample label="Options" initial={["spkr", "o8"]} selectionDisplay="root" />,
        },
        { label: "Inline label", children: <NestedExample label="Options" labelStyle="inline" initial={["spkr"]} /> },
        { label: "Compact", children: <NestedExample label="Options" compact initial={["spkr-109"]} /> },
        { label: "Disabled", children: <NestedExample label="Options" disabled initial={["spkr"]} /> },
        { label: "Read only", children: <NestedExample label="Options" readOnly initial={["spkr", "o8"]} /> },
        {
          label: "AI mode",
          children: <NestedExample label="Options" initial={["o1"]} proposedValues={["spkr-109", "o8"]} />,
        },
        { label: "Error", children: <NestedExample label="Options" errorMsg="Required" /> },
        { label: "Nothing selected", children: <NestedExample label="Options" nothingSelectedText="All" /> },
      ]}
    />
  );
}

function Example(
  props: DistributiveOmit<
    MenuMultiSelectFieldProps<{ id: string; name: string; code: string }, string>,
    "options" | "values" | "onSelect"
  > & {
    initial?: string[];
  },
) {
  const { initial, ...rest } = props;
  const [values, setValues] = useState(initial ?? []);
  return <MenuMultiSelectField options={optionItems()} values={values} onSelect={setValues} {...rest} />;
}

function NestedExample(
  props: DistributiveOmit<MenuMultiSelectFieldProps<OptionTreeItem, string>, "options" | "values" | "onSelect"> & {
    initial?: string[];
  },
) {
  const { initial, ...rest } = props;
  const [values, setValues] = useState(initial ?? []);
  return (
    <MenuMultiSelectField
      options={optionTreeItems()}
      values={values}
      onSelect={setValues}
      getOptionMenuLabel={optionTreeLabel}
      {...rest}
    />
  );
}
