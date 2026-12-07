import type { Meta } from "@storybook/react-vite";
import { Fragment, useState } from "react";
import { Route, Routes, useLocation, useParams } from "react-router";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "src/components/Button";
import { type RouteTabWithContent, TabContent, Tabs, TabsWithContent, type TabWithContent } from "src/components/Tabs";
import { Css } from "src/Css";
import { LabeledExamples, withBeamDecorator, withRouter } from "src/utils/sb";
import { Icon } from "./Icon";
import { getTabStyles } from "./Tabs";
import { type TabValue, TestTabContent, testTabs } from "./testData";

export default {
  title: "Components/Tabs",
  component: TabsWithContent,

  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36087%3A106217",
    },
  },

  decorators: [withRouter("/ce:2", "/:ceId/*"), withBeamDecorator],
} as Meta;

export function TabBaseStates() {
  const styles = getTabStyles();
  return (
    <div css={Css.df.gap5.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h2>
          Rendered as <pre css={Css.dib.$}>&lt;Button /&gt;</pre>
        </h2>
        <div css={{ ...styles.baseStyles, ...styles.activeStyles }}>{getChildren("active")}</div>
        <div css={{ ...styles.baseStyles, ...styles.focusRingStyles }}>{getChildren("focus ring")}</div>
        <div css={styles.baseStyles}>{getChildren("default")}</div>
        <div css={{ ...styles.baseStyles, ...styles.disabledStyles }}>{getChildren("disabled")}</div>
        <div css={{ ...styles.baseStyles, ...styles.hoverStyles }}>{getChildren("hovered")}</div>
        <div css={{ ...styles.baseStyles, ...styles.activeHoverStyles }}>{getChildren("active hover")}</div>
        <div css={{ ...styles.baseStyles, ...styles.aiStyles }}>{getChildren("ai mode")}</div>
        <div css={{ ...styles.baseStyles, ...styles.activeStyles, ...styles.activeAiStyles }}>
          {getChildren("active ai mode")}
        </div>
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h2>
          Rendered as <pre css={Css.dib.$}>&lt;a /&gt;</pre>
        </h2>
        <div css={{ ...styles.baseStyles, ...styles.activeStyles }}>{getChildren("active")}</div>
        <div css={{ ...styles.baseStyles, ...styles.focusRingStyles }}>{getChildren("focus ring")}</div>
        <div css={styles.baseStyles}>{getChildren("default")}</div>
        <div css={{ ...styles.baseStyles, ...styles.disabledStyles }}>{getChildren("disabled")}</div>
        <div css={{ ...styles.baseStyles, ...styles.hoverStyles }}>{getChildren("hovered")}</div>
        <div css={{ ...styles.baseStyles, ...styles.activeHoverStyles }}>{getChildren("active hover")}</div>
      </div>
    </div>
  );
}

export function TabsVariants() {
  const [tab, setTab] = useState<TabValue>("tab1");
  const tabsWithIconsAndContent = createTabsWithIconsAndContent();
  const redCircle = <div css={Css.br8.bgRed400.sqPx(16).$} />;
  const greenCircle = <div css={Css.br8.bgGreen400.sqPx(16).$} />;
  const tabsWithAdornment: TabWithContent<TabValue>[] = [
    { name: "Tab 1", value: "tab1", endAdornment: redCircle, render: () => <TestTabContent content="Tab 1 Content" /> },
    {
      name: "Tab 2",
      value: "tab2",
      endAdornment: greenCircle,
      render: () => <TestTabContent content="Tab 2 Content" />,
    },
  ];
  return (
    <LabeledExamples
      direction="column"
      gap={5}
      examples={[
        {
          label: "Just names",
          children: <TabsWithContent tabs={testTabs} onChange={setTab} selected={tab} ariaLabel="Sample Tabs" />,
        },
        {
          label: "Icons and content margin",
          children: (
            <TabsWithContent
              tabs={tabsWithIconsAndContent}
              onChange={setTab}
              selected={tab}
              contentXss={Css.m3.$}
              omitTopSpacing
            />
          ),
        },
        {
          label: "End adornment",
          children: (
            <TabsWithContent
              tabs={tabsWithAdornment}
              onChange={setTab}
              selected={tab}
              contentXss={Css.m3.$}
              omitTopSpacing
            />
          ),
        },
        {
          label: "Bottom border",
          children: (
            <div>
              <Tabs tabs={tabsWithIconsAndContent} onChange={setTab} selected={tab} includeBottomBorder />
              <TabContent tabs={testTabs} selected={tab} />
            </div>
          ),
        },
        {
          label: "Separate from content",
          children: (
            <div>
              <Tabs tabs={testTabs} onChange={setTab} selected={tab} />
              <hr />
              <TabContent tabs={testTabs} selected={tab} />
            </div>
          ),
        },
      ]}
    />
  );
}

export function TabsWithAiMode() {
  const tabsWithAi: TabWithContent<TabValue>[] = [
    { name: "Overview", value: "tab1", render: () => <TestTabContent content="Tab 1 Content" /> },
    {
      name: "Elevations",
      value: "tab2",
      aiMode: true,
      render: () => <TestTabContent content="Tab 2 Content" />,
    },
    {
      name: "Program Data",
      value: "tab3",
      aiMode: true,
      render: () => <TestTabContent content="Tab 3 Content" />,
    },
    { name: "Takeoffs", value: "tab4", render: () => <TestTabContent content="Tab 4 Content" /> },
  ];
  const [tab, setTab] = useState<TabValue>("tab2");
  return <TabsWithContent tabs={tabsWithAi} onChange={setTab} selected={tab} includeBottomBorder />;
}

export function TabsAsLinks() {
  return <TestComponent />;
}

export function EdgeCases() {
  const [selectedTab, setSelectedTab] = useState("tab1");
  const hiddenTabs: TabWithContent<TabValue>[] = [
    { name: "Tab 1", value: "tab1", render: () => <TestTabContent content="Tab 1 Content" /> },
    { name: "Tab 2", value: "tab2", disabled: true, render: () => <TestTabContent content="Tab 2 Content" /> },
    { name: "Tab 3", value: "tab3", disabled: true, render: () => <TestTabContent content="Tab 3 Content" /> },
    { name: "Tab 4", value: "tab4", disabled: true, render: () => <TestTabContent content="Tab 4 Content" /> },
  ];
  const rightContentTabs: TabWithContent<TabValue>[] = [
    {
      name: "Tab 1",
      value: "tab1",
      render: () => <div css={Css.bgGray100.bt.bcGray800.p2.$}>Tab 1 Content</div>,
    },
    {
      name: "Tab 2",
      value: "tab2",
      render: () => <div css={Css.bgGray100.bt.bcGray800.p2.$}>Tab 2 Content</div>,
    },
  ];
  const right = (
    <>
      <Button variant="secondary" label="Add New" onClick={() => {}} />
      <Button variant="secondary" label="Edit" onClick={() => {}} />
    </>
  );
  return (
    <LabeledExamples
      direction="column"
      gap={5}
      examples={[
        {
          label: "Tab list hidden when only one tab is active",
          children: <TabsWithContent tabs={hiddenTabs} onChange={() => {}} selected="tab1" ariaLabel="Sample Tabs" />,
        },
        {
          label: "Right content",
          children: (
            <>
              <Tabs
                includeBottomBorder
                tabs={rightContentTabs}
                onChange={setSelectedTab}
                selected={selectedTab}
                ariaLabel="Sample Tabs"
                right={right}
              />
              <TabContent tabs={rightContentTabs} selected={selectedTab} />
            </>
          ),
        },
      ]}
    />
  );
}

function TestComponent() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeTabs: RouteTabWithContent[] = [
    {
      name: "Tab 1",
      href: "/ce:2/overview",
      path: ["/:ceId/overview", "/:ceId"],
      render: () => <RouteTab1 />,
    },
    {
      name: "Tab 2",
      href: "/ce:2/line-items",
      path: ["/:ceId/line-items", "/:ceId/line-items/*"],
      render: () => <RouteTab2 />,
    },
    {
      name: "Tab 3",
      href: "/ce:2/history",
      path: "/:ceId/history",
      render: () => <RouteTab3 />,
    },
    {
      name: "Disabled Tab",
      href: "/ce:2/disabled",
      path: "/:ceId/disabled",
      disabled: "Disabled reason",
      render: () => <TestTabContent content="Disabled Tab" />,
    },
  ];
  return (
    <div>
      <div css={Css.bb.bcGray200.py1.mb2.$}>
        <div>
          <strong>Current URL:</strong> <pre css={Css.dib.$}>{location?.pathname}</pre>
        </div>
        <Button label="Reset to root path" onClick={() => navigate("/ce:2")} /> (Will match Tab 1)
      </div>
      <TabsWithContent tabs={routeTabs} />
    </div>
  );
}

