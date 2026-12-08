import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { ProposedValue } from "src/components/ProposedValue";
import { TableCardView } from "src/components/Table/components/TableCard";
import { Css } from "src/Css";
import { LabeledExamples, withRouter } from "src/utils/sb";
import {
  createTableCardData,
  createTableCardThumbnails,
  TableCardContainer,
  tableCardImgSrc,
} from "src/utils/sbComponents";

export default {
  title: "Components/Table/components/TableCard",
  component: TableCardView,
  decorators: [withRouter()],
} as Meta;

/** The card's content props, from a bare card up to every prop and a carousel footer. */
export function CardContentVariants() {
  const data = createTableCardData();
  const thumbnails = createTableCardThumbnails();
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Default",
          children: (
            <TableCardContainer>
              <TableCardView imgSrc={tableCardImgSrc} title="The Emerson Houston" data={data} />
            </TableCardContainer>
          ),
        },
        {
          label: "With eyebrow and badge",
          children: (
            <TableCardContainer>
              <TableCardView
                imgSrc={tableCardImgSrc}
                leftEyebrow="226"
                title="The Emerson Houston"
                badge="v23"
                data={data}
              />
            </TableCardContainer>
          ),
        },
        {
          label: "With badge tags",
          children: (
            <TableCardContainer>
              <TableCardView
                imgSrc={tableCardImgSrc}
                leftEyebrow="226"
                title="The Emerson Houston"
                badge="v23"
                badgeTags={[
                  { text: "New", type: "success" },
                  { text: "Info", icon: "infoCircle", iconOnly: true },
                ]}
                data={data}
              />
            </TableCardContainer>
          ),
        },
        {
          label: "With status",
          children: (
            <TableCardContainer>
              <TableCardView
                imgSrc={tableCardImgSrc}
                leftEyebrow="226"
                title="The Emerson Houston"
                badge="v23"
                status={{ text: "Draft", type: "neutral" }}
                data={data}
              />
            </TableCardContainer>
          ),
        },
        {
          label: "All props",
          children: (
            <TableCardContainer>
              <TableCardView
                imgSrc={tableCardImgSrc}
                leftEyebrow="226"
                title="The Emerson Houston"
                badge="v23"
                status={{ text: "Draft", type: "neutral" }}
                data={data}
                progress={72}
              />
            </TableCardContainer>
          ),
        },
        {
          label: "With progress and carousel",
          children: (
            <TableCardContainer>
              <TableCardView
                imgSrc={tableCardImgSrc}
                title="The Emerson Houston"
                leftEyebrow="226"
                badge="v23"
                status={{ text: "Draft", type: "neutral" }}
                data={data}
                progress={72}
                height={480}
                interactiveFooter={{ kind: "carousel", title: "3 Elevations", thumbnails: thumbnails.slice(0, 3) }}
              />
            </TableCardContainer>
          ),
        },
      ]}
    />
  );
}

export function LongTitle() {
  const data = createTableCardData();
  return (
    <TableCardContainer>
      <TableCardView
        imgSrc={tableCardImgSrc}
        leftEyebrow="226"
        title="This is a long title example (it can go even longer)"
        badge="v23"
        status={{ text: "Draft", type: "neutral" }}
        data={data}
        progress={72}
      />
    </TableCardContainer>
  );
}

export function WithCarousel() {
  return (
    <TableCardContainer>
      <TableCardView
        imgSrc={tableCardImgSrc}
        title="Forté Showerhead - Polished Chrome"
        leftEyebrow="Kohler"
        rightEyebrow="Shower Faucet"
        status={{ text: "Active", type: "success" }}
        data={[]}
        interactiveFooter={{ kind: "carousel", title: "8 Variants", thumbnails: createTableCardThumbnails() }}
      />
    </TableCardContainer>
  );
}

export function WithContainImageFit() {
  return (
    <TableCardContainer>
      <TableCardView
        imgSrc={tableCardImgSrc}
        title="Forté Showerhead - Polished Chrome"
        leftEyebrow="Kohler"
        rightEyebrow="Shower Faucet"
        status={{ text: "Active", type: "success" }}
        data={[]}
        imageFit="contain"
        interactiveFooter={{ kind: "carousel", title: "8 Variants", thumbnails: createTableCardThumbnails() }}
      />
    </TableCardContainer>
  );
}

export function AiStyling() {
  return (
    <div css={Css.df.gap3.$}>
      <TableCardContainer>
        <TableCardView
          imgSrc={tableCardImgSrc}
          leftEyebrow="002"
          title="H1 - A - Janes Cottage"
          data={createElevationData()}
          progress={72}
        />
      </TableCardContainer>
      <TableCardContainer>
        <TableCardView
          imgSrc={tableCardImgSrc}
          leftEyebrow="002"
          title={{ original: "E1 - C - Craftsman", proposed: "E1 - C - Spanish" }}
          data={createElevationData({
            height: <ProposedValue original="20" proposed="25 ft" />,
            sqft: <ProposedValue original="3500 - 4500" proposed="4000 - 5000" />,
          })}
          progress={69}
          aiMode
        />
      </TableCardContainer>
      <TableCardContainer>
        <TableCardView
          imgSrc={tableCardImgSrc}
          leftEyebrow={{ proposed: "002" }}
          title={{ proposed: "I1 - B - Spanish" }}
          data={createElevationData({ allProposed: true })}
          progress={41}
          aiMode
        />
      </TableCardContainer>
    </div>
  );
}

/**
 * The elevation blocks from the AI frame. `height` / `sqft` override one value so a card can show a move;
 * `allProposed` marks every value, for a plan the AI put forward whole.
 */
function createElevationData(opts: { height?: ReactNode; sqft?: ReactNode; allProposed?: boolean } = {}) {
  const { height = "25 ft", sqft = "3500 - 4500", allProposed = false } = opts;
  const blocks = [
    { label: "Sqft", value: sqft },
    { label: "Height", value: height },
    { label: "Depth", value: "68 ft" },
    { label: "Width", value: "65 ft" },
  ];
  return allProposed ? blocks.map((b) => ({ ...b, value: <ProposedValue proposed={String(b.value)} /> })) : blocks;
}
