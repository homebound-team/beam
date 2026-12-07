import type { Meta } from "@storybook/react-vite";
import { ContrastScope } from "src/components/ContrastScope";
import { Icons } from "src/components/Icon";
import { NavLink, type NavLinkProps } from "src/components/NavLinks/NavLink";
import { Css, Tokens } from "src/Css";
import { withRouter } from "src/utils/sb";

export default {
  title: "Playground/NavLink",
  component: NavLink,

  args: {
    onClick: "",
    label: "Nav link",
    variant: "side",
  },

  argTypes: {
    icon: { control: { type: "select", options: Object.keys(Icons) } },
    __storyState: { control: false },
  },

  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36081%3A105832",
    },
  },

  decorators: [withRouter()],
} as Meta;

export const NavLinks = (args: NavLinkProps) => {
  return (
    <div css={Css.df.gap2.$}>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Side nav link</h2>
        <NavLink {...args} icon={undefined} />
        <NavLink {...args} icon={undefined} active />
        <NavLink {...args} icon={undefined} disabled />
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Side nav link with icon</h2>
        <NavLink icon="linkExternal" {...args} />
        <NavLink icon="linkExternal" {...args} active />
        <NavLink icon="linkExternal" {...args} disabled />
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Global nav link</h2>
        <NavLink {...args} icon={undefined} variant="global" />
        <NavLink {...args} icon={undefined} variant="global" active />
        <NavLink {...args} icon={undefined} variant="global" disabled />
      </div>
      <div css={Css.df.fdc.gap2.$}>
        <h2>Global nav link with icon</h2>
        <NavLink icon="linkExternal" {...args} variant="global" />
        <NavLink icon="linkExternal" {...args} variant="global" active />
        <NavLink icon="linkExternal" {...args} variant="global" disabled />
      </div>
      <ContrastScope>
        <div css={Css.df.fdc.gap2.bgColor(Tokens.SurfaceRaised).p2.br12.$}>
          <h2 css={Css.color(Tokens.OnSurface).$}>Global contrast nav link</h2>
          <NavLink {...args} icon={undefined} variant="global" />
          <NavLink {...args} icon={undefined} variant="global" active />
          <NavLink {...args} icon={undefined} variant="global" disabled />
        </div>
      </ContrastScope>
      <ContrastScope>
        <div css={Css.df.fdc.gap2.bgColor(Tokens.SurfaceRaised).p2.br12.$}>
          <h2 css={Css.color(Tokens.OnSurface).$}>Global contrast nav link with icon</h2>
          <NavLink icon="linkExternal" {...args} variant="global" />
          <NavLink icon="linkExternal" {...args} variant="global" active />
          <NavLink icon="linkExternal" {...args} variant="global" disabled />
        </div>
      </ContrastScope>
    </div>
  );
};

NavLinks.parameters = { chromatic: { disableSnapshot: true } };
