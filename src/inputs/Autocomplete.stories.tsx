import type { Meta, StoryFn } from "@storybook/react-vite";
import { useState } from "react";
import { useFilter } from "react-aria";
import { Css } from "src/Css";
import { Autocomplete, type AutocompleteProps } from "src/inputs/Autocomplete";
import { action } from "storybook/actions";
import { within } from "storybook/test";

export default {
  title: "Inputs/Autocomplete",
  component: Autocomplete,
} as Meta;

export const MenuOpen: StoryFn<AutocompleteProps<any>> = Template.bind({});
MenuOpen.play = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement);
  canvas.getByTestId("heroes").focus();
};

function Template(props: AutocompleteProps<any>) {
  const { contains } = useFilter({ sensitivity: "base" });
  const [value, setValue] = useState<string>();
  const allOptions = [
    { label: "Iron man", imgSrc: "tony-stark.jpg" },
    { label: "Captain Marvel", imgSrc: "captain-marvel.jpg" },
    { label: "Captain America", imgSrc: "captain-america.jpg" },
    { label: "Thor", imgSrc: "thor.jpg" },
    { label: "Black Widow", imgSrc: "/black-widow.jpg" },
  ];
  const [options, setOptions] = useState(allOptions);
  return (
    <Autocomplete<TestOption>
      {...props}
      label="Heroes"
      labelStyle="hidden"
      getOptionValue={(o) => o.label}
      getOptionLabel={(o) => o.label}
      disabledOptions={[{ value: "Iron man", reason: "No heroes selected" }, "Thor"]}
      getOptionMenuLabel={(o) => (
        <div css={Css.df.aic.gap1.$}>
          <span css={Css.sqPx(24).br100.oh.$}>
            <img src={o.imgSrc} alt={o.label} css={Css.w100.h100.objectCover.$} />
          </span>
          {o.label}
        </div>
      )}
      onSelect={action("onSelect")}
      options={options}
      onInputChange={(value) => {
        setValue(value);
        setOptions(allOptions.filter((o) => contains(o.label, value ?? "")));
      }}
      value={value}
    />
  );
}

type TestOption = {
  label: string;
  imgSrc: string;
};
