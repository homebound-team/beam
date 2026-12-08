import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { Css } from "src/Css";
import { withBeamDecorator, zeroTo } from "src/utils/sb";
import { SidePanel } from "./SidePanel";

export default {
  title: "Playground/SidePanel",
  component: SidePanel,
  decorators: [withBeamDecorator],
  parameters: { chromatic: { disableSnapshot: true } },
} satisfies Meta;

export function WithScrollingContent() {
  return (
    <PanelShell>
      <SidePanel
        title="Towel / Robe Hook"
        primaryAction={{ label: "Accept", icon: "check", onClick: () => {} }}
        secondaryAction={{ label: "Reject", icon: "x", onClick: () => {} }}
        content={
          <div css={Css.p3.df.fdc.gap3.$}>
            {zeroTo(20).map((i) => (
              <Field key={i} label={`Field ${i + 1}`} value={`Value for field ${i + 1}`} />
            ))}
          </div>
        }
      />
    </PanelShell>
  );
}

function PanelShell({ children }: { children: ReactNode }) {
  return (
    <div css={Css.df.aic.jcc.hPx(700).$}>
      <div css={Css.wPx(450).hPx(650).ba.bcGray200.br4.oh.$}>{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div css={Css.xs.gray500.mb1.$}>{label}</div>
      <div css={Css.sm.$}>{value}</div>
    </div>
  );
}
