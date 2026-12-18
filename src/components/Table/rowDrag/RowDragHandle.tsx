import { useContext } from "react";
import { useFocusRing } from "react-aria";
import { Icon } from "src/components/Icon";
import { dragHandlePx } from "src/components/Table/utils/columns";
import { TableStateContext } from "src/components/Table/utils/TableState";
import { Css } from "src/Css";
import { useComputed } from "src/hooks/useComputed";
import { useTestIds } from "src/utils/useTestIds";

export type RowDragHandleProps = {
  rowId: string;
};

/** The grip a user grabs to reorder a row. Space starts a keyboard drag; Enter or Space commits it. */
export function RowDragHandle(props: RowDragHandleProps) {
  const { rowId } = props;
  const { rowDrag } = useContext(TableStateContext);
  const tid = useTestIds(props, "dragHandle");
  const { focusProps, isFocusVisible } = useFocusRing();
  const disabled = useComputed(() => !rowDrag?.canReorder, [rowDrag]);
  const disabledReason = useComputed(() => rowDrag?.disabledReason, [rowDrag]);

  return (
    <button
      type="button"
      {...tid}
      {...focusProps}
      aria-label="Reorder row"
      aria-disabled={disabled || undefined}
      title={disabledReason}
      onPointerDown={(event) => {
        if (event.button !== 0 || disabled) return;
        event.preventDefault();
        rowDrag?.beginPointerDrag(rowId, event.clientY);
      }}
      onKeyDown={(event) => rowDrag?.handleKeyDown(rowId, event)}
      onBlur={(event) => {
        focusProps.onBlur?.(event);
        rowDrag?.handleBlur(rowId);
      }}
      css={
        Css.dif.aic.jcc
          .sqPx(dragHandlePx)
          .br4.bgTransparent.outline0.transition.touchNone.cursor(disabled ? "not-allowed" : "grab")
          .if(isFocusVisible).bshFocus.$
      }
    >
      <Icon icon="drag" inc={2.25} />
    </button>
  );
}
