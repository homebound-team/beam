import { DeprecatedChip } from "src/components/DeprecatedChip";
import { usePresentationContext } from "src/components/PresentationContext";
import { Css, type Margin, type Only, type Xss } from "src/Css";

type ChipsXss = Xss<Margin>;

/** @deprecated Use `TagGroup` with `Tag` instead. */
export type ChipValue = {
  text: string;
  title: string;
};

/** @deprecated Use `TagGroup` with `Tag` instead. */
export type ChipsProps<X> = {
  values: string[] | ChipValue[];
  xss?: X;
  compact?: boolean;
  wrap?: boolean;
};

/**
 * Renders a list of `DeprecatedChip`s, with wrapping & appropriate margin between each.
 *
 * @deprecated Use `TagGroup` with `Tag` instead.
 */
export function DeprecatedChips<X extends Only<ChipsXss, X>>(props: ChipsProps<X>) {
  const { wrap: presentationWrap } = usePresentationContext();
  const { values, compact, xss = {}, wrap = presentationWrap } = props;
  return (
    <div
      css={{
        ...Css.df.aifs.gap1.whiteSpace("normal").$,
        ...(wrap !== false ? Css.fww.$ : {}),
        ...xss,
      }}
    >
      {values.map((value, i) => {
        const { text, title } = (value.hasOwnProperty("text") ? value : { text: value }) as ChipValue;
        return <DeprecatedChip key={i} text={text} title={title} compact={compact} />;
      })}
    </div>
  );
}
