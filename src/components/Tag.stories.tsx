import type { Meta } from "@storybook/react-vite";
import { Tag } from "src/components/Tag";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/Tag",
  component: Tag,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36241%3A102420",
    },
  },
} as Meta;

export function TagExamples() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Label only, label & icon, icon only",
          children: (
            <div css={Css.dg.gtc("repeat(3, minmax(0, 1fr))").gap1.$}>
              <div css={Css.df.fdc.aifs.gap1.$}>
                <Tag text="info" type="info" />
                <Tag text="update" type="update" />
                <Tag text="error" type="error" />
                <Tag text="warning" type="warning" />
                <Tag text="success" type="success" />
                <Tag text="Neutral" />
                <Tag text="ai" type="ai" />
              </div>
              <div css={Css.df.fdc.aifs.gap1.$}>
                <Tag text="info" type="info" icon="refresh" />
                <Tag text="update" type="update" icon="arrowFromBottom" />
                <Tag text="error" type="error" icon="xCircle" />
                <Tag text="warning" type="warning" icon="error" />
                <Tag text="success" type="success" icon="check" />
                <Tag text="Neutral" icon="helpCircle" />
              </div>
              <div css={Css.df.fdc.aifs.gap1.$}>
                <Tag text="Information" type="info" icon="refresh" iconOnly />
                <Tag text="Updates" type="update" icon="arrowFromBottom" iconOnly />
                <Tag text="Error" type="error" icon="xCircle" iconOnly />
                <Tag text="Warning" type="warning" icon="error" iconOnly />
                <Tag text="Success" type="success" icon="check" iconOnly />
                <Tag text="Neutral" icon="helpCircle" iconOnly />
              </div>
            </div>
          ),
        },
        {
          label: "Secondary",
          children: (
            <div css={Css.df.fdc.aifs.gap1.$}>
              <Tag text="Secondary Label" variant="secondary" />
              <Tag text="Secondary Label" variant="secondary" icon="helpCircle" />
              <Tag text="Secondary Label" variant="secondary" type="ai" />
            </div>
          ),
        },
        {
          label: "Strikethrough (a declined value, i.e. a rejected AI suggestion)",
          children: (
            <div css={Css.df.fdc.aifs.gap1.$}>
              <Tag text="TRMCLG0004" type="strikethrough" variant="secondary" />
              <Tag text="TRMCLG0004" type="strikethrough" variant="secondary" icon="xCircle" />
              <Tag text="Rejected Label" type="strikethrough" />
            </div>
          ),
        },
        {
          label: "Custom color via xss (ideally not used)",
          children: (
            <div css={Css.df.fdc.aifs.gap1.$}>
              <Tag text="Purple" xss={Css.bgPurple200.$} />
              <Tag text="Blue" xss={Css.bgBlue200.$} />
              <Tag text="Green" xss={Css.bgGreen200.$} />
              <Tag text="Yellow" xss={Css.bgYellow200.$} />
              <Tag text="Orange" xss={Css.bgOrange200.$} />
              <Tag text="Red" xss={Css.bgRed200.$} />
              <Tag text="Gray" xss={Css.bgGray200.$} />
            </div>
          ),
        },
        {
          label: "Truncated",
          children: (
            <div css={Css.wPx(200).$}>
              <Tag text="Tag text that will truncate as it is too long." />
              <Tag text="Tag text that will truncate as it is too long." icon="infoCircle" />
            </div>
          ),
        },
      ]}
    />
  );
}

export function Bold() {
  return (
    <div css={Css.dg.gtc("repeat(3, minmax(0, 1fr))").gap1.$}>
      <div css={Css.df.fdc.aifs.gap1.$}>
        <h3 css={Css.mb1.mdSb.$}>Label Only</h3>
        <Tag text="info" type="info" variant="bold" />
        <Tag text="update" type="update" variant="bold" />
        <Tag text="error" type="error" variant="bold" />
        <Tag text="warning" type="warning" variant="bold" />
        <Tag text="success" type="success" variant="bold" />
        <Tag text="Neutral" variant="bold" />
        <Tag text="ai" type="ai" variant="bold" />
      </div>
      <div css={Css.df.fdc.aifs.gap1.$}>
        <h3 css={Css.mb1.mdSb.$}>Label & Icon</h3>
        <Tag text="info" type="info" variant="bold" icon="refresh" />
        <Tag text="update" type="update" variant="bold" icon="arrowFromBottom" />
        <Tag text="error" type="error" variant="bold" icon="xCircle" />
        <Tag text="warning" type="warning" variant="bold" icon="error" />
        <Tag text="success" type="success" variant="bold" icon="check" />
        <Tag text="Neutral" variant="bold" icon="helpCircle" />
      </div>
      <div css={Css.df.fdc.aifs.gap1.$}>
        <h3 css={Css.mb1.mdSb.$}>Icon Only</h3>
        <Tag text="Information" type="info" variant="bold" icon="refresh" iconOnly />
        <Tag text="Updates" type="update" variant="bold" icon="arrowFromBottom" iconOnly />
        <Tag text="Error" type="error" variant="bold" icon="xCircle" iconOnly />
        <Tag text="Warning" type="warning" variant="bold" icon="error" iconOnly />
        <Tag text="Success" type="success" variant="bold" icon="check" iconOnly />
        <Tag text="Neutral" variant="bold" icon="helpCircle" iconOnly />
      </div>
    </div>
  );
}

Bold.parameters = {
  design: {
    type: "figma",
    url: "https://www.figma.com/design/qDCLrDQECBRgPh5Rx7UFvy/H2-2026-Cost-Intell?node-id=159-10029",
  },
};
