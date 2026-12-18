import type { Meta } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { Button } from "src/components/Button";
import { ButtonModal } from "src/components/ButtonModal";
import { DeprecatedChip } from "src/components/DeprecatedChip";
import { Css } from "src/Css";
import { MenuSelectField } from "src/inputs/MenuSelectField/MenuSelectField";
import { groupByOptions } from "src/inputs/MenuSelectField/storyHelpers";
import { noop } from "src/utils/helpers";
import { newStory, withDimensions, withRouter } from "src/utils/sb";
import { waitFor, within } from "storybook/test";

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
            <DeprecatedChip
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

/** A select's menu opens above the popover that contains the field. */
export const WithMenuSelectField = newStory(
  () => (
    <div css={Css.p2.$}>
      <ButtonModal
        storybookDefaultOpen
        title="Modal Title"
        content={<SelectFieldsContent />}
        trigger={{ label: "Button Modal trigger" }}
      />
    </div>
  ),
  {
    play: async () => {
      // The popover is portaled outside the story canvas.
      const body = within(document.body);
      await waitFor(() => body.getByTestId("groupBy"));
      body.getByTestId("groupBy").click();
    },
  },
);

function SelectFieldsContent() {
  const [groupBy, setGroupBy] = useState<string | undefined>();
  const [thenBy, setThenBy] = useState<string | undefined>();
  return (
    <div css={Css.df.fdc.gap3.wPx(400).$}>
      <MenuSelectField label="Group by" options={groupByOptions()} value={groupBy} onSelect={setGroupBy} />
      <MenuSelectField label="Then by" options={groupByOptions()} value={thenBy} onSelect={setThenBy} />
      <div css={Css.df.jcfe.gap1.$}>
        <Button label="Cancel" variant="tertiary" onClick={noop} />
        <Button label="Save" onClick={noop} />
      </div>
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
