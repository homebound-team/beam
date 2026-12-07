import type { Meta } from "@storybook/react-vite";
import { type Breadcrumb, Breadcrumbs } from "src/components/Breadcrumbs";
import { Css } from "src/Css";
import { LabeledExamples, withRouter } from "src/utils/sb";

export default {
  title: "Components/Breadcrumbs",
  component: Breadcrumbs,
  decorators: [withRouter()],
} as Meta;

/**
 * Three crumbs don't collapse on desktop (threshold is 4). Resize the preview below 600px to see them
 * collapse to `Home / ... / Project 123`, since mobile's threshold is still 3.
 */
export function Default() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Two breadcrumbs",
          children: (
            <Breadcrumbs
              breadcrumbs={[
                { label: "Projects", href: "" },
                { label: "Project 123", href: "" },
              ]}
            />
          ),
        },
        { label: "Single breadcrumb", children: <Breadcrumbs breadcrumbs={{ label: "Home", href: "" }} /> },
        {
          label: "Three breadcrumbs",
          children: (
            <Breadcrumbs
              breadcrumbs={[
                { label: "Home", href: "" },
                { label: "Projects", href: "" },
                { label: "Project 123", href: "" },
              ]}
            />
          ),
        },
      ]}
    />
  );
}

/**
 * Many long crumbs collapse to the first two + "..." + last on desktop, and to the first + "..." + last
 * below 600px. Only the last crumb truncates when the row runs out of room.
 */
export function Overflow() {
  const collapsing: Breadcrumb[] = [
    { label: "Home", href: "" },
    { label: "A Really Long Project Name - Eastern Subdivision or something", href: "" },
    { label: "An especially long sub section title", href: "" },
    { label: "Oh now we're also deep too", href: "" },
  ];
  const truncating: Breadcrumb[] = [
    { label: "Home", href: "" },
    { label: "Projects", href: "" },
    { label: "A Really Long Project Name That Should Ellipsize Instead Of Wrapping Onto Another Line", href: "" },
  ];
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Collapses with many long breadcrumbs", children: <Breadcrumbs breadcrumbs={collapsing} /> },
        {
          label: "Truncates only the last breadcrumb",
          children: (
            <div css={Css.wPx(320).$}>
              <Breadcrumbs breadcrumbs={truncating} />
            </div>
          ),
        },
      ]}
    />
  );
}
