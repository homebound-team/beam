import type { Meta } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { Button } from "src/components/Button";
import { ModalBody, ModalHeader } from "src/components/Modal/Modal";
import { useModal } from "src/components/Modal/useModal";
import { SelectCardGroup } from "src/inputs/SelectCard/SelectCardGroup";
import type { SelectCardGridGroupItemOption, SelectCardGroupProps } from "src/inputs/SelectCard/types";
import { newStory, withBeamDecorator } from "src/utils/sb";

export default {
  title: "Playground/Select Card Group",
  component: SelectCardGroup,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta<SelectCardGroupProps<string>>;

export const InModal = newStory(
  () => {
    const { openModal } = useModal();
    const open = () => openModal({ content: <InModalContent /> });
    useEffect(open, [openModal]);
    return <Button label="Open" onClick={open} />;
  },
  { decorators: [withBeamDecorator] },
);

function InModalContent() {
  const [value, setValue] = useState<string>("package");
  return (
    <>
      <ModalHeader>Option Type</ModalHeader>
      <ModalBody>
        <SelectCardGroup label="Option Type" options={createOptionTypes()} onChange={setValue} value={value} />
      </ModalBody>
    </>
  );
}

function createOptionTypes(): SelectCardGridGroupItemOption<string>[] {
  return [
    {
      icon: "single",
      label: "Single",
      description: "Slots share the same options, but each slot can have its own selection.",
      value: "single",
    },
    {
      icon: "linked",
      label: "Linked",
      description: "Slots share the same options and always have the same selection.",
      value: "linked",
      disabled: true,
      tooltip: "Type cannot be modified for existing options",
    },
    {
      icon: "package",
      label: "Package",
      description: "Selections come in preconfigured bundles.",
      value: "package",
    },
  ];
}
