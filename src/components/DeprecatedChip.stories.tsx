import type { Meta } from "@storybook/react-vite";
import { ChipTypes, DeprecatedChip } from "src/components/DeprecatedChip";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Playground/DeprecatedChip",
  component: DeprecatedChip,
  parameters: {
    chromatic: { disableSnapshot: true },
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101241",
    },
  },
} as Meta;

export function Types() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Types",
          children: (
            <div css={Css.df.gap1.wPx(550).$}>
              <DeprecatedChip text="default" />
              <DeprecatedChip text="caution" type={ChipTypes.caution} />
              <DeprecatedChip text="warning" type={ChipTypes.warning} />
              <DeprecatedChip text="success" type={ChipTypes.success} />
              <DeprecatedChip text="info" type={ChipTypes.info} />
              <DeprecatedChip text="light" type={ChipTypes.light} />
              <DeprecatedChip text="darkMode" type={ChipTypes.darkMode} />
              <DeprecatedChip text="dark" type={ChipTypes.dark} />
            </div>
          ),
        },
        { label: "Custom color", children: <DeprecatedChip text="Chip with custom color" xss={Css.bgBlue100.$} /> },
      ]}
    />
  );
}

export function Features() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Default and truncation",
          children: (
            <div>
              <div>
                <DeprecatedChip text="First Last" />
              </div>
              <div css={Css.wPx(300).$}>
                <DeprecatedChip text={"First Last ".repeat(10)} />
              </div>
            </div>
          ),
        },
        {
          label: "Custom title",
          children: (
            <DeprecatedChip
              text="Chip text content, hover me"
              title="Chip has a custom title, different than the content"
            />
          ),
        },
        {
          label: "With icon",
          children: (
            <div css={Css.wPx(200).$}>
              <DeprecatedChip icon="map" text="Kitchen" />
              <DeprecatedChip icon="map" text="A very long chip name that will eventually truncate" />
            </div>
          ),
        },
        {
          label: "Custom label",
          children: (
            <div css={Css.wPx(200).df.gap1.$}>
              <DeprecatedChip
                text={
                  <span css={Css.sm.df.gap1.$}>
                    <span css={Css.sm.fw6.$}>K</span>
                    Kitchen
                  </span>
                }
              />
              <DeprecatedChip
                text={
                  <span css={Css.sm.df.gap1.$}>
                    <span css={Css.sm.fw6.$}>B</span>
                    Bedroom
                  </span>
                }
              />
            </div>
          ),
        },
      ]}
    />
  );
}
