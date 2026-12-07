import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Css } from "src/Css";
import { noop } from "src/utils/helpers";
import { LabeledExamples } from "src/utils/sb";
import { action } from "storybook/actions";
import { RichTextField as RichTextFieldComponent } from "./RichTextField";

export default {
  title: "Inputs/RichTextField",
  component: RichTextFieldComponent,
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=6449%3A8821",
    },
  },
} as Meta;

export function Editable() {
  const [value, setValue] = useState<string | undefined>();
  const [tags, setTags] = useState<string[]>([]);

  return (
    <>
      <RichTextFieldComponent
        label="Comment"
        value={value}
        onChange={(html, _text, tags) => {
          setValue(html);
          setTags(tags);
        }}
        mergeTags={["foo bar", "bar foo", "zaz ziz"]}
        autoFocus
        placeholder="Enter Text"
        // Used to validate input states
        onBlur={action("onBlur")}
        onFocus={action("onFocus")}
      />
      <div>value: {value === undefined ? "undefined" : value}</div>
      <div>tags: {tags.join(", ")}</div>
      <div css={Css.df.fdc.gap2.mt4.$}>
        <h1 css={Css.lg.$}>Label tooltip</h1>
        <LabelTooltip />
      </div>
    </>
  );
}

export function ReadOnlyStates() {
  const value =
    "<div><!--block-->This is some content<br><br></div><ul><li><!--block-->this is a bullet</li><li><!--block--><em>another bullet here</em></li></ul><div><!--block--><br><strong>some really important content</strong></div>";

  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Read only",
          children: (
            <RichTextFieldComponent
              label="Comment"
              value={value}
              onChange={noop}
              readOnly={true}
              placeholder="Enter Text"
              onBlur={noop}
              onFocus={noop}
            />
          ),
        },
        {
          label: "Editable",
          children: (
            <RichTextFieldComponent
              label="Comment"
              value={value}
              onChange={noop}
              placeholder="Enter Text"
              onBlur={noop}
              onFocus={noop}
            />
          ),
        },
      ]}
    />
  );
}

/** `tooltip` renders an info icon beside the field's label. */
function LabelTooltip() {
  return (
    <div css={Css.df.fdc.gap2.$}>
      <RichTextFieldComponent label="Notes" tooltip="What this field is for" value="<div>Hello</div>" onChange={noop} />
    </div>
  );
}
