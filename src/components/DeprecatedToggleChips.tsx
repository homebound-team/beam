import { DeprecatedToggleChip } from "src/components/DeprecatedToggleChip";
import { Css, type Margin, type Only, type Xss } from "src/Css";
import { useTestIds } from "src/utils/useTestIds";

type ToggleChipXss = Xss<Margin>;

/** @deprecated Use `TagGroup` with `Tag` instead. */
export type ToggleChipsProps<T, X> = {
  values: T[];
  getLabel: (value: T) => string;
  onRemove: (value: T) => void;
  xss?: X;
};

/**
 * Renders a list of `DeprecatedToggleChip`s, with wrapping & appropriate margin between each.
 *
 * @deprecated Use `TagGroup` with `Tag` instead.
 */
export function DeprecatedToggleChips<T, X extends Only<ToggleChipXss, X>>(props: ToggleChipsProps<T, X>) {
  const { values, getLabel, onRemove, xss } = props;
  const tid = useTestIds(props, "toggleChips");
  return (
    <div css={{ ...Css.df.add("flexWrap", "wrap").gap1.$, ...xss }} {...tid}>
      {values.map((value) => (
        <DeprecatedToggleChip
          key={getLabel(value)}
          text={getLabel(value)}
          onClick={() => onRemove(value)}
          {...tid.chip}
        />
      ))}
    </div>
  );
}