function createTabsWithIconsAndContent(): TabWithContent<TabValue>[] {
  return [
    { name: "Tab 1", value: "tab1", icon: "camera", render: () => <TestTabContent content="Tab 1 Content" /> },
    { name: "Tab 2", value: "tab2", icon: "dollar", render: () => <TestTabContent content="Tab 2 Content" /> },
    { name: "Tab 3", value: "tab3", icon: "check", render: () => <TestTabContent content="Tab 3 Content" /> },
    { name: "Tab 4", value: "tab4", icon: "plus", render: () => <TestTabContent content="Tab 4 Content" /> },
  ];
}

function getChildren(label: string) {
  return (
    <Fragment>
      {label}
      <Icon icon="checkCircle" />
    </Fragment>
  );
}

function RouteTab1() {
  const { ceId } = useParams<{ ceId: string }>();
  return (
    <>
      <h1 css={Css.lg.$}>Tab 1 Content</h1>
      <h2>Params ceId = {ceId}</h2>
      <div>
        <pre css={Css.dib.$}>tab.path = ["/:ceId/overview", "/:ceId"]</pre>
      </div>
    </>
  );
}

function RouteTab2() {
  const { ceId } = useParams<{ ceId: string }>();
  return (
    <>
      <h1 css={Css.lg.$}>Tab 2 Content</h1>
      <h2>Params ceId = {ceId}</h2>
      <div>
        <pre css={Css.dib.$}>tab.path = ["/:ceId/line-items", "/:ceId/line-items/*"]</pre>
      </div>
      <div css={Css.mt2.$}>
        <p>Click below to load a sub route of this tab, which should keep this tab as "active"</p>
        <Link to="/ce:1/line-items/celi:1/overview">Line Item Details</Link>
        <div>
          <Routes>
            <Route path="/:ceId/line-items/:celiId" element={<>Loaded Line Items Overview!</>} />
          </Routes>
        </div>
      </div>
    </>
  );
}

function RouteTab3() {
  const { ceId } = useParams<{ ceId: string }>();
  return (
    <>
      <h1 css={Css.lg.$}>Tab 3 Content</h1>
      <h2>Params ceId = {ceId}</h2>
      <div>
        <pre css={Css.dib.$}>tab.path = "/:ceId/history"</pre>
      </div>
    </>
  );
}
