import type { Meta } from "@storybook/react-vite";
import { ContentHeader } from "src/components/Headers/ContentHeader";
import { Css } from "src/Css";
import { CenteredLayout } from "src/layouts/CenteredLayout/CenteredLayout";
import { DocumentScrollLayoutProvider } from "src/layouts/DocumentScrollLayoutContext";
import { LabeledExamples, newStory, viewportModes, withBeamDecorator, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Components/Headers/ContentHeader",
  component: ContentHeader,
  decorators: [withBeamDecorator],
  parameters: {
    layout: "fullscreen",
  },
} as Meta;

export function Default() {
  return (
    <ContentHeader
      title="Trade Partners"
      description="Assign and manage trade partners for this project."
      actions={[{ label: "Add", onClick: () => {} }]}
    />
  );
}

/** `tag` sits right after the title: a status `Tag` with `kind: "status"`, otherwise a `ContextTag`. */
export function WithTag() {
  return (
    <div css={Css.df.fdc.gap4.$}>
      <ContentHeader
        title="Product Changes"
        description="The following product replacements will be made. Add homeowner price."
        tag={{ kind: "status", text: "Chargeable to homeowner", type: "info" }}
        actions={[{ label: "Add", onClick: () => {} }]}
      />
      <ContentHeader
        title="Install Doors & Trim"
        description="Labor needed to finish the interior."
        tag={{ icon: "wrench", text: "Labor" }}
      />
    </div>
  );
}

export function TitleAndDescriptionVariants() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Title only",
          children: <ContentHeader title="Trade Partners" tooltip="Trade partners assigned to this project." />,
        },
        {
          label: "Description and actions",
          children: (
            <ContentHeader
              description="Assign and manage trade partners for this project."
              actions={[{ label: "Add", onClick: () => {} }]}
            />
          ),
        },
      ]}
    />
  );
}

/** Inside a document-scroll page body, inside `CenteredLayout` (which already insets children), and with `xss` padding. */
export function LayoutContexts() {
  const actions = [{ label: "Add", onClick: () => {} }];
  const description = "Assign and manage trade partners for this project.";
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Document-scroll layout: padding is the default",
          children: (
            <DocumentScrollLayoutProvider>
              <ContentHeader title="Trade Partners" description={description} actions={actions} />
            </DocumentScrollLayoutProvider>
          ),
        },
        {
          label: "CenteredLayout: the header does not add a second inset",
          children: (
            <DocumentScrollLayoutProvider>
              <CenteredLayout size="lg">
                <ContentHeader title="Trade Partners" description={description} actions={actions} />
              </CenteredLayout>
            </DocumentScrollLayoutProvider>
          ),
        },
        {
          label: "xss: padding-only overrides",
          children: (
            <ContentHeader title="Trade Partners" description={description} actions={actions} xss={Css.px3.py2.$} />
          ),
        },
      ]}
    />
  );
}

/** `level={3}` is the `FormSection` heading (`h3` / `lg`); `level={4}` is the `FormSectionChild` heading (`h4` / `mdSb`). Default `level={2}` is `h2` / `xl`. */
export function Level3() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "level 3",
          children: (
            <ContentHeader
              title="General Contractor"
              description="The primary contractor responsible for this project."
              level={3}
              actions={[{ label: "Add", onClick: () => {} }]}
            />
          ),
        },
        {
          label: "level 4",
          children: (
            <ContentHeader
              title="Electrical"
              description="Electrical contracts are needed for the construction to continue."
              level={4}
              actions={[{ label: "Add", onClick: () => {} }]}
            />
          ),
        },
      ]}
    />
  );
}

/** `keepVisible` actions stay in the bottom slot at `sm`; other actions stay in the right slot. */
export const WithKeepVisible = newStory(
  () => (
    <ContentHeader
      title="Trade Partners"
      description="Assign and manage trade partners for this project."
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
        { label: "Add", onClick: () => {} },
      ]}
    />
  ),
  { parameters: { chromatic: { modes: viewportModes("desktop", "mobile1") } }, decorators: [withRouter()] },
);

/** Overflow / more-actions `ButtonMenu` via `kind: "menu"` (always a `verticalDots` trigger). */
export const WithOverflowMenu = newStory(
  () => (
    <ContentHeader
      title="Trade Partners"
      description="Assign and manage trade partners for this project."
      actions={[
        { label: "Add", onClick: () => {} },
        { kind: "icon", icon: "refresh", label: "Refresh", onClick: () => {} },
        {
          kind: "menu",
          defaultOpen: true,
          trigger: { icon: "verticalDots", variant: "outline" },
          items: [
            { label: "Export", onClick: () => {} },
            { label: "Archive", onClick: () => {} },
          ],
        },
      ]}
    />
  ),
  { decorators: [withRouter()] },
);
