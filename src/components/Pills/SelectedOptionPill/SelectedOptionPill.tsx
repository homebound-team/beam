import type { ReactNode } from "react";
import { Button } from "src/components/Button";
import { IconButton } from "src/components/IconButton";
import { Css, Palette, Tokens } from "src/Css";
import { isDefined } from "src/utils/helpers";
import { useTestIds } from "src/utils/useTestIds";

export type SelectedOptionPillProps = {
  value: ReactNode;
  helperText?: ReactNode;
  aiMode?: boolean;
  /** Hides the remove or ignore control so the selection cannot be changed. */
  disabled?: boolean;
} & (
  | {
      /** Clears this value. Shows the remove control. */
      onRemove: () => void;
      onIgnore?: never;
    }
  | {
      /** Marks a value an AI proposal removes. Strikes the pill and shows an "Ignore" control that keeps the value. */
      onIgnore: () => void;
      onRemove?: never;
    }
);

/** A selected-option capsule with a remove control. `aiMode` paints the capsule purple. `onIgnore` shows a value the AI would remove, struck through, with an Ignore control. */
export function SelectedOptionPill(props: SelectedOptionPillProps) {
  const { value, helperText, onRemove, onIgnore, disabled = false } = props;
  const isRemoved = onIgnore !== undefined;
  const aiMode = props.aiMode || isRemoved;
  const tid = useTestIds(props, "selectedOptionPill");
  return (
    <div css={Css.df.fdc.gap1.w100.$} {...tid}>
      <div
        css={{
          // `prPx(11)` centres the X under a select field's chevron.
          ...Css.df.aifs.gap2.w100
            .plPx(20)
            .prPx(11)
            .py1.brPill.ba.bcGray300.if(disabled)
            .pr2.end.if(isDefined(onIgnore))
            .prPx(20).$,
          ...(aiMode ? Css.aiBackground.color(Palette.Purple800).$ : Css.bgWhite.color(Tokens.OnSurface).$),
        }}
      >
        <div css={Css.fg1.mw0.sm.lineClamp2.if(isRemoved).tdlt.$} {...tid.value}>
          {value}
        </div>
        {!disabled && (
          // Matching height of the controls with line-height of the text.
          // This allows the control to be vertically centered with the first line of text.
          <span css={Css.df.aic.h("1lh").fs0.sm.$}>
            {onIgnore ? (
              <Button label="Ignore" variant="text" onClick={onIgnore} {...tid.ignore} />
            ) : (
              <IconButton icon="x" compact label="Remove" onClick={onRemove} {...tid.remove} />
            )}
          </span>
        )}
      </div>
      {helperText && (
        // Figma's Gray800; there's no semantic token for it yet.
        <div css={Css.xs.color(Palette.Gray800).$} {...tid.helperText}>
          {helperText}
        </div>
      )}
    </div>
  );
}
