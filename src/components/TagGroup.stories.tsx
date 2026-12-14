import type { Meta } from "@storybook/react-vite";
import { TagGroup, type TagGroupProps } from "src/components/TagGroup";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/TagGroup",
  component: TagGroup,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=238-2165&t=wof4WGC1VkG6tf3r-4",
    },
  },
} as Meta<TagGroupProps>;

export function Examples() {
  const tags = createSampleTags();
  return (
    <div css={Css.wPx(667).$}>
      <LabeledExamples
        direction="column"
        examples={[
          { label: "All tags (default)", children: <TagGroup tags={tags} /> },
          { label: "maxTags={true} (default cap of 4)", children: <TagGroup tags={tags} maxTags /> },
          {
            label: 'maxTags={true} with 5 tags (avoids "+ 1")',
            children: <TagGroup tags={tags.slice(0, 5)} maxTags />,
          },
          { label: "maxTags={6}", children: <TagGroup tags={tags} maxTags={6} /> },
          {
            label: "maxTags={true} with 10+ hidden tags (no tooltip)",
            children: (
              <TagGroup
                tags={[
                  ...tags,
                  { text: "Plan 11 - The Oak" },
                  { text: "Plan 12 - The Maple" },
                  { text: "Plan 13 - The Cedar" },
                  { text: "Plan 14 - The Birch" },
                  { text: "Plan 15 - The Spruce" },
                ]}
                maxTags
              />
            ),
          },
        ]}
      />
    </div>
  );
}

function createSampleTags() {
  return [
    { text: "Plan 6 - The Elm" },
    { text: "Plan 6X - The Glenview" },
    { text: "Plan 7 - The Willow" },
    { text: "Plan 8 - The Vista" },
    { text: "Plan 9 - The Alder" },
    { text: "Plan 10 - The Ambrose" },
    { text: "Carriage House ADU" },
    { text: "Two Story ADU" },
    { text: "Secondary Label" },
  ];
}
