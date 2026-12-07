import type { Meta } from "@storybook/react-vite";
import { Css } from "src/Css";
import { LabeledExamples, newStory, withRouter } from "src/utils/sb";
import type { PlayFunction } from "storybook/internal/types";
import { userEvent, waitFor, within } from "storybook/test";
import { Card as CardComponent, type CardProps } from "./Card";

export default {
  title: "Components/Card",
  component: CardComponent,
  decorators: [withRouter()],
} as Meta;

/** Plan, borderless, and bordered cards, each with default and disabled states; the last also shows hover with its menu open. */
export const CardTypeAndBorder = newStory(
  () => (
    <LabeledExamples
      direction="column"
      gap={5}
      examples={[
        { label: "Plan card", children: <CardStates args={createPlanArgs()} /> },
        {
          label: "Borderless card",
          children: <CardStates args={{ ...createBaseArgs(), type: "card", bordered: false }} />,
        },
        {
          label: "Bordered card",
          children: <CardStates args={{ ...createBaseArgs(), type: "card", bordered: true }} showHover />,
        },
      ]}
    />
  ),
  { play: hoverPlayFn() },
);

/** Borderless and bordered list cards, each with default and disabled states; the last also shows hover with its menu open. */
export const ListCards = newStory(
  () => (
    <LabeledExamples
      direction="column"
      gap={5}
      examples={[
        {
          label: "Borderless list card",
          children: <CardStates args={{ ...createBaseArgs(), type: "list", bordered: false }} stack />,
        },
        {
          label: "Bordered list card",
          children: <CardStates args={{ ...createBaseArgs(), type: "list", bordered: true }} stack showHover />,
        },
      ]}
    />
  ),
  { play: hoverPlayFn() },
);

/**
 * Two list cards in columns that aren't 520px wide, i.e. an "Original"/"Replacement" pair.
 *
 * The default cards overflow their columns, the fullWidth ones follow them.
 */
export const FullWidthListCards = newStory(
  () => (
    <div css={Css.df.fdc.gap5.$}>
      <div>
        <h2>Default (overflows narrow columns)</h2>
        <div css={Css.wPx(800).dg.gtc("1fr 1fr").gap2.$}>
          <CardComponent {...createBaseArgs()} type="list" bordered />
          <CardComponent {...createBaseArgs()} type="list" bordered />
        </div>
      </div>
      <div>
        <h2>fullWidth (follows its column, narrow or wide)</h2>
        <div css={Css.wPx(800).dg.gtc("1fr 1fr").gap2.$}>
          <CardComponent
            {...createBaseArgs()}
            type="list"
            bordered
            fullWidth
            tag={{ text: "Active", type: "success" }}
          />
          <CardComponent {...createBaseArgs()} type="list" bordered fullWidth />
        </div>
      </div>
    </div>
  ),
  {},
);

function CardStates({ args, stack, showHover }: { args: CardProps; stack?: boolean; showHover?: boolean }) {
  return (
    <div css={Css.df.gap5.if(!!stack).fdc.$}>
      <div>
        <h2>Default</h2>
        <CardComponent {...args} />
      </div>
      {showHover && (
        <div data-testid="hover">
          <h2>Hovered and Menu Clicked</h2>
          <CardComponent {...args} />
        </div>
      )}
      <div data-testid="disabled">
        <h2>Disabled</h2>
        <CardComponent {...args} disabled />
      </div>
    </div>
  );
}

function hoverPlayFn(): PlayFunction {
  return async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const hoverElement = canvas.getByTestId("hover");
    return waitFor(async () => {
      await userEvent.hover(within(hoverElement).getByTestId("card"));
      await userEvent.click(within(hoverElement).getByTestId("verticalDots"));
    });
  };
}

function createPlanArgs(): CardProps {
  return {
    title: "The Conroy",
    subtitle: "SFH-001",
    detailContent: (
      <div css={Css.gray700.sm.$}>
        <div>4,000 - 5,000sf</div>
        <div>5-6bd / 5.5ba</div>
        <div>3 Elevations / 18 Options</div>
        <div css={Css.xs2.pt1.$}>Last Update 08/14/24</div>
      </div>
    ),
    type: "card",
    imgSrc: "plan-exterior.png",
    imageFit: "cover",
    tag: { text: "Active", type: "success" },
  };
}

function createBaseArgs() {
  return {
    title: "Badger 5 Garbage Disposal 1/2 HP with Power Cord",
    subtitle: "Insinkerator",
    detailContent: (
      <div css={Css.gray700.xs2.$}>
        <div>Model: VR12</div>
        <div>Code: PL-AIRSW-INSN-7900</div>
      </div>
    ),
    imgSrc: "disposal.png",
    buttonMenuItems: [
      { label: "View", onClick: () => console.log("View") },
      { label: "Edit", onClick: () => console.log("Edit") },
      { label: "Delete", onClick: () => console.log("Delete") },
    ],
  };
}
