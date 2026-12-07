import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { CountBadge } from "src/components/CountBadge";
import { Css, Palette } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/CountBadge",
  component: CountBadge,
} as Meta;

export function Examples() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Counts (over 100 uses the 18px size)",
          children: (
            <div css={Css.df.fdc.aifs.gap2.$}>
              <Row label="Single digit:" badge={<CountBadge count={5} />} />
              <Row label="Double digit:" badge={<CountBadge count={42} />} />
              <Row label="Three digits:" badge={<CountBadge count={99} />} />
              <Row label="Over 100:" badge={<CountBadge count={150} />} />
              <Row label="Large number:" badge={<CountBadge count={999} />} />
            </div>
          ),
        },
        {
          label: "Custom colors",
          children: (
            <div css={Css.df.fdc.aifs.gap2.$}>
              <Row label="Blue (default):" badge={<CountBadge count={5} />} />
              <Row label="Red:" badge={<CountBadge count={12} bgColor={Palette.Red600} />} />
              <Row label="Green:" badge={<CountBadge count={8} bgColor={Palette.Green600} />} />
              <Row label="Gray:" badge={<CountBadge count={99} bgColor={Palette.Gray700} />} />
              <Row label="Yellow:" badge={<CountBadge count={3} bgColor={Palette.Yellow600} />} />
            </div>
          ),
        },
        {
          label: "In context",
          children: (
            <div css={Css.df.fdc.aifs.gap2.$}>
              <Row label="Notifications" badge={<CountBadge count={7} />} />
              <Row label="Unread messages" badge={<CountBadge count={23} bgColor={Palette.Red600} />} />
              <Row label="Active filters" badge={<CountBadge count={4} />} />
              <Row label="Selected items" badge={<CountBadge count={156} bgColor={Palette.Green600} />} />
            </div>
          ),
        },
      ]}
    />
  );
}

function Row({ label, badge }: { label: string; badge: ReactNode }) {
  return (
    <div css={Css.df.aic.gap1.$}>
      <span>{label}</span>
      {badge}
    </div>
  );
}
