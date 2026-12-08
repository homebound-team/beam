import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import type { Breadcrumb } from "src/components/Breadcrumbs";
import { Button } from "src/components/Button";
import { PageHeader } from "src/components/Headers/PageHeader";
import { TabContent } from "src/components/Tabs";
import { testTabs } from "src/components/testData";
import { LabeledExamples, newStory, viewportModes, withBeamDecorator, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Components/Headers/PageHeader",
  component: PageHeader,
  parameters: {
    type: "figma",
    url: "https://www.figma.com/design/yJcdAYy1rqkxTTNhUQnjjU/H2-2026-Beam-Work?m=dev",
    layout: "fullscreen",
  },
  decorators: [withRouter(), withBeamDecorator],
} as Meta;

export function RightSlot() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "No right slot", children: <PageHeader title="Test Title" /> },
        {
          label: "Right slot",
          children: (
            <PageHeader
              title="Test Title"
              rightSlot={<Button label="Test Action" variant="primary" onClick={action("clicked")} />}
            />
          ),
        },
      ]}
    />
  );
}

/** Two or more `actions` render as buttons on desktop and collapse into a overflow menu at `sm`. `keepVisible` actions stay in the bottom slot; without tabs there should still be bottom spacing above the header border. */
export const ResponsiveActions = newStory(
  () => (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Actions",
          children: (
            <PageHeader
              title="Test Title"
              actions={[
                { label: "Upload", variant: "primary", onClick: action("upload") },
                {
                  kind: "default",
                  variant: "secondary",
                  icon: "refresh",
                  label: "Refresh",
                  onClick: action("refresh"),
                },
              ]}
            />
          ),
        },
        {
          label: "keepVisible, no tabs",
          children: (
            <PageHeader
              title="Bid Packages"
              breadcrumbs={{
                breadcrumbs: [
                  { label: "Los Angeles", href: "" },
                  { label: "Altadena", href: "" },
                ],
              }}
              actions={[
                {
                  kind: "menu",
                  keepVisible: true,
                  trigger: { label: "Plan Cycle · In Progress", variant: "secondary", colorScheme: "info" },
                  items: [
                    { label: "Mark Complete", onClick: action("complete") },
                    { label: "Reset Cycle", onClick: action("reset"), destructive: true },
                  ],
                },
                { label: "Upload", variant: "primary", onClick: action("upload") },
                {
                  kind: "default",
                  variant: "secondary",
                  icon: "refresh",
                  label: "Refresh",
                  onClick: action("refresh"),
                },
              ]}
            />
          ),
        },
      ]}
    />
  ),
  { parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } } },
);

/** `keepVisible` actions stay in the bottom slot at `sm`; the others still collapse into a overflow menu. */
export const WithKeepVisible = newStory(
  () => {
    const [selected, setSelected] = useState(testTabs[0].value);
    return (
      <PageHeader
        title="Bid Packages"
        breadcrumbs={{
          breadcrumbs: [
            { label: "Los Angeles", href: "" },
            { label: "Altadena", href: "" },
          ],
        }}
        actions={[
          {
            kind: "menu",
            keepVisible: true,
            trigger: { label: "Plan Cycle · In Progress", variant: "secondary", colorScheme: "info" },
            items: [
              { label: "Mark Complete", onClick: action("complete") },
              { label: "Reset Cycle", onClick: action("reset"), destructive: true },
            ],
          },
          { label: "Upload", variant: "primary", onClick: action("upload") },
          { kind: "default", variant: "secondary", icon: "refresh", label: "Refresh", onClick: action("refresh") },
        ]}
        tabs={{
          tabs: testTabs,
          selected,
          onChange: setSelected,
        }}
      />
    );
  },
  { parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } } },
);

export function WithTabs() {
  const [selected, setSelected] = useState(testTabs[0].value);

  return (
    <>
      <PageHeader
        title="Test Title"
        tabs={{
          tabs: testTabs,
          selected,
          onChange: setSelected,
        }}
      />
      <TabContent tabs={testTabs} selected={selected} />
    </>
  );
}

/** `tag` sits 16px after the title: a status `Tag` with `kind: "status"`, otherwise a `ContextTag`. */
export function WithTag() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Status tag",
          children: <PageHeader title="Product Changes" tag={{ kind: "status", text: "Active", type: "info" }} />,
        },
        {
          label: "Context tag",
          children: <PageHeader title="Trade Partners" tag={{ icon: "wrench", text: "Labor" }} />,
        },
      ]}
    />
  );
}

export function WithBreadcrumbs() {
  const breadcrumbs: Breadcrumb[] = [
    { label: "Test 1", href: "" },
    { label: "Test 2", href: "" },
    { label: "Test 3", href: "" },
  ];

  return (
    <PageHeader
      title="Test Title"
      breadcrumbs={{
        breadcrumbs: breadcrumbs,
      }}
    />
  );
}
