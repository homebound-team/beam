import type { Meta } from "@storybook/react-vite";
import type { AccordionProps } from "src/components/Accordion";
import { AccordionList } from "src/components/AccordionList";
import { DeprecatedChip } from "src/components/DeprecatedChip";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/AccordionList",
  component: AccordionList,
} as Meta;

export function Examples() {
  const multiple: AccordionProps[] = [
    { title: "First accordion title", children: <div>First accordion description</div> },
    { title: "Second accordion title", children: <div>Second accordion description</div> },
    { title: "Third accordion title", children: <div>Third accordion description</div> },
  ];
  const single: AccordionProps[] = [
    { title: "First accordion title", children: <div>First accordion description</div> },
    { title: "Second accordion title", children: <div>Second accordion description</div>, defaultExpanded: true },
    { title: "Third accordion title", children: <div>Third accordion description</div> },
  ];
  const withParentProps: AccordionProps[] = [
    {
      title: "First accordion title",
      xss: Css.pl0.pr0.$,
      children: (
        <table>
          <tbody>
            <tr>
              <th></th>
              <th>Original</th>
              <th>Revised</th>
              <th>Delta</th>
              <th></th>
            </tr>
            <tr>
              <td>Contract:</td>
              <td>$0</td>
              <td>$0</td>
              <td>$0</td>
            </tr>
            <tr>
              <td>Budget:</td>
              <td>$0</td>
              <td>$0</td>
              <td>$0</td>
            </tr>
            <tr>
              <td>Margin:</td>
              <td>$0</td>
              <td>$0</td>
              <td>$0</td>
            </tr>
          </tbody>
        </table>
      ),
      omitPadding: true,
    },
  ];
  return (
    <LabeledExamples
      direction="column"
      examples={[
        { label: "Multiple selections", children: <AccordionList accordions={multiple} /> },
        {
          label: "One selection",
          children: <AccordionList accordions={single} allowMultipleExpanded={false} />,
        },
        { label: "Parent props (xss, omitPadding)", children: <AccordionList accordions={withParentProps} /> },
      ]}
    />
  );
}

export function Compact() {
  const accordions: AccordionProps[] = [
    {
      title: (
        <div css={Css.df.w100.jcsb.aic.$}>
          <span>First accordion title</span>
          <DeprecatedChip text="$145.85" type="success" compact />
        </div>
      ),
      children: <div>Fisrt accordion description</div>,
    },
    {
      title: (
        <div css={Css.df.w100.jcsb.aic.$}>
          <span>Second accordion title</span>
          <DeprecatedChip text="$145.85" type="success" compact />
        </div>
      ),
      children: <div>Second accordion description</div>,
      defaultExpanded: true,
    },
    {
      title: (
        <div css={Css.df.w100.jcsb.aic.$}>
          <span>Third accordion title</span>
          <DeprecatedChip text="$145.85" type="success" compact />
        </div>
      ),
      children: <div>Third accordion description</div>,
    },
  ];
  return <AccordionList size="sm" accordions={accordions} allowMultipleExpanded={false} compact />;
}
