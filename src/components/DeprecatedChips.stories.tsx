import type { Meta } from "@storybook/react-vite";
import { type ChipValue, DeprecatedChips } from "src/components/DeprecatedChips";
import { PresentationProvider } from "src/components/PresentationContext";
import { Css } from "src/Css";

export default {
  title: "Playground/DeprecatedChips",
  component: DeprecatedChips,
  parameters: {
    chromatic: { disableSnapshot: true },
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export function DefaultChips() {
  return (
    <>
      <h1>Chips wrap</h1>
      <div css={Css.wPx(300).ba.$}>
        <DeprecatedChips values={["First Last", "Second Last", "Third Last", "Fourth Last"]} />
      </div>

      <h1 css={Css.mt3.$}>Chips truncate</h1>
      <div css={Css.wPx(300).ba.$}>
        <PresentationProvider wrap={false}>
          <DeprecatedChips values={["First Last", "Second Last", "Third Last", "Fourth Last"]} />
        </PresentationProvider>
      </div>

      <h1 css={Css.mt3.$}>Chips do not stretch to fill container</h1>
      <div css={Css.df.wPx(500).hPx(100).ba.$}>
        <DeprecatedChips values={["First Last", "Second Last", "Third Last", "Fourth Last"]} />
      </div>
    </>
  );
}

export function Variants() {
  const customChips: ChipValue[] = [
    { text: "Chip 1 Content", title: "Custom title 1" },
    { text: "Chip 2 Content", title: "Custom title 2" },
  ];
  return (
    <>
      <h1>Chips with custom titles</h1>
      <DeprecatedChips values={customChips} />

      <h1 css={Css.mt3.$}>Chips with compact variant</h1>
      <div css={Css.wPx(300).ba.$}>
        <DeprecatedChips values={["First Last", "Second Last", "Third Last", "Fourth Last"]} compact />
      </div>

      <h1 css={Css.mt3.$}>Chips without compact</h1>
      <div css={Css.wPx(300).ba.$}>
        <DeprecatedChips values={["First Last", "Second Last", "Third Last", "Fourth Last"]} />
      </div>
    </>
  );
}
