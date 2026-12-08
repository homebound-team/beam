import type { Meta } from "@storybook/react-vite";
import { Filters } from "src/components/Filters/Filters";
import { multiFilter } from "src/components/Filters/MultiFilter";
import { stageFilter, stageFilterDisabledOptions } from "src/components/Filters/testDomain";
import type { HasIdAndName } from "src/types";
import { samples } from "src/utils/sb";

export default {
  title: "Components/Filters/MultiFilter",
  component: Filters,
  decorators: [],
} as Meta;

export function MultiFilterLayouts() {
  const filter = stageFilter("stage");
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

export function MultiFilterWithDisabledOptionsInPage() {
  const filter = stageFilterDisabledOptions("stage");
  return (
    <>
      <div>Supports disabled options with or without tooltip reason.</div>
      {filter.render(undefined, () => {}, {}, false, false)}
    </>
  );
}

export function ZeroOptions() {
  const filter = multiFilter({
    options: [] as HasIdAndName[],
    getOptionValue: (s) => s.id,
    getOptionLabel: (s) => s.name,
    disabled: "Filter is disabled because there are no options",
  })("key");
  return filter.render(undefined, () => {}, {}, true, false);
}
