import type { Meta } from "@storybook/react-vite";
import { Filters } from "src/components/Filters/Filters";
import { taskCompleteFilter } from "src/components/Filters/testDomain";
import { Css } from "src/Css";
import { jan19, jan2 } from "src/forms/formStateDomain";
import { samples } from "src/utils/sb";

export default {
  title: "Components/Filters/DateRangeFilter",
  component: Filters,
  decorators: [],
} as Meta;

export function DateRangeFilterLayouts() {
  const filter = taskCompleteFilter("date");
  const value = { op: "BEFORE", value: { from: jan2, to: jan19 } } as const;
  return (
    <>
      {samples(
        [
          "In page",
          // Mimics the container of the "in page" filters to demonstrate the field can shrink in size.
          <div key="in-page" css={Css.df.aic.fdc.$}>
            {filter.render(undefined, () => {}, {}, false, false)}
          </div>,
        ],
        ["In modal", filter.render(value, () => {}, {}, true, false)],
        ["Vertical", filter.render(value, () => {}, {}, false, true)],
      )}
    </>
  );
}
