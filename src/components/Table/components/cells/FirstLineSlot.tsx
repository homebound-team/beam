import type { ReactNode } from "react";
import { Css } from "src/Css";

type FirstLineSlotProps = {
  children: ReactNode;
  /** Takes the cell's full width, e.g. for a progress bar. Otherwise the slot is as wide as its content and never shrinks. */
  fill?: boolean;
};

/**
 * One line tall (`1lh`) at whatever typography the cell uses, so its content centers on the first line of
 * neighboring text cells. Content taller than a line (i.e. an avatar) spills into the cell's padding rather than
 * growing the row.
 */
export function FirstLineSlot({ children, fill }: FirstLineSlotProps) {
  return <span css={Css.df.aic.h("1lh").if(!!fill).w100.else.fs0.$}>{children}</span>;
}
