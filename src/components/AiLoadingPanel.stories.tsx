import type { Meta } from "@storybook/react-vite";
import { AiLoadingPanel } from "src/components/AiLoadingPanel";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/AiLoadingPanel",
  component: AiLoadingPanel,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/design/igPmWwd7NXOygquKxxj0wa/Material-Import?node-id=310-47688&m=dev",
    },
  },
} as Meta;

export function Examples() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Default",
          children: (
            <div css={Css.wPx(956).$}>
              <AiLoadingPanel />
            </div>
          ),
        },
        {
          label: "Narrow: the copy wraps; the loader doesn't",
          children: (
            <div css={Css.wPx(420).$}>
              <AiLoadingPanel />
            </div>
          ),
        },
        {
          label: "Custom `title` and `message`",
          children: (
            <div css={Css.wPx(956).$}>
              <AiLoadingPanel title="Reading your spec..." message="We'll email you when this finishes." />
            </div>
          ),
        },
        {
          label: '`progressText` adds a footer strip and takes over the default\'s vaguer "a few minutes"',
          children: (
            <div css={Css.wPx(956).$}>
              <AiLoadingPanel title="We're importing your material..." progressText="Usually takes about 3 minutes" />
            </div>
          ),
        },
      ]}
    />
  );
}
