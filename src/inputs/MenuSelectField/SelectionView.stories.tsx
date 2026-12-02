import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { MenuMultiSelectField, type MenuMultiSelectFieldProps } from "src/inputs/MenuSelectField/MenuMultiSelectField";
import { optionItems, optionTreeLabel } from "src/inputs/MenuSelectField/storyHelpers";
import type { DistributiveOmit } from "src/types";
import { LabeledExamples, viewportModes, withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Inputs/Select Fields (new)/Selection View",
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    layout: "fullscreen",
    chromatic: { modes: viewportModes("desktop") },
  },
} as Meta;

/**
 * Each `selectionView` on a multi select. Nested options draw the closed field the same way,
 * so they are not repeated here.
 */
export function Examples() {
  return (
    <LabeledExamples
      labelWidth={140}
      exampleWidth={360}
      examples={[
        {
          label: "Badge only",
          children: <Example options={colors()} initial={colorIds()} selectionView="badgeOnly" labelStyle="inline" />,
        },
        {
          label: "In field",
          children: <Example options={colors()} initial={colors().map((color) => color.id)} selectionView="inField" />,
        },
        {
          label: "Selection list",
          children: (
            <Example
              options={optionItems()}
              initial={["o1", "o4"]}
              getOptionMenuLabel={optionTreeLabel}
              placeholder="Add an option"
              selectionView="selectionList"
            />
          ),
        },
        {
          label: "Selection list, mixed",
          children: <MixedExample />,
        },
      ]}
    />
  );
}

/**
 * Each `selectionView` while an AI proposal is pending. Each proposal keeps one value, removes two, and adds one.
 * `badgeOnly` and `inField` show what was removed struck through below the field.
 * `selectionList` lists the removals as pills with an Ignore button instead.
 */
export function WithAiProposal() {
  return (
    <LabeledExamples
      labelWidth={140}
      exampleWidth={360}
      examples={[
        {
          label: "Badge only",
          children: (
            <Example
              options={colors()}
              initial={["red", "blue", "black"]}
              proposedValues={["red", "teal"]}
              selectionView="badgeOnly"
              labelStyle="inline"
            />
          ),
        },
        {
          label: "In field",
          children: (
            <Example
              options={colors()}
              initial={["red", "blue", "black"]}
              proposedValues={["red", "teal"]}
              selectionView="inField"
            />
          ),
        },
        {
          label: "Selection list",
          children: (
            <Example
              options={optionItems()}
              initial={["o1", "o2", "o4"]}
              proposedValues={["o1", "o3"]}
              getOptionMenuLabel={optionTreeLabel}
              placeholder="Add an option"
              selectionView="selectionList"
            />
          ),
        },
      ]}
    />
  );
}

type Item = { id: string; name: string; code?: string };

type ExampleProps = DistributiveOmit<MenuMultiSelectFieldProps<Item, string>, "label" | "values" | "onSelect"> & {
  initial: string[];
};

function Example(props: ExampleProps) {
  const { options, initial, ...rest } = props;
  const [values, setValues] = useState(initial);
  return <MenuMultiSelectField label="Options" options={options} values={values} onSelect={setValues} {...rest} />;
}

/** Drops a mixed value from `mixedValues` when its pill's X is clicked, as a bulk edit would. Two values are on 5 of 7 lines, and three on 2. */
function MixedExample() {
  const [values, setValues] = useState(["o1", "o3"]);
  const [mixedValues, setMixedValues] = useState(["o2", "o4", "o5", "o7", "o9"]);
  return (
    <MenuMultiSelectField
      label="Options"
      options={optionItems()}
      values={values}
      onSelect={setValues}
      mixedValues={mixedValues}
      mixedValueCounts={{
        total: 7,
        subject: "lines",
        getCount: (value) => (value === "o4" || value === "o5" ? 5 : 2),
      }}
      onRemoveMixedValue={(value) => setMixedValues((prev) => prev.filter((mixed) => mixed !== value))}
      getOptionMenuLabel={optionTreeLabel}
      selectionView="selectionList"
    />
  );
}

/** Short names, so several pills fit on a row and wrap in the field. */
function colors(): Item[] {
  return [
    { id: "red", name: "Red" },
    { id: "blue", name: "Blue" },
    { id: "black", name: "Black" },
    { id: "green", name: "Green" },
    { id: "yellow", name: "Yellow" },
    { id: "orange", name: "Orange" },
    { id: "purple", name: "Purple" },
    { id: "white", name: "White" },
    { id: "gray", name: "Gray" },
    { id: "brown", name: "Brown" },
    { id: "pink", name: "Pink" },
    { id: "teal", name: "Teal" },
    { id: "navy", name: "Navy" },
    { id: "gold", name: "Gold" },
    { id: "ivory", name: "Ivory" },
    { id: "olive", name: "Olive" },
  ];
}

function colorIds(): string[] {
  return ["red", "blue", "black", "green", "yellow", "orange"];
}
