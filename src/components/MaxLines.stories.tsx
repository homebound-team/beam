import { MaxLines } from "src/components/MaxLines";
import { Css } from "src/Css";
import { LabeledExamples } from "src/utils/sb";

export default {
  title: "Components/MaxLines",
  component: MaxLines,
};

export function Clamped() {
  const text =
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus a velit laoreet, ultricies lacus at, volutpat est. Vestibulum vel eleifend felis. In rhoncus elit id velit mattis, non dictum odio tincidunt.";
  return (
    <LabeledExamples
      direction="column"
      examples={[
        {
          label: "Text, maxLines=3",
          children: (
            <div css={Css.p1.ba.bcGray400.bshBasic.br8.wPx(350).$}>
              <MaxLines maxLines={3}>{text}</MaxLines>
            </div>
          ),
        },
        {
          label: "Elements, maxLines=3",
          children: (
            <div css={Css.p1.ba.bcGray400.bshBasic.br8.wPx(350).$}>
              <MaxLines maxLines={3}>
                <div css={Css.sm.$}>
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                  <span css={Css.mdSb.$}>
                    Vivamus a velit laoreet, ultricies lacus at, volutpat est.
                    <span css={Css.blue600.$}>
                      Vestibulum vel eleifend felis. In rhoncus elit id velit mattis, non dictum odio tincidunt.
                    </span>
                  </span>
                </div>
              </MaxLines>
            </div>
          ),
        },
      ]}
    />
  );
}
