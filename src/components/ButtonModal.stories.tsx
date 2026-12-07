import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { ButtonModal } from "src/components/ButtonModal";
import { Chip } from "src/components/Chip";
import { Css } from "src/Css";
import { withDimensions, withRouter } from "src/utils/sb";

export default {
  title: "Components/ButtonModal",
  component: ButtonModal,
  decorators: [withRouter(), withDimensions()],
} as Meta;

export function TitleVariants() {
  return (
    <div css={Css.df.gapPx(480).p2.$}>
      <LabeledTrigger label="With title">
        <ButtonModal
          storybookDefaultOpen
          title={"Modal Title"}
          content={longContent}
          trigger={{ label: "Button Modal trigger" }}
        />
      </LabeledTrigger>
      <LabeledTrigger label="Without title">
        <ButtonModal storybookDefaultOpen content={longContent} trigger={{ label: "Button Modal trigger" }} />
      </LabeledTrigger>
    </div>
  );
}

export function TriggerAndContentVariants() {
  return (
    <div css={Css.dg.gtc("repeat(2, 480px)").gap("360px 40px").p2.$}>
      <LabeledTrigger label="Text variant, hidden end adornment">
        <ButtonModal
          storybookDefaultOpen
          content={longContent}
          trigger={{ label: "Button Modal trigger" }}
          variant="text"
          hideEndAdornment
        />
      </LabeledTrigger>
      <LabeledTrigger label="Active border">
        <ButtonModal
          storybookDefaultOpen
          title={"Modal Title"}
          content={shortContent}
          trigger={{ label: "Button Modal trigger" }}
          hideEndAdornment
          showActiveBorder
        />
      </LabeledTrigger>
      <LabeledTrigger label="Chip with tooltip content">
        <ButtonModal
          storybookDefaultOpen
          title={"Modal Title"}
          content={
            <Chip
              text="Chip text content, hover me"
              title={<p css={Css.tac.$}>Obiligation document must besigned and all templates set to active</p>}
            />
          }
          trigger={{ label: "Button Modal trigger" }}
        />
      </LabeledTrigger>
    </div>
  );
}

function LabeledTrigger({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div css={Css.df.fdc.gap1.aifs.$}>
      <span css={Css.xs.gray600.$}>{label}</span>
      {children}
    </div>
  );
}

const longContent =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam ipsum purus, bibendum sit amet vulputate eget, porta semper ligula. Donec bibendum vulputate erat, ac fringilla mi finibus nec. Donec ac dolor sed dolor porttitor blandit vel vel purus. Fusce vel malesuada ligula. Nam quis vehicula ante, eu finibus est. Proin ullamcorper fermentum orci, quis finibus massa. Nunc lobortis, massa ut rutrum ultrices, metus metus finibus ex, sit amet facilisis neque enim sed neque. Quisque accumsan metus vel maximus consequat. Suspendisse lacinia tellus a libero volutpat maximus.";

const shortContent =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam ipsum purus, bibendum sit amet vulputate eget, porta semper ligula.";
