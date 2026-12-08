import type { Meta } from "@storybook/react-vite";
import { ToggleChips } from "src/components/ToggleChips";
import { Css } from "src/Css";
import { action } from "storybook/actions";

export default {
  title: "Components/ToggleChips",
  component: ToggleChips,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export function DefaultToggleChips() {
  return (
    <div css={Css.wPx(300).$}>
      <ToggleChips
        values={[{ name: "First Last" }, { name: "Second Last" }, { name: "Third Last" }, { name: "Fourth Last" }]}
        getLabel={(v) => v.name}
        onRemove={(v) => action(`removed ${v.name}`)()}
      />
    </div>
  );
}
