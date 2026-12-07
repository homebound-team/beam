import type { Meta } from "@storybook/react-vite";
import { Link } from "react-router-dom";
import type { AppNavItem } from "src/components/AppNav/appNavTypes";
import { HomeboundLogo } from "src/components/Logos/HomeboundLogo";
import { Navbar } from "src/components/Navbar/Navbar";
import { Tokens } from "src/Css";
import { newStory, withBeamDecorator, withDimensions, withRouter } from "src/utils/sb";
import { userEvent, within } from "storybook/test";

export default {
  title: "Playground/Navbar",
  component: Navbar,
} as Meta;

export const WithOpenNav = newStory(
  () => (
    <Navbar
      brand={
        <Link to="/">
          <HomeboundLogo fill={Tokens.OnSurface} width={5} />
        </Link>
      }
      items={createNavItems()}
    />
  ),
  {
    decorators: [withBeamDecorator, withRouter(), withDimensions()],
    parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
    play: async ({ canvasElement }) => {
      const mobileMenu = within(canvasElement).queryByTestId("navbar_mobileMenu");
      if (mobileMenu) {
        await userEvent.click(mobileMenu);
      }
    },
  },
);

function createNavItems(): AppNavItem[] {
  return [
    { label: "Dashboard", onClick: "/" },
    { label: "Projects", onClick: "/projects" },
    {
      label: "Libraries",
      defaultExpanded: true,
      items: [
        {
          section: true,
          items: [
            { label: "Plans", onClick: "/libraries/plans" },
            { label: "Product Offerings", onClick: "/libraries/product-offerings", active: true },
          ],
        },
      ],
    },
    { label: "Warranty", onClick: "/warranty" },
  ];
}
