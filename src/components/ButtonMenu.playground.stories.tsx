import type { Meta } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { Button } from "src/components/Button";
import { ButtonMenu, type MenuItem } from "src/components/ButtonMenu";
import { ModalBody, ModalHeader } from "src/components/Modal/Modal";
import { useModal } from "src/components/Modal/useModal";
import { Css } from "src/Css";
import { withBeamDecorator, withDimensions, withRouter } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Playground/ButtonMenu",
  component: ButtonMenu,
  decorators: [withRouter(), withDimensions()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function InteractiveMenu() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([
    { label: "Page action", onClick: action("Test item clicked") },
    { label: "Internal Link", onClick: "/fakeRoute" },
    { label: "External Link - Homebound.com", onClick: "https://www.homebound.com" },
  ]);
  const [persistentItems, setPersistentItems] = useState<MenuItem[]>([
    { label: "Persistent Action", onClick: action("Persistent action clicked") },
  ]);

  return (
    <>
      <div css={Css.df.gap1.mb2.$}>
        <Button
          label="Toggle Disable of first item"
          onClick={() =>
            setMenuItems(([pageAction, ...others]) => [{ ...pageAction, disabled: !pageAction.disabled }, ...others])
          }
        />
        <Button
          label="Add New Menu Item"
          onClick={() =>
            setMenuItems((prevItems) => [
              ...prevItems,
              { label: `Item ${prevItems.length + 1}`, onClick: action(`Item ${prevItems.length + 1}`) },
            ])
          }
        />
        <Button
          label="Add New Persistent Item"
          onClick={() =>
            setPersistentItems((prevItems) => [
              ...prevItems,
              {
                label: `Persistent Item ${prevItems.length + 1}`,
                onClick: action(`Persistent Item ${prevItems.length + 1}`),
              },
            ])
          }
        />
      </div>
      <ButtonMenu trigger={{ label: "Menu trigger" }} items={menuItems} persistentItems={persistentItems} />
      <div css={Css.mt2.$}>
        <WithTooltip />
      </div>
    </>
  );
}

export function SelectableMenuItems() {
  const [selectedItem, setSelectedItem] = useState("Design doc");
  const menuItems: MenuItem[] = [
    { label: "Design doc", onClick: action("Design doc") },
    { label: "Expense report", onClick: action("Expense report") },
    { label: "Training plan", onClick: action("Training plan") },
  ];

  return (
    <ButtonMenu
      trigger={{ icon: "verticalDots" }}
      items={menuItems}
      selectedItem={selectedItem}
      onChange={(key) => setSelectedItem(key)}
    />
  );
}

function WithTooltip() {
  const menuItems: MenuItem[] = [
    { label: "Menu Item 1", onClick: action("Menu Item 1") },
    { label: "Menu Item 2", onClick: action("Menu Item 2") },
    { label: "Menu Item 3", onClick: action("Menu Item 3") },
  ];

  return <ButtonMenu trigger={{ label: "Menu trigger" }} items={menuItems} tooltip="Tool tip text" />;
}

/** Clicking anywhere in the modal outside the menu should dismiss the menu, but keep the modal open. */
export function InsideModal() {
  const { openModal } = useModal();
  const open = () =>
    openModal({
      content: (
        <>
          <ModalHeader>Menu inside a modal</ModalHeader>
          <ModalBody>
            <div css={Css.df.jcsb.aic.$}>
              <span>Click anywhere in the modal to dismiss the menu</span>
              <ButtonMenu
                trigger={{ icon: "verticalDots" }}
                items={[
                  { label: "Remove", onClick: action("Remove") },
                  { label: "Add Elevation Impact", onClick: action("Add Elevation Impact") },
                ]}
              />
            </div>
          </ModalBody>
        </>
      ),
    });
  // Immediately open the modal for Chromatic snapshots
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
}
InsideModal.decorators = [withBeamDecorator];
