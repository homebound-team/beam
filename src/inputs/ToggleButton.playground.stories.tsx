import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { ToggleButton } from "src/inputs/ToggleButton";

export default {
  title: "Playground/Toggle Button",
  component: ToggleButton,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export const AsyncToggleButton = () => {
  return (
    <div>
      <h1 css={Css.xl2.mb4.$}>Toggle Button</h1>
      <div css={Css.df.gap4.fdc.$}>
        <h3 css={Css.xl.mb4.$}>Resolved (2s)</h3>
        <AsyncToggle onChange={async () => await new Promise((resolve) => setTimeout(resolve, 2000))} />
        <h3 css={Css.xl.mb4.$}>Rejected</h3>
        <AsyncToggle
          onChange={async () => await new Promise((resolve, reject) => setTimeout(() => reject("Promise error"), 2000))}
        />
      </div>
    </div>
  );
};

function AsyncToggle({ onChange }: { onChange: (selected: boolean) => Promise<void> }) {
  const [selected, setSelected] = useState(false);
  return (
    <ToggleButton
      label="Toggle button"
      icon="bell"
      selected={selected}
      onChange={(value) => {
        setSelected(value);
        const result = onChange(value);
        result.catch(() => setSelected(!value));
        return result;
      }}
    />
  );
}
