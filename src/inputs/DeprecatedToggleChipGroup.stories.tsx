import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { DeprecatedToggleChipGroup } from "src/inputs/DeprecatedToggleChipGroup";
import { Css } from "..";

export default {
  title: "Playground/DeprecatedToggleChipGroup",
  component: DeprecatedToggleChipGroup,
  parameters: {
    chromatic: { disableSnapshot: true },
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export function ToggleChipGroups() {
  const [selectedValues, setSelectedValues] = useState<string[]>(["m:2"]);
  const options = [
    { label: "Bahamas", value: "m:1" },
    { label: "Southern California", value: "m:2" },
    { label: "Northern California", value: "m:3" },
    { label: "South Bay CA", value: "m:4" },
    { label: "Austin", value: "m:5" },
  ];
  return (
    <>
      <p css={Css.mt2.mb2.$}>Label Above Style:</p>
      <DeprecatedToggleChipGroup
        label="Select Markets"
        options={options}
        values={selectedValues}
        onChange={setSelectedValues}
      />
      <div css={Css.m2.$} />
      <p css={Css.mt2.mb2.$}>Label Left Style:</p>
      <DeprecatedToggleChipGroup
        label="Select Markets"
        labelStyle="left"
        options={options}
        values={selectedValues}
        onChange={setSelectedValues}
      />
      <p css={Css.mt2.mb2.$}>Start Adornment:</p>
      <DeprecatedToggleChipGroup
        label="Select Markets"
        labelStyle="left"
        options={options.map((o) => ({ ...o, startAdornment: <span css={Css.sm.$}>{o.label.slice(0, 2)}</span> }))}
        values={selectedValues}
        onChange={setSelectedValues}
      />
      <p css={Css.mt2.mb2.$}>Readonly:</p>
      <DeprecatedToggleChipGroup
        label="Select Markets"
        labelStyle="left"
        options={options}
        values={selectedValues}
        readonly
        onChange={setSelectedValues}
      />
      <p css={Css.mt2.mb2.$}>Label Tooltip:</p>
      <LabelTooltip />
    </>
  );
}

/** `tooltip` renders an info icon beside the group's label. */
function LabelTooltip() {
  return (
    <DeprecatedToggleChipGroup
      label="Select Markets"
      tooltip="What this field is for"
      options={[
        { label: "Bahamas", value: "m:1" },
        { label: "Austin", value: "m:2" },
      ]}
      values={["m:1"]}
      onChange={() => {}}
    />
  );
}
