import { ContrastScope } from "src/components/ContrastScope";
import { Loader } from "src/components/Loader";
import { Css } from "src/Css";

export default {
  title: "Components/Loader",
  component: Loader,
};

export function Loaders() {
  return (
    <div css={Css.df.fdc.gap3.$}>
      <Sizes />
      <div css={Css.bgGray900.p2.$}>
        <ContrastScope>
          <Sizes />
        </ContrastScope>
      </div>
    </div>
  );
}

function Sizes() {
  return (
    <div css={Css.df.fdc.gap3.$}>
      <Loader size="xs" />
      <Loader size="sm" />
      <Loader size="md" />
      <Loader />
    </div>
  );
}
