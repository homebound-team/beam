import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import type { AppNavItem } from "src/components/AppNav/appNavTypes";
import { Avatar } from "src/components/Avatar/Avatar";
import { ContrastScope } from "src/components/ContrastScope";
import { PreventBrowserScroll } from "src/components/Layout/PreventBrowserScroll";
import { SideNav, type SideNavProps } from "src/components/SideNav/SideNav";
import { Css, Tokens } from "src/Css";
import { SideNavLayout } from "src/layouts/SideNavLayout/SideNavLayout";
import { SideNavLayoutProvider, useSideNavLayoutContext } from "src/layouts/SideNavLayout/SideNavLayoutContext";
import { withBeamDecorator, withDimensions, withRouter, zeroTo } from "src/utils/sb";
import { SideNavBrand } from "src/utils/sbComponents";

export default {
  title: "Components/SideNav/SideNav",
  component: SideNav,
  decorators: [withBeamDecorator, withDimensions(), withRouter()],
  parameters: { layout: "fullscreen" },
} as Meta;

export function ChromeVariants() {
  return (
    <SideNavLayoutProvider defaultNavState="expanded">
      <RailExamples
        examples={[
          {
            label: "Top, items, and footer",
            nav: { top: <SideNavBrand />, items: createItems(), footer: <Footer /> },
          },
          { label: "Without top", nav: { items: createItems(), footer: <Footer /> } },
          { label: "Without footer", nav: { top: <SideNavBrand />, items: createItems() } },
        ]}
      />
    </SideNavLayoutProvider>
  );
}

export function Groups() {
  return (
    <SideNavLayoutProvider defaultNavState="expanded">
      <RailExamples
        examples={[
          {
            label: "Sections",
            nav: { top: <SideNavBrand />, items: createGroupedItems(), footer: <Footer /> },
          },
          {
            label: "Collapsible groups",
            nav: { top: <SideNavBrand />, items: createCollapsibleItems(), footer: <Footer /> },
          },
          {
            label: "Collapsible groups, contrast",
            nav: { top: <SideNavBrand />, items: createCollapsibleItems(), footer: <Footer /> },
            contrast: true,
          },
        ]}
      />
    </SideNavLayoutProvider>
  );
}

export function ContrastNav() {
  // The layout owns the rail chrome (bg / border / toggle), so the ContrastScope must wrap the
  // rail itself, not just the sideNav content. SideNavLayout's `contrastRail` prop does that
  // internally — chrome + content all resolve under contrast tokens.
  return (
    <Shell>
      <SideNavLayout contrastRail sideNav={{ top: <SideNavBrand />, items: createGroupedItems(), footer: <Footer /> }}>
        <PageContent />
      </SideNavLayout>
    </Shell>
  );
}

/** Collapsed rail keeps icon-only items, top, and footer instead of hiding them. */
export function ShowContentWhenCollapsed() {
  return (
    <Shell>
      <SideNavLayoutProvider defaultNavState="collapse">
        <SideNavLayout
          sideNav={{
            top: <SideNavBrand />,
            items: createItems(),
            footer: <CollapsedFooter />,
            showContentWhenCollapsed: true,
          }}
        >
          <PageContent />
        </SideNavLayout>
      </SideNavLayoutProvider>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <PreventBrowserScroll>
      <div css={Css.df.oh.h100.$}>{children}</div>
    </PreventBrowserScroll>
  );
}

function Footer() {
  return (
    <div css={Css.df.aic.gap2.$}>
      <Avatar src={undefined} name="Jane Smith" size="sm" />
      <div>
        <div css={Css.smSb.color(Tokens.OnSurface).$}>Jane Smith</div>
        <div css={Css.xs.color(Tokens.OnSurfaceMuted).$}>Admin</div>
      </div>
    </div>
  );
}

function CollapsedFooter() {
  const { navState } = useSideNavLayoutContext();
  return (
    <div css={Css.df.aic.gap2.$}>
      <Avatar src={undefined} name="Jane Smith" size="sm" />
      {navState !== "collapse" && (
        <div>
          <div css={Css.smSb.color(Tokens.OnSurface).$}>Jane Smith</div>
          <div css={Css.xs.color(Tokens.OnSurfaceMuted).$}>Admin</div>
        </div>
      )}
    </div>
  );
}

function PageContent() {
  return (
    <div css={Css.px3.$}>
      <h1 css={Css.xl.mb3.$}>Page Content</h1>
      {zeroTo(15).map((i) => (
        <p key={i} css={Css.mb3.$}>
          Lorem ipsum dolor sit amet. Section {i + 1}.
        </p>
      ))}
    </div>
  );
}

type RailExample = { label: string; nav: SideNavProps; contrast?: boolean };

/** Renders each `SideNav` standalone in a fixed-size rail, since `SideNavLayout` pins to the viewport. */
function RailExamples({ examples }: { examples: RailExample[] }) {
  return (
    <div css={Css.df.gap3.p3.$}>
      {examples.map(({ label, nav, contrast }) => {
        const rail = (
          <div
            css={
              Css.df.fdc
                .bgColor(Tokens.Surface)
                .color(Tokens.OnSurface)
                .ba.bc(Tokens.SurfaceSeparator)
                .pt2.oh.wPx(260)
                .hPx(560).$
            }
          >
            <SideNav {...nav} />
          </div>
        );
        return (
          <div key={label} css={Css.df.fdc.gap1.$}>
            <span css={Css.xs.gray600.$}>{label}</span>
            {contrast ? <ContrastScope>{rail}</ContrastScope> : rail}
          </div>
        );
      })}
    </div>
  );
}

function createItems(): AppNavItem[] {
  return [
    { label: "Dashboard", icon: "columns", onClick: "/", active: true },
    { label: "Projects", icon: "search", onClick: "/projects" },
    { label: "Documents", icon: "comment", onClick: "/docs" },
  ];
}

function createGroupedItems(): AppNavItem[] {
  return [
    {
      section: true,
      label: "Main",
      items: [
        { label: "Dashboard", icon: "columns", onClick: "/", active: true },
        { label: "Projects", icon: "search", onClick: "/projects" },
      ],
    },
    {
      section: true,
      label: "Workspace",
      items: [
        { label: "Members", icon: "comment", onClick: "/members" },
        { label: "Settings", icon: "pencil", onClick: "/settings" },
      ],
    },
  ];
}

function createCollapsibleItems(): AppNavItem[] {
  return [
    { label: "Dashboard", onClick: "/" },
    { label: "Schedule", onClick: "/schedule" },
    {
      label: "Budgets",
      items: [
        { label: "Metrics", onClick: "/budgets/metrics" },
        { label: "Budget", onClick: "/budgets/budget", active: true },
        { label: "POs", onClick: "/budgets/pos" },
        { label: "Change Events", onClick: "/budgets/change-events" },
        { label: "Expenses", onClick: "/budgets/expenses" },
        { label: "Estimates", onClick: "/budgets/estimates" },
        { label: "Client Contracts", onClick: "/budgets/client-contracts" },
        { label: "Client Invoices", onClick: "/budgets/client-invoices" },
      ],
    },
    { label: "Scope", onClick: "/scope" },
    { label: "Lot Summary", onClick: "/lot-summary" },
    { label: "Documents", onClick: "/documents" },
    {
      label: "Homeowner",
      items: [
        { label: "Profile", onClick: "/homeowner/profile" },
        { label: "Communications", onClick: "/homeowner/communications" },
      ],
    },
  ];
}
