import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { TableCardView } from "src/components/Table/components/TableCard";
import { Css, Tokens } from "src/Css";
import { newStory, withRouter } from "src/utils/sb";
import {
  createTableCardData,
  createTableCardThumbnails,
  TableCardContainer,
  tableCardImgSrc,
} from "src/utils/sbComponents";
import type { PlayFunction } from "storybook/internal/types";
import { userEvent } from "storybook/test";

export default {
  title: "Playground/TableCard",
  component: TableCardView,
  decorators: [withRouter()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

/**
 * Demonstrates the card's interactive states.
 *
 * The whole card is a single link (or button), and the carousel thumbnails are their own links
 * beside it, so clicking a thumbnail follows the thumbnail rather than the row.
 */
export function Interactive() {
  const { pathname } = useLocation();
  const [rowClicks, setRowClicks] = useState(0);
  const data = createTableCardData();
  const thumbnails = createTableCardThumbnails();
  return (
    <div css={Css.df.fdc.gap3.$}>
      <div css={Css.df.gap3.$}>
        <TableCardContainer>
          <TableCardView
            imgSrc={tableCardImgSrc}
            leftEyebrow="Kohler"
            rightEyebrow="Shower Faucet"
            title="Forté Showerhead"
            status={{ text: "Active", type: "success" }}
            data={[]}
            to="/plan/1"
            interactiveFooter={{ kind: "carousel", title: "8 Variants", thumbnails }}
            imageFit="contain"
          />
        </TableCardContainer>
        <TableCardContainer>
          <TableCardView
            imgSrc={tableCardImgSrc}
            leftEyebrow="226"
            title="The Emerson Houston"
            badge="v23"
            data={data.slice(0, 4)}
            progress={72}
            onClick={() => setRowClicks((count) => count + 1)}
          />
        </TableCardContainer>
      </div>
      <dl css={Css.df.gap3.sm.p2.br8.bgColor(Tokens.SurfaceSubtle).$}>
        <div css={Css.df.gapPx(4).$}>
          <dt>Route:</dt>
          <dd data-testid="route">{pathname}</dd>
        </div>
        <div css={Css.df.gapPx(4).$}>
          <dt>Row clicks:</dt>
          <dd data-testid="rowClicks">{rowClicks}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Tabbing to the card's action rings the whole card, rather than just the action itself. */
export const CardFocused = newStory(() => <FocusStory />, { play: tabPlayFn(1) });

/** ...but tabbing on into a thumbnail rings only that thumbnail, i.e. the card doesn't double-ring. */
export const ThumbnailFocused = newStory(() => <FocusStory />, { play: tabPlayFn(2) });

/** A single interactive card, with few enough thumbnails that the carousel doesn't scroll. */
function FocusStory() {
  return (
    <TableCardContainer>
      <TableCardView
        imgSrc={tableCardImgSrc}
        leftEyebrow="Kohler"
        rightEyebrow="Shower Faucet"
        title="Forté Showerhead"
        data={[]}
        to="/plan/1"
        interactiveFooter={{
          kind: "carousel",
          title: "3 Variants",
          thumbnails: createTableCardThumbnails().slice(0, 3),
        }}
      />
    </TableCardContainer>
  );
}

/** Tabs `times` times from the top of the canvas, i.e. 1 lands on the card, 2 on its first thumbnail. */
function tabPlayFn(times: number): PlayFunction {
  return async () => {
    for (let i = 0; i < times; i++) {
      await userEvent.tab();
    }
  };
}
