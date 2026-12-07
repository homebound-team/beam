import type { Meta } from "@storybook/react-vite";
import { Filters } from "src/components/Filters/Filters";
import { stageSingleFilter } from "src/components/Filters/testDomain";
import { samples } from "src/utils/sb";

export default {
  title: "Components/Filters/SingleFilter",
  component: Filters,
  decorators: [],
} as Meta;

export function SingleFilterLayouts() {
  const filter = stageSingleFilter("stage");
  return (
    <>
      {samples(
        ["In page", filter.render(undefined, () => {}, {}, false, false)],
        ["In modal", filter.render(undefined, () => {}, {}, true, false)],
        ["Vertical", filter.render(undefined, () => {}, {}, false, true)],
      )}
    </>
  );
}
