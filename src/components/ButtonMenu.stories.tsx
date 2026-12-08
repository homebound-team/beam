import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { ButtonMenu, type MenuItem } from "src/components/ButtonMenu";
import { ContrastScope } from "src/components/ContrastScope";
import { Css } from "src/Css";
import { withDimensions, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Components/ButtonMenu",
  component: ButtonMenu,
  decorators: [withRouter(), withDimensions()],
} as Meta;

export function MenuOpen() {
  const menuItems: MenuItem[] = [
    { label: "Page action", onClick: action("Test item clicked") },
    { label: "Internal Link", onClick: "/fakeRoute" },
    { label: "External Link - Homebound.com", onClick: "https://www.homebound.com" },
  ];

  return (
    <div css={Css.df.fdc.$}>
      <h2 css={Css.lg.$}>Default - Anchored left</h2>
      <ButtonMenu
        trigger={{ label: "Menu trigger" }}
        items={menuItems}
        persistentItems={[
          { label: "Persistent Action", onClick: action("Persistent action clicked") },
          { label: "Destructive Action", onClick: action("Destructive Action Clicked"), destructive: true },
        ]}
        defaultOpen
      />

      <div css={Css.mtPx(250).$}>
        <h2 css={Css.lg.$}>Anchored right</h2>
        <div css={Css.mlPx(200).$}>
          <ButtonMenu
            trigger={{ label: "Menu trigger" }}
            items={menuItems}
            persistentItems={[
              { label: "Persistent Action", onClick: action("Persistent action clicked") },
              { label: "Destructive Action", onClick: action("Destructive Action Clicked"), destructive: true },
            ]}
            defaultOpen
            placement="right"
          />
        </div>
      </div>
    </div>
  );
}

/** Trigger styles with the menu open, plus a disabled trigger. */
export function TriggerVariants() {
  const persistentItems: MenuItem[] = [{ label: "Persistent Action", onClick: action("Persistent action clicked") }];
  return (
    <div css={Css.df.gapPx(48).$}>
      <TriggerExample label="Icon">
        <ButtonMenu
          trigger={{ icon: "infoCircle" }}
          defaultOpen
          items={createMenuItems()}
          persistentItems={persistentItems}
        />
      </TriggerExample>
      <TriggerExample label="Icon, active border">
        <ButtonMenu
          trigger={{ icon: "infoCircle" }}
          defaultOpen
          items={createMenuItems()}
          persistentItems={persistentItems}
          showActiveBorder
        />
      </TriggerExample>
      <TriggerExample label="Avatar">
        <ButtonMenu
          trigger={{ src: "tony-stark.jpg", name: "Tony Stark" }}
          defaultOpen
          items={createMenuItems()}
          persistentItems={persistentItems}
        />
      </TriggerExample>
      <TriggerExample label="Avatar, active border">
        <ButtonMenu
          trigger={{ src: "tony-stark.jpg", name: "Tony Stark" }}
          defaultOpen
          items={createMenuItems()}
          persistentItems={persistentItems}
          showActiveBorder
        />
      </TriggerExample>
      <TriggerExample label="Disabled">
        <ButtonMenu
          trigger={{ label: "Menu trigger" }}
          items={createMenuItems()}
          persistentItems={persistentItems}
          disabled="Disabled reason"
        />
      </TriggerExample>
    </div>
  );
}

export function WithSearchListItems() {
  const menuItems: MenuItem[] = [
    { label: "Austin", onClick: action("Austin") },
    { label: "Santa Rosa", onClick: action("Santa Rosa") },
    { label: "Houston", onClick: action("Houston") },
    { label: "Driftwood", onClick: action("Driftwood") },
  ];

  return (
    <ButtonMenu
      defaultOpen
      trigger={{ label: "Select a cohort" }}
      items={menuItems}
      searchable
      persistentItems={[{ label: "Persistent Action", onClick: action("Persistent action clicked") }]}
    />
  );
}

