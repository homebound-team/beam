import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src";
import { DatePicker } from "src/components/internal/DatePicker/DatePicker";
import { jan1, jan10, jan2, jan29 } from "src/forms/formStateDomain";
import { formatPlainDate } from "src/utils/plainDate";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/internal/DatePicker/DatePicker",
  component: DatePicker,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=31586%3A99884",
    },
  },
} as Meta;

export function Default() {
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Default", children: <DatePickerExample /> },
        { label: "With year control header", children: <DatePickerExample useYearPicker /> },
      ]}
    />
  );
}

function DatePickerExample({ useYearPicker }: { useYearPicker?: boolean }) {
  const [date, setDate] = useState(jan1);
  return (
    <div>
      <DatePicker
        useYearPicker={useYearPicker}
        value={date}
        onSelect={setDate}
        dottedDays={[jan1, jan2, jan29]}
        disabledDays={[jan10]}
      />
      <div css={Css.mt1.$}>
        <strong>Selected Date:</strong>
        <span css={Css.ml1.$}>{date && formatPlainDate(date, "date")}</span>
      </div>
    </div>
  );
}
