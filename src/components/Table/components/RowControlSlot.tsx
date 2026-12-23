import type { ReactNode } from "react";
import { Css } from "src/Css";

type RowControlSlotProps = {
  /** The control to show; omit it and pass `widthPx` to hold the control's space. */
  children?: ReactNode;
  widthPx?: number;
};

/**
 * Holds one leading row control, i.e. the drag handle, collapse toggle, or checkbox.
 *
 * It's one line tall, so the control centers on the first line when the label wraps.
 */
export function RowControlSlot(props: RowControlSlotProps) {
  const { children, widthPx } = props;
  return (
    <span
      aria-hidden={children === undefined ? true : undefined}
      css={{ ...Css.fs0.df.aic.h("1lh").mh0.$, ...(widthPx !== undefined && Css.wPx(widthPx).$) }}
      // Using a control shouldn't also fire the row's `onClick`
      onClick={children === undefined ? undefined : (event) => event.stopPropagation()}
    >
      {children}
    </span>
  );
}
