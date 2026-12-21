import { Css, Tokens } from "src/Css";
import type { RenderAs } from "src/components/Table/types";
import { useTestIds } from "src/utils/useTestIds";

/** The dashed gap that shows where a dragged row will land. */
export function DropPlaceholder(props: { as: RenderAs; colSpan: number; height: number }) {
  const { as, colSpan, height } = props;
  const tid = useTestIds(props, "rowDropPlaceholder");
  const placeholderCss = Css.bgColor(Tokens.SurfaceActive)
    .ba.bc(Tokens.FieldBorderFocus)
    .bsDashed.br4.add("boxSizing", "border-box").$;
  if (as === "table") {
    return (
      <tr {...tid}>
        <td colSpan={colSpan} css={Css.p0.$}>
          <div css={placeholderCss} style={{ height }} />
        </td>
      </tr>
    );
  }
  return <div {...tid} css={placeholderCss} style={{ height }} />;
}
