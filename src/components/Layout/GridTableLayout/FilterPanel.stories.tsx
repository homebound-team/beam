import type { Meta } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { checkboxFilter } from "src/components/Filters/CheckboxFilter";
import { multiFilter } from "src/components/Filters/MultiFilter";
import type { Value } from "src/inputs/Value";
import { LabeledExamples, withBeamDecorator, withRouter } from "src/utils/sb";
import { buildFilterImpls, FilterPanel } from "./FilterPanel";

export default {
  title: "Components/Layout/GridTableLayout/FilterPanel",
  component: FilterPanel,
  decorators: [withBeamDecorator, withRouter()],
  parameters: { layout: "padded" },
} satisfies Meta;

export function FilterPanelStates() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Open with controls", children: <OpenWithControlsExample /> },
        { label: "Closed with chips", children: <ClosedWithChipsExample /> },
        { label: "With group by", children: <WithGroupByExample /> },
        { label: "Empty", children: <EmptyExample /> },
      ]}
    />
  );
}

type TestFilter = { needsRevision?: boolean; status?: string[] };

function OpenWithControlsExample() {
  const filterImpls = useFilterImpls();
  const [filter, setFilter] = useState<TestFilter>({});
  return (
    <FilterPanel
      isOpen={true}
      filterImpls={filterImpls}
      filter={filter}
      setFilter={setFilter}
      onClear={() => setFilter({})}
    />
  );
}

function ClosedWithChipsExample() {
  const filterImpls = useFilterImpls();
  const [filter, setFilter] = useState<TestFilter>({ needsRevision: true, status: ["active"] });
  return (
    <FilterPanel
      isOpen={false}
      filterImpls={filterImpls}
      filter={filter}
      setFilter={setFilter}
      onClear={() => setFilter({})}
    />
  );
}

function WithGroupByExample() {
  const filterImpls = useFilterImpls();
  const [filter, setFilter] = useState<TestFilter>({});
  const [groupByValue, setGroupByValue] = useState<string>("none");
  return (
    <FilterPanel
      isOpen={true}
      filterImpls={filterImpls}
      filter={filter}
      setFilter={setFilter}
      onClear={() => setFilter({})}
      groupBy={{
        value: groupByValue as Value,
        setValue: (v) => setGroupByValue(v as string),
        options: [
          { id: "none", name: "None" },
          { id: "status", name: "Status" },
        ],
      }}
    />
  );
}

function EmptyExample() {
  const filterImpls = useFilterImpls();
  return <FilterPanel isOpen={false} filterImpls={filterImpls} filter={{}} setFilter={() => {}} onClear={() => {}} />;
}

function useFilterImpls() {
  return useMemo(
    () =>
      buildFilterImpls<TestFilter>({
        needsRevision: checkboxFilter({ label: "Needs Revision" }),
        status: multiFilter({
          options: [
            { label: "Active", value: "active" },
            { label: "Inactive", value: "inactive" },
          ],
          getOptionLabel: (o) => o.label,
          getOptionValue: (o) => o.value,
          label: "Status",
        }),
      }),
    [],
  );
}
