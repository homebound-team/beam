import type { Meta } from "@storybook/react-vite";
import { JumpLink } from "src/components/JumpLink";
import { Css } from "src/Css";

export default {
  title: "Playground/JumpLink",
  component: JumpLink,
} as Meta<typeof JumpLink>;

/** Plain vertical stack usage — no grouping/wrapper component needed. Sections below demonstrate the smooth scroll-to behavior. */
export function ListUsage() {
  return (
    <div css={Css.df.gap2.hPx(2000).$}>
      <div css={Css.df.fdc.gap1.wPx(180).$}>
        <JumpLink active label="Jump Link 1" href="#section-1" />
        <JumpLink active={false} label="Jump Link 2" href="#section-2" />
        <JumpLink active={false} label="Jump Link 3" href="#section-3" />
      </div>
      <div>
        {["section-1", "section-2", "section-3"].map((id) => (
          <div key={id} id={id} css={Css.hPx(400).df.bt.bcGray200.$}>
            <h2>{id}</h2>
          </div>
        ))}
      </div>
    </div>
  );
}

ListUsage.parameters = { chromatic: { disableSnapshot: true } };
