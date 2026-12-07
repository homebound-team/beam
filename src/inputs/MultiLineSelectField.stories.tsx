import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { MultiLineSelectField } from "src/inputs/MultiLineSelectField";
import type { Value } from "src/inputs/Value";
import { FormLines } from "..";

export default {
  title: "Inputs/MultiLineSelectField",
  component: MultiLineSelectField,
} as Meta;

type TestOption = {
  id: Value;
  name: string;
};

const options: TestOption[] = [
  { id: "sh:1", name: "Triangle" },
  { id: "sh:2", name: "Square" },
  { id: "sh:3", name: "Circle" },
  { id: "sh:4", name: "Star" },
  { id: "sh:5", name: "It's a Rectangle".repeat(5) },
];

export function MultiLineSelectFields() {
  const [values, setValues] = useState<Value[]>([]);

  return (
    <div css={Css.df.fdc.gap3.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Regular</h1>
        <FormLines width="md">
          <MultiLineSelectField
            label="Favorite Shapes"
            values={values}
            options={options}
            onSelect={(val) => setValues(val)}
          />
        </FormLines>
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>With a hidden label</h1>
        <FormLines width="md">
          <MultiLineSelectField
            label="Favorite Shapes"
            labelStyle="hidden"
            values={values}
            options={options}
            onSelect={(val) => setValues(val)}
          />
        </FormLines>
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>With a horizontal layout</h1>
        <FormLines width="md">
          <MultiLineSelectField
            label="Favorite Shapes"
            labelStyle="left"
            values={values}
            options={options}
            onSelect={(val) => setValues(val)}
          />
        </FormLines>
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Label tooltip</h1>
        <LabelTooltip />
      </div>
    </div>
  );
}

/** `tooltip` renders an info icon beside the field's label. */
function LabelTooltip() {
  return (
    <FormLines>
      <MultiLineSelectField
        label="Shapes"
        tooltip="What this field is for"
        values={[]}
        options={options}
        getOptionLabel={(o) => o.name}
        getOptionValue={(o) => o.id}
        onSelect={() => {}}
      />
    </FormLines>
  );
}
