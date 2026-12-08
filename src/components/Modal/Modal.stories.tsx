import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { AiSlimBanner } from "src/components/AiSlimBanner";
import { Button } from "src/components/Button";
import { Modal, ModalBanner, ModalBody, ModalFooter, ModalHeader, type ModalProps } from "src/components/Modal/Modal";
import {
  TestModalContent,
  type TestModalContentProps,
  TestModalFilterTable,
} from "src/components/Modal/TestModalContent";
import { useModal } from "src/components/Modal/useModal";
import { noop } from "src/utils/helpers";
import { withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Components/Modal/Modal",
  component: Modal,
  decorators: [withBeamDecorator, withDimensions()],
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=36070%3A105724",
    },
  },
} as Meta;

export const Medium = () => <ModalExample />;
export const Large = () => <ModalExample size="lg" />;
export const LargeFixedHeight = () => <ModalExample size={{ width: "lg", height: 300 }} forceScrolling={true} />;
export const WithScroll = () => <ModalExample initNumSentences={50} />;
export const LeftAction = () => <ModalExample showLeftAction />;
export const FilterableDynamicHeight = () => <ModalFilterTableExample />;
export const HeaderWithComponents = () => <ModalExample size="lg" withTag />;
/** A text area in the header and a date field in the body. */
export const HeaderFields = () => <ModalExample withTextArea withDateField />;
export const WithDrawHeaderBorder = () => <ModalExample drawHeaderBorder={true} />;

/** `aiMode` puts the Blueprint AI logo over the header and the brand gradient on the title. */
export const AiMode = () => <AiModalExample />;
/** A `ModalBanner` bleeds edge-to-edge and stays put while the body scrolls under it. */
export const AiModeWithBannerAndScroll = () => <AiModalExample withBanner numSentences={30} />;
/** A `ModalBanner` sits flush against the header's border when it draws one. */
export const BannerVariants = () => <AiModalExample aiMode={false} drawHeaderBorder withBanner />;

type ModalExampleProps = Pick<ModalProps, "size" | "forceScrolling" | "drawHeaderBorder" | "allowClosing"> &
  TestModalContentProps;

function ModalExample(props: ModalExampleProps) {
  const {
    size,
    showLeftAction,
    initNumSentences = 1,
    forceScrolling,
    withTag,
    withDateField,
    drawHeaderBorder = false,
    allowClosing = true,
  } = props;
  const { openModal } = useModal();
  const open = () =>
    openModal({
      size,
      forceScrolling,
      content: <TestModalContent {...props} />,
      drawHeaderBorder,
      allowClosing,
    });
  // Immediately open the modal for Chromatic snapshots
  // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
}

function ModalFilterTableExample({ size, forceScrolling }: Pick<ModalProps, "size" | "forceScrolling">) {
  const { openModal } = useModal();
  const modalProps = {
    size,
    forceScrolling,
    content: <TestModalFilterTable />,
  };

  // Immediately open the modal for Chromatic snapshots
  const open = () => openModal(modalProps);
  // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(open, [openModal]);

  return <Button label="Open" onClick={open} />;
}

function AiModalExample(props: AiModalContentProps & Pick<ModalProps, "aiMode" | "drawHeaderBorder">) {
  const { aiMode = true, drawHeaderBorder, ...contentProps } = props;
  const { openModal } = useModal();
  const open = () => openModal({ size: "lg", aiMode, drawHeaderBorder, content: <AiModalContent {...contentProps} /> });
  // Immediately open the modal for Chromatic snapshots
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(open, [openModal]);
  return <Button label="Open" onClick={open} />;
}

type AiModalContentProps = { withBanner?: boolean; numSentences?: number };

function AiModalContent({ withBanner, numSentences = 1 }: AiModalContentProps) {
  const { closeModal } = useModal();
  return (
    <>
      <ModalHeader>Import From Document</ModalHeader>
      {withBanner && (
        <ModalBanner>
          <AiSlimBanner title="Review 4 Suggested Changes" action={{ label: "Ignore All", onClick: noop }} />
        </ModalBanner>
      )}
      <ModalBody>
        <p>{"We found details in your document that we can bring over for you. ".repeat(numSentences)}</p>
      </ModalBody>
      <ModalFooter>
        <Button label="Cancel" onClick={closeModal} variant="quaternary" />
        <Button label="Import" onClick={noop} variant="ai" />
      </ModalFooter>
    </>
  );
}
