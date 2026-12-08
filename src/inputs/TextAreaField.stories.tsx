import type { Meta } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { Css, type Only } from "src/Css";
import { TextAreaField, type TextAreaFieldProps } from "src/inputs/TextAreaField";
import { TextField } from "src/inputs/TextField";
import type { TextFieldXss } from "src/interfaces";
import { samples } from "src/utils/sb";
import { action } from "storybook/actions";
import { FormLines } from "..";

export default {
  title: "Inputs/TextAreaField",
  component: TextAreaField,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36923%3A102353",
    },
  },
} as Meta;

export function TextAreaStyles() {
  return (
    <div css={Css.df.fdc.gap5.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h1 css={Css.lg.$}>Regular</h1>
        <FormLines width="md">
          <TestTextArea value="" label="Description" labelStyle="hidden" />
          <TestTextArea value="" label="Description" labelStyle="left" />
          <TestTextArea label="Description" value="" />
          <TestTextArea label="Description" value="An example description text." autoFocus />
          <TestTextArea label="Description (maxLines=5)" value={longText} maxLines={5} />
          <TestTextArea
            label="Description"
            value="This is a description that can no longer be edited."
            disabled="Disabled reason tooltip"
          />
          <TestTextArea
            label="Description"
            value="See helper text."
            helperText="Some really long helper text that we expect to wrap."
          />
          <ValidationTextArea value="Not enough characters" />
          <TextField label="Regular Field For Reference" value="value" onChange={() => {}} />
        </FormLines>

        <h1 css={Css.lg.$}>Modified for Blueprint To Do Title</h1>
        <TestTextArea label="Title" value="Test title" preventNewLines labelStyle="hidden" borderless xss={Css.xl2.$} />

        <h1 css={Css.lg.$}>Schedules V2 Task Name</h1>
        <div css={Css.df.fdc.gap2.p2.wPx(240).$}>
          {samples(
            [
              "Short name",
              <TestTextArea
                key="short"
                label="Task name"
                labelStyle="hidden"
                value="Task name"
                preventNewLines
                borderless
              />,
            ],
            [
              "Wrapping name, in focus",
              <TestTextArea
                key="wrapping"
                label="Task name"
                labelStyle="hidden"
                value="A task name that will wrap, but we don't support new lines. (And in focus)"
                preventNewLines
                borderless
                autoFocus
              />,
            ],
          )}
        </div>
      </div>

      <TextAreaReadOnly />
      <FieldTooltips />
    </div>
  );
}

function TextAreaReadOnly() {
  return (
    <div css={Css.df.gap2.$}>
      <div css={Css.df.fdc.gap3.$}>
        <b>Read Only</b>
        <TestTextArea label="Name" value="first" readOnly={true} />
        <TestTextArea
          label="Name"
          value="first - with a tooltip"
          labelStyle="hidden"
          readOnly="Read only with a tooltip"
        />
        <TestTextArea label="Name" value={("first ".repeat(40) + "last.\n\n").repeat(4)} readOnly={true} />
        <TestTextArea label="Name" value={"this is a sentence\n".repeat(4)} readOnly={true} />
      </div>
      {/* Matching column but w/o readOnly for comparison */}
      <div css={Css.df.fdc.gap3.wPx(400).$}>
        <b>Editable</b>
        <TestTextArea label="Name" value="first" />
        <TestTextArea label="Name" value="first" labelStyle="hidden" />
        <TestTextArea label="Name" value={("first ".repeat(40) + "last.\n\n").repeat(4)} />
        <TestTextArea label="Name" value={"this is a sentence\n".repeat(4)} />
      </div>
    </div>
  );
}

/**
 * One tooltip per field: on the label's info icon when a label is visible, wrapping the field when it
 * is not and the field is non-interactive, and dropped when there is no label and it is still editable.
 */
function FieldTooltips() {
  return (
    <FormLines width="md">
      <TestTextArea
        label="Marketing Description"
        value="The two description fields are told apart by their tooltips."
        tooltip="The client-facing description that appears in Checkout."
      />
      <TestTextArea
        label="Design Notes"
        value="Match the entry door's satin nickel hardware."
        tooltip="These notes are for internal use and appear on the finish schedule."
      />
      <TestTextArea label="Disabled" value="Cannot edit this." disabled="Why it is disabled" />
      <TestTextArea label="Hidden label" labelStyle="hidden" value="Hover the field." disabled="Why it is disabled" />
      <TestTextArea
        label="Hidden label, editable"
        labelStyle="hidden"
        value="No tooltip is shown here."
        tooltip="You can't see this!"
      />
    </FormLines>
  );
}

function TestTextArea<X extends Only<TextFieldXss, X>>(props: Omit<TextAreaFieldProps<X>, "onChange">) {
  const { value, ...others } = props;
  const [internalValue, setValue] = useState(value);
  return (
    <TextAreaField
      value={internalValue}
      onChange={(val) => setValue(val)}
      {...others}
      onBlur={action("onBlur")}
      onFocus={action("onFocus")}
    />
  );
}

function ValidationTextArea({ value }: { value: string }) {
  const [internalValue, setValue] = useState<string | undefined>(value);
  const isValid = useMemo(() => internalValue && internalValue.length >= 50, [internalValue]);

  return (
    <TextAreaField
      label="Description"
      value={internalValue}
      onChange={(val) => setValue(val)}
      errorMsg={
        !isValid ? "Please enter at least 50 characters. We should probably provide a character counter." : undefined
      }
      onBlur={action("onBlur")}
      onFocus={action("onFocus")}
    />
  );
}

const longText = `This is a long text that will span multiple lines to demonstrate the maxLines functionality.
Each line represents a new line of text that the user might type.
When the content exceeds the maximum number of lines specified, the textarea will stop growing and enable scrolling.
This provides a better user experience by preventing the textarea from taking up too much vertical space.
Line 5: Additional content to test scrolling behavior.
Line 6: Even more content to ensure scrolling works properly.
Line 7: Testing that scrolling maintains good usability.
Line 8: Final line to complete the demonstration.`;