export function NavLinkButtonMenu() {
  const menuItems: MenuItem[] = [
    { label: "Page action", onClick: action("Test item clicked") },
    { label: "Internal Link", onClick: "/fakeRoute" },
    { label: "External Link - Homebound.com", onClick: "https://www.homebound.com" },
  ];

  return (
    <ContrastScope>
      <div css={Css.mlPx(200).p2.bgGray800.white.$}>
        <h2 css={Css.lg.$}>Nav Link Button Menu</h2>
        <ButtonMenu
          trigger={{ navLabel: "Menu trigger", variant: "global" }}
          items={menuItems}
          persistentItems={[
            { label: "Persistent Action", onClick: action("Persistent action clicked") },
            { label: "Destructive Action", onClick: action("Destructive Action Clicked"), destructive: true },
          ]}
          defaultOpen
        />
      </div>
    </ContrastScope>
  );
}

export function AiMenuItems() {
  const menuItems: MenuItem[] = [
    { label: "Accept Changes", onClick: action("Accept Changes"), ai: true },
    { label: "Ignore Change", onClick: action("Ignore Change"), ai: true },
    { label: "View Import Source", onClick: action("View Import Source"), ai: true },
    { label: "Remove Room", onClick: action("Remove Room"), icon: "trash" },
  ];

  return <ButtonMenu trigger={{ label: "Menu trigger" }} items={menuItems} defaultOpen />;
}

export function CycleTracking() {
  return (
    <div css={Css.df.gapPx(48).$}>
      <ButtonMenu
        defaultOpen
        trigger={{ label: "Plan Cycle · Not Started", colorScheme: "neutral" }}
        header={createCycleHeader({ title: "Plan Cycle" })}
        items={[{ label: "Start", onClick: action("Start") }]}
      />
      <ButtonMenu
        defaultOpen
        trigger={{ label: "Plan Cycle · In Progress", colorScheme: "info" }}
        header={createCycleHeader({ title: "Plan Cycle", meta: "Running: 9d", details: "Started Sep 5, 2026" })}
        items={[
          {
            label: "Mark Complete",
            onClick: action("Mark Complete"),
            description: "Records today as the completion date",
          },
          {
            label: "Reset Cycle",
            onClick: action("Reset Cycle"),
            description: "Permanently deletes all timestamps",
            destructive: true,
          },
        ]}
      />
      <ButtonMenu
        defaultOpen
        trigger={{ label: "Plan Cycle · Complete", colorScheme: "success" }}
        header={createCycleHeader({
          title: "Plan Cycle",
          meta: "2 Weeks, 4 days",
          details: (
            <>
              Started August 26, 2026
              <br />
              Completed Sep 14, 2026
            </>
          ),
        })}
        items={[
          { label: "Reopen", onClick: action("Reopen"), description: "Resumes tracking from original start date." },
          {
            label: "Reset Cycle",
            onClick: action("Reset Cycle"),
            description: "Permanently deletes all timestamps",
            destructive: true,
          },
        ]}
      />
    </div>
  );
}

function createCycleHeader({ title, meta, details }: { title: string; meta?: string; details?: ReactNode }) {
  return (
    <div css={Css.df.fdc.gapPx(4).$}>
      <div css={Css.df.aic.gap1.$}>
        <span css={Css.xsSb.$}>{title}</span>
        {meta && <span css={Css.xs2.$}>{meta}</span>}
      </div>
      {details && <div css={Css.xs2.$}>{details}</div>}
    </div>
  );
}

function TriggerExample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div css={Css.df.fdc.gap1.$}>
      <span css={Css.xs.gray600.$}>{label}</span>
      {children}
    </div>
  );
}

function createMenuItems(): MenuItem[] {
  return [
    { label: "Page action", onClick: action("Test item clicked") },
    { label: "Internal Link", onClick: "/fakeRoute" },
    { label: "External Link - Homebound.com", onClick: "https://www.homebound.com" },
  ];
}
