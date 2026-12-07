import type { Meta } from "@storybook/react-vite";
import { JumpLink, type JumpLinkProps } from "src/components/JumpLink";
import { Css } from "src/Css";

export default {
  title: "Components/JumpLink",
  component: JumpLink,
} as Meta<typeof JumpLink>;

/** Replicates the Figma "Jump-Link States" grid: Active/Inactive columns x Default/Hover/Pressed/Focus/Disabled rows. */
export function BaseStates() {
  const rows: Array<{ name: string; storyState?: JumpLinkProps["__storyState"]; disabled?: boolean }> = [
    { name: "Default" },
    { name: "Hover", storyState: { hovered: true } },
    { name: "Focus", storyState: { focusVisible: true } },
    { name: "Disabled", disabled: true },
  ];

  return (
    <div css={Css.df.gap4.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Inactive</h2>
        {rows.map(({ name, storyState, disabled }) => (
          <JumpLink
            key={name}
            active={false}
            label={name}
            href="#jump-link"
            __storyState={storyState}
            disabled={disabled}
          />
        ))}
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Active</h2>
        {rows.map(({ name, storyState, disabled }) => (
          <JumpLink key={name} active label={name} href="#jump-link" __storyState={storyState} disabled={disabled} />
        ))}
      </div>
      <div css={Css.df.fdc.gap2.wPx(200).$}>
        <h2>Wrapping and truncating</h2>
        <JumpLink active label="A jump link that wraps to two lines" href="#jump-link" />
        <JumpLink active={false} label="Line Items Long Section Name That Should Truncate" href="#jump-link" />
      </div>
    </div>
  );
}
