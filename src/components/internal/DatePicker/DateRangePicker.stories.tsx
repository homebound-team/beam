import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { DateRangePicker } from "src/components/internal/DatePicker/DateRangePicker";
import { Css } from "src/Css";
import { jan1, jan10, jan19, jan2, jan29 } from "src/forms/formStateDomain";
import type { DateRange } from "src/types";
import { formatPlainDate } from "src/utils/plainDate";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/internal/DatePicker/DateRangePicker",
  component: DateRangePicker,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=31699%3A99554",
    },
  },
} as Meta;

export function Default() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default", children: <DateRangePickerExample /> },
        { label: "With year control header", children: <DateRangePickerExample useYearPicker /> },
      ]}
    />
  );
}

function DateRangePickerExample({ useYearPicker }: { useYearPicker?: boolean }) {
  const [range, setRange] = useState<DateRange | undefined>({ from: jan1, to: jan19 });
  return (
    <div>
      <DateRangePicker
        useYearPicker={useYearPicker}
        range={range}
        onSelect={setRange}
        dottedDays={[jan1, jan2, jan29]}
        disabledDays={[jan10]}
      />
      <div css={Css.mt1.$}>
        <strong>Selected Range:</strong>
        <span css={Css.ml1.$}>
          {range?.from && formatPlainDate(range.from, "date")} - {range?.to && formatPlainDate(range.to, "date")}
        </span>
      </div>
    </div>
  );
}
