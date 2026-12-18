import type { Meta } from "@storybook/react-vite";
import type { JSX } from "react";
import { Carousel } from "src/components/Carousel";
import { DeprecatedChip } from "src/components/DeprecatedChip";
import { Css, Tokens } from "src/Css";
import { LabeledExamples, withRouter } from "src/utils/sb";

export default {
  title: "Components/Carousel",
  component: Carousel,
  decorators: [withRouter()],
} as Meta;

export function Default() {
  const swatches = createSwatches();
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Overflowing",
          children: (
            <Container>
              <Carousel>
                {swatches.map((color) => (
                  <Swatch key={color} color={color} />
                ))}
              </Carousel>
            </Container>
          ),
        },
        {
          label: "Without overflow",
          children: (
            <Container>
              <Carousel>
                {swatches.slice(0, 3).map((color) => (
                  <Swatch key={color} color={color} />
                ))}
              </Carousel>
            </Container>
          ),
        },
      ]}
    />
  );
}

/** The strip takes any children, large or small. */
export function Children() {
  const swatches = createSwatches();
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Larger items",
          children: (
            <Container width={800}>
              <Carousel gap={16}>
                {swatches.map((color) => (
                  <div key={color} css={Css.hPx(96).wPx(140).br8.df.aic.jcc.sm.$} style={{ backgroundColor: color }}>
                    {color}
                  </div>
                ))}
              </Carousel>
            </Container>
          ),
        },
        {
          label: "Chips",
          children: (
            <Container>
              <Carousel gap={4}>
                {["Kohler", "Moen", "Delta", "Grohe", "Hansgrohe", "Brizo", "Pfister", "American Standard"].map(
                  (brand) => (
                    <DeprecatedChip key={brand} text={brand} />
                  ),
                )}
              </Carousel>
            </Container>
          ),
        },
      ]}
    />
  );
}

/**
 * `chevronInc` sizes the icon, and its button and the strip's fade follow from it. The edge fade masks the
 * items themselves, so it works on any background.
 */
export function ChevronsAndBackgrounds() {
  const swatches = createSwatches();
  return (
    <LabeledExamples
      direction="column"
      examples={[
        ...[3, 4, 5].map((inc) => ({
          label: `chevronInc=${inc}`,
          children: (
            <Container>
              <Carousel chevronInc={inc}>
                {swatches.map((color) => (
                  <Swatch key={color} color={color} />
                ))}
              </Carousel>
            </Container>
          ),
        })),
        ...[Tokens.SurfaceRaised, Tokens.SurfaceSubtle, Tokens.SurfaceRaisedHover].map((token) => ({
          label: `Background ${token}`,
          children: (
            <div css={Css.wPx(330).p2.br12.bgColor(token).ba.bc(Tokens.FieldBorderDefault).$}>
              <Carousel>
                {swatches.map((color) => (
                  <Swatch key={color} color={color} />
                ))}
              </Carousel>
            </div>
          ),
        })),
      ]}
    />
  );
}

function Container({ children, width = 330 }: { children: JSX.Element; width?: number }) {
  return (
    <div css={{ ...Css.p2.br12.bgColor(Tokens.SurfaceRaised).ba.bc(Tokens.FieldBorderDefault).$, ...Css.wPx(width).$ }}>
      {children}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <div css={Css.sqPx(32).br8.ba.bcGray300.$} style={{ backgroundColor: color }} />;
}

function createSwatches() {
  return ["#c0c0c0", "#8c7853", "#b87333", "#d4af37", "#e5e4e2", "#ffffff", "#2f2f2f", "#1c1c1c", "#a8a9ad", "#6e7f80"];
}
