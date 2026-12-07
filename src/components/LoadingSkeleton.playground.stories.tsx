import { LoadingSkeleton, type LoadingSkeletonProps } from "src/components/LoadingSkeleton";
import { Css } from "src/Css";
import { newStory } from "src/utils/sb";

export default {
  title: "Playground/LoadingSkeleton",
  component: LoadingSkeleton,
};

export const InteractiveExample = newStory(
  (args: LoadingSkeletonProps) => (
    <div>
      <h1 css={Css.xl2.mb1.bb.bcGray400.$}>Use Control Panel to Set Properties</h1>
      <LoadingSkeleton {...args} />
    </div>
  ),
  {
    args: { size: "md", rows: 5, columns: 1, randomizeWidths: true },
    parameters: { chromatic: { disableSnapshot: true } },
  },
);
