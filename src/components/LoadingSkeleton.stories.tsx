import { ContrastScope } from "src/components/ContrastScope";
import { LoadingSkeleton } from "src/components/LoadingSkeleton";
import { Css } from "src/Css";

export default {
  title: "Components/LoadingSkeleton",
  component: LoadingSkeleton,
};

export const Examples = () => (
  <div>
    <h1 css={Css.xl2.mb1.bb.bcGray400.$}>Sizes</h1>
    <h2 css={Css.xl.$}>Small</h2>
    <LoadingSkeleton size="sm" />
    <h2 css={Css.xl.$}>Medium</h2>
    <LoadingSkeleton size="md" />
    <h2 css={Css.xl.$}>Large</h2>
    <LoadingSkeleton size="lg" />

    <h1 css={Css.xl2.mb1.mt4.bb.bcGray400.$}>Multiple Rows</h1>
    <LoadingSkeleton rows={3} />

    <h1 css={Css.xl2.mb1.mt4.bb.bcGray400.$}>Multiple Rows with Randomized Widths</h1>
    <LoadingSkeleton rows={6} randomizeWidths />

    <h1 css={Css.xl2.mb1.mt4.bb.bcGray400.$}>Rows and Columns</h1>
    <LoadingSkeleton rows={3} columns={5} />

    <div css={Css.bgGray900.p2.mt4.$}>
      <ContrastScope>
        <h1 css={Css.xl2.mb1.bb.bcGray400.gray400.$}>Contrast Background Example</h1>
        <LoadingSkeleton rows={5} />
      </ContrastScope>
    </div>
  </div>
);
