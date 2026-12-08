import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Filters } from "src/components/Filters/Filters";
import { multiFilter } from "src/components/Filters/MultiFilter";
import type { HasIdAndName } from "src/types";
import { zeroTo } from "src/utils/sb";

export default {
  title: "Playground/MultiFilter",
  component: Filters,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function LazyLoading() {
  const loadTestOptions: HasIdAndName[] = zeroTo(1000).map((i) => ({ id: String(i), name: `Project ${i}` }));
  const [loaded, setLoaded] = useState<HasIdAndName[]>([]);

  const filter = multiFilter({
    options: {
      current: [loadTestOptions[2], loadTestOptions[4]],
      load: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        setLoaded(loadTestOptions);
      },
      options: loaded,
    },
    getOptionValue: (s) => s.id,
    getOptionLabel: (s) => s.name,
  })("key");
  return filter.render([loadTestOptions[2].id, loadTestOptions[4].id], () => {}, {}, true, false);
}
