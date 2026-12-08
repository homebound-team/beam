import type { Meta } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { ButtonMenu } from "src/components/ButtonMenu";
import { ContrastScope } from "src/components/ContrastScope";
import { Menu } from "src/components/internal/Menu";
import { Css } from "src/Css";
import { noop } from "src/utils/helpers";
import { LabeledExamples, withDimensions, withRouter } from "src/utils/sb";

export default {
  title: "Components/internal/Menu",
  component: Menu,
  decorators: [withDimensions(), withRouter()],
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36062%3A105697",
    },
  },
} as Meta;

/** Each `ButtonMenu` opens by default; the example height leaves room for its popover. */
export function MenuVariants() {
  return (
    <LabeledExamples
      direction="column"
      gap={4}
      examples={[
        {
          label: "Basic items",
          children: (
            <MenuExample>
              <ButtonMenu
                defaultOpen
                trigger={{ label: "Menu Trigger" }}
                items={[
                  { label: "Menu item 1", onClick: "/" },
                  { label: "Menu item 2", onClick: "https://google.com" },
                  { label: "Menu item 3", onClick: noop, disabled: true },
                  { label: "Menu item 4", onClick: noop },
                  { label: "Destructive menu item", onClick: noop, destructive: true },
                ]}
              />
            </MenuExample>
          ),
        },
        {
          label: "Icon items",
          children: (
            <MenuExample>
              <ButtonMenu
                defaultOpen
                trigger={{ label: "Menu Trigger" }}
                items={[
                  { label: "Edit", icon: "pencil", onClick: noop },
                  { label: "Like", icon: "thumbsUp", onClick: noop },
                  { label: "Favorite", icon: "star", onClick: noop },
                  { label: "Install Tasks", icon: "linkExternal", onClick: "/install-tasks" },
                  { label: "Delete", icon: "trash", onClick: noop, destructive: true },
                ]}
              />
            </MenuExample>
          ),
        },
        {
          label: "Dividers",
          children: (
            <MenuExample>
              <ContrastScope>
                <div css={Css.p2.bgGray800.white.mhPx(200).$}>
                  <ButtonMenu
                    defaultOpen
                    trigger={{ label: "Menu Trigger" }}
                    items={[
                      { label: "Edit", hasDivider: true, onClick: noop },
                      { label: "Like", onClick: noop },
                      { label: "Favorite", hasDivider: true, onClick: noop },
                      { label: "Delete", onClick: noop },
                    ]}
                  />
                </div>
              </ContrastScope>
            </MenuExample>
          ),
        },
        {
          label: "Avatar items",
          children: (
            <MenuExample>
              <ButtonMenu
                defaultOpen
                trigger={{ label: "Menu Trigger" }}
                items={[
                  { label: "Iron man", src: "tony-stark.jpg", isAvatar: true, onClick: noop },
                  { label: "Captain Marvel", src: "captain-marvel.jpg", isAvatar: true, onClick: noop },
                  { label: "Captain America", src: "captain-america.jpg", isAvatar: true, onClick: noop },
                  { label: "Thor", src: "thor.jpg", isAvatar: true, onClick: noop },
                  { label: "Black Widow", src: "/black-widow.jpg", isAvatar: true, onClick: noop },
                ]}
              />
            </MenuExample>
          ),
        },
        {
          label: "Image items",
          children: (
            <MenuExample>
              <ButtonMenu
                defaultOpen
                trigger={{ label: "Menu Trigger" }}
                items={[
                  {
                    label: 'KitchenAid 30" French Door Standard Depth Refrigerator',
                    src: "/fridge.jpeg",
                    size: 48,
                    onClick: noop,
                  },
                  {
                    label: 'KitchenAid 36" Counter Depth French Door Refrigerator',
                    src: "/fridge2.jpeg",
                    size: 48,
                    onClick: noop,
                  },
                  {
                    label: "Piedrafina BellaQuartz Premium Series Countertop",
                    src: "/counter-top.jpeg",
                    size: 48,
                    onClick: noop,
                  },
                  {
                    label: "Some sort of fancy fireplace and mantel",
                    src: "/fireplace.jpeg",
                    size: 48,
                    onClick: noop,
                  },
                ]}
              />
            </MenuExample>
          ),
        },
        {
          label: "With selection",
          children: (
            <MenuExample>
              <SelectionMenu />
            </MenuExample>
          ),
        },
      ]}
    />
  );
}

function MenuExample({ children }: { children: ReactNode }) {
  return <div css={Css.mhPx(340).$}>{children}</div>;
}

function SelectionMenu() {
  const [selected, setSelected] = useState("Captain Marvel");
  return (
    <ButtonMenu
      defaultOpen
      trigger={{ label: "Menu Trigger" }}
      selectedItem={selected}
      onChange={setSelected}
      items={[
        { label: "Iron man", src: "tony-stark.jpg", isAvatar: true, onClick: noop },
        { label: "Captain Marvel", src: "captain-marvel.jpg", isAvatar: true, onClick: noop },
        { label: "Captain America", src: "captain-america.jpg", isAvatar: true, onClick: noop },
        { label: "Thor", src: "thor.jpg", isAvatar: true, onClick: noop },
        { label: "Black Widow", src: "/black-widow.jpg", isAvatar: true, onClick: noop },
      ]}
    />
  );
}
