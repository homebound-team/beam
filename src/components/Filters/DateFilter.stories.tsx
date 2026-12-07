import type { Meta } from "@storybook/react-vite";
import { Filters } from "src/components/Filters/Filters";
import { taskDueFilter } from "src/components/Filters/testDomain";
import { Css } from "src/Css";
import { jan2 } from "src/forms/formStateDomain";
import { samples } from "src/utils/sb";

export default {
  title: "Components/Filters/DateFilter",
  component: Filters,
  decorators: [],
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=34522%3A101340",
    },
  },
} as Meta;

export function DateFilterLayouts() {
  const filter = taskDueFilter("date");
  return (
    <>
      {samples(
        [
          "In page",
          // Mimics the container of the "in page" filters to demonstrate the field can shrink in size.
          <div key="in-page" css={Css.df.aic.$}>
            {filter.render({ op: "BEFORE", value: jan2 }, () => {}, {}, false, false)}
          </div>,
        ],
        ["In modal", filter.render({ op: "BEFORE", value: jan2 }, () => {}, {}, true, false)],
        ["Vertical", filter.render({ op: "BEFORE", value: jan2 }, () => {}, {}, false, true)],
      )}
    </>
  );
}
