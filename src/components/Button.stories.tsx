import type { Meta } from "@storybook/react-vite";
import { capitalCase } from "change-case";
import { Button, type ButtonSize, type ButtonVariant, ContrastScope } from "src";
import { Css } from "src/Css";
import { LabeledExamples, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Components/Button",
  component: Button,
  decorators: [withRouter()],
} as Meta;

const sizes: ButtonSize[] = ["sm", "md", "lg"];
const variants: ButtonVariant[] = [
  "ai",
  "primary",
  "secondary",
  "tertiary",
  "quaternary",
  "secondaryBlack",
  "danger",
  "tertiaryDanger",
  "textSecondary",
];

/** Compact row for `Css.setVar` / token demos (primary uses `--b-primary`). */
function TrussTokenSampleButtons() {
  return (
    <div css={Css.dg.gtc("repeat(2, max-content)").gap2.aic.$}>
      <Button variant="primary" size="md" label="Primary" onClick={action("Clicked")} />
      <Button variant="secondary" size="md" label="Secondary" onClick={action("Clicked")} />
    </div>
  );
}

export function ButtonVariations({ contrast = false }: { contrast?: boolean }) {
  return (
    <ContrastScope contrast={contrast}>
      <div css={Css.dg.gtc("repeat(5, max-content)").jifs.gap("8px 16px").$}>
        {variants.map((variant, idx) => {
          const variantName = capitalCase(variant);
          return (
            <div key={variantName} css={Css.display("contents").$}>
              <h2 css={Css.xl.gc("1/6").if(idx !== 0).mt3.$}>{variantName}</h2>
              {sizes.map((size) => (
                <div key={size} css={Css.display("contents").$}>
                  <Button size={size} variant={variant} label={`${variantName} button`} onClick={action("Clicked")} />
                  <Button size={size} variant={variant} disabled label="Disabled" onClick={action("Clicked")} />
                  <Button size={size} variant={variant} active label="Pressed" onClick={action("Clicked")} />
                  <Button
                    size={size}
                    variant={variant}
                    icon="plus"
                    label={`${variantName} button`}
                    onClick={action("Clicked")}
                  />
                  <Button
                    size={size}
                    variant={variant}
                    disabled
                    icon="plus"
                    label="Disabled"
                    onClick={action("Clicked")}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <div css={Css.mt3.$}>
        <h2 css={Css.xl.$}>Text</h2>
        <div css={Css.my1.dg.gtc("repeat(2, max-content)").jifs.gap("8px 16px").$}>
          <Button variant="text" label="Text Button" onClick={action("Clicked")} />
          <Button variant="text" disabled label="Disabled" onClick={action("Clicked")} />
          <Button icon="plus" variant="text" label="Text Button" onClick={action("Clicked")} />
          <Button icon="plus" variant="text" disabled label="Disabled" onClick={action("Clicked")} />
        </div>
        <p css={Css.mb1.xs.$}>
          Example of a <Button variant="text" label="Text Button" onClick={action("Clicked")} /> placed inheriting "xs"
          font size.
        </p>
        <p css={Css.lg.$}>
          Example of a <Button variant="text" label="Text Button" onClick={action("Clicked")} /> placed inheriting "lg"
          font size.
        </p>
      </div>

      {!contrast && (
        <div css={Css.mt3.$}>
          <LinkAndTooltip />
        </div>
      )}
    </ContrastScope>
  );
}

export function ContrastVariations() {
  return <ButtonVariations contrast={true} />;
}
ContrastVariations.globals = { backgrounds: { value: "dark" } };

export function ColorSchemes() {
  return (
    <div css={Css.df.fdc.gap3.$}>
      {(["neutral", "info", "success"] as const).map((colorScheme) => (
        <div key={colorScheme}>
          <h2 css={Css.xl.mb1.$}>{colorScheme}</h2>
          <div css={Css.df.gap2.aic.$}>
            <Button
              variant="secondary"
              colorScheme={colorScheme}
              label={`${colorScheme} button`}
              onClick={action("Clicked")}
            />
            <Button
              variant="secondary"
              colorScheme={colorScheme}
              disabled
              label="Disabled"
              onClick={action("Clicked")}
            />
            <Button variant="secondary" colorScheme={colorScheme} active label="Pressed" onClick={action("Clicked")} />
          </div>
        </div>
      ))}
    </div>
  );
}

function LinkAndTooltip() {
  return (
    <LabeledExamples
      direction="column"
      gap={4}
      examples={[
        {
          label: "Links",
          children: (
            <div>
              <div css={Css.dg.gtc("repeat(5, max-content)").jifs.gap("8px 16px").$}>
                {variants.map((variant, idx) => {
                  const variantName = variant.charAt(0).toUpperCase() + variant.slice(1);
                  return (
                    <div key={variantName} css={Css.display("contents").$}>
                      <h2 css={Css.xl.gc("1/6").if(idx !== 0).mt3.$}>{variantName}</h2>
                      <Button variant={variant} onClick="/fakePath" label="Relative URL link" />
                      <Button variant={variant} onClick="/" label="Relative URL - Open in New Tab" openInNew />
                      <Button variant={variant} onClick="https://www.homebound.com" label="Absolute URL link" />
                      <Button variant={variant} onClick="tony-stark.jpg" label="Download link" download />
                      <Button variant={variant} icon="plus" onClick="/fakePath" label="Disabled link" disabled />
                    </div>
                  );
                })}
              </div>
            </div>
          ),
        },
        {
          label: "Tooltips",
          children: (
            <div css={Css.dg.fdc.gap2.jcfs.$}>
              <div>
                <h2>Tooltip provided via 'disabled' property</h2>
                <Button
                  disabled={
                    <div>
                      You <b>cannot</b> currently perform this operation because of:
                      <ul>
                        <li>reason one</li>
                        <li>reason two</li>
                      </ul>
                    </div>
                  }
                  label="Upload"
                  onClick={action("Clicked")}
                />
              </div>
              <div>
                <h2>Tooltip provided via 'tooltip' property</h2>
                <Button tooltip="Create a new entity" label="Add new" onClick={action("Clicked")} />
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
