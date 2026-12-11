import type { ReactNode } from "react";
import { Css } from "src/Css";

type CenterOnFirstLineProps = {
  children: ReactNode;
  /** Takes the cell's full width, e.g. for a progress bar. Otherwise it's as wide as its content and never shrinks. */
  fill?: boolean;
};

/**
 * Centers non-text cell content (a status dot, an icon, a progress bar) on the first line of text in the row, so it
 * lines up with neighboring text cells however many lines they wrap to.
 *
 * It's one line tall (`1lh`) at whatever typography the cell uses. Content taller than a line (i.e. an avatar) spills
 * into the cell's padding rather than growing the row.
 *
 * Don't use it for content with its own padding, like a field input. That content is already spaced to line up with
 * the text, and a multi-line field would grow past the cell. Shrink the cell's padding instead, like `fieldCell` does.
 */
export function CenterOnFirstLine({ children, fill }: CenterOnFirstLineProps) {
  return <span css={Css.df.aic.h("1lh").if(!!fill).w100.else.fs0.$}>{children}</span>;
}
