import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { Button } from "src/components/Button";
import { DeprecatedChip } from "src/components/DeprecatedChip";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "src/components/Modal/Modal";
import { OpenModal } from "src/components/Modal/OpenModal";
import { TestModalContent, VirtualizedTable } from "src/components/Modal/TestModalContent";
import { useModal } from "src/components/Modal/useModal";
import { Tooltip } from "src/components/Tooltip";
import { Css } from "src/Css";
import { FormStateApp } from "src/forms/FormStateApp";
import { noop } from "src/utils/helpers";
import { withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Playground/Modal",
  component: Modal,
  decorators: [withBeamDecorator, withDimensions()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export const ForceModalInteraction = () => <ForceModalExample />;

export const VirtualizedTableInBody = () => {
  const { openModal } = useModal();
  const open = () =>
    openModal({
      content: <VirtualizedTable />,
      size: { width: "xl", height: 800 },
    });
  // Immediately open the modal for Chromatic snapshots
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
};

export const ButtonsInFooter = () => {
  const { openModal, setSize } = useModal();
  const open = () =>
    openModal({
      content: (
        <>
          <ModalHeader>Add</ModalHeader>
          <ModalFooter>
            <Button label="Change Size" onClick={() => setSize("sm")} />
            <Button variant="quaternary" label="Cancel" onClick={noop} />
            <Button variant="primary" label="Add" onClick={noop} />
          </ModalFooter>
        </>
      ),
    });
  // Immediately open the modal for Chromatic snapshots
  // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
};

/** Clicking a tooltip rendered inside a modal does not close the modal. */
export const OpenModalTest = () => {
  return (
    <OpenModal>
      <>
        <ModalHeader>Add</ModalHeader>
        <ModalBody>
          <div css={Css.df.fdc.gap2.$}>
            <p>Body</p>
            <DeprecatedChip text="Hover me for tooltip" title="This tooltip should not close the modal when clicked" />
            <Tooltip title={<div css={Css.p1.$}>Click me — the modal should stay open</div>}>
              <Button label="Hover for Tooltip" onClick={noop} />
            </Tooltip>
          </div>
        </ModalBody>
        <ModalFooter>Footer</ModalFooter>
      </>
    </OpenModal>
  );
};

export const OpenModalKeepOpen = () => {
  return (
    <OpenModal keepOpen={true}>
      <>
        <ModalHeader>Add</ModalHeader>
        <ModalBody>Body</ModalBody>
        <ModalFooter> Footer </ModalFooter>
      </>
    </OpenModal>
  );
};

export function ModalForm() {
  return (
    <OpenModal size="xl">
      <>
        <ModalHeader>Form Example</ModalHeader>
        <ModalBody>
          <FormStateApp />
        </ModalBody>
        <ModalFooter>
          <Button label="Submit" onClick={noop} />
        </ModalFooter>
      </>
    </OpenModal>
  );
}

function ForceModalExample() {
  const { openModal } = useModal();
  const open = () => openModal({ allowClosing: false, content: <TestModalContent allowClosing={false} /> });
  // Immediately open the modal for the story
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
}
