import type { Meta } from "@storybook/react-vite";
import { useEffect } from "react";
import { Button } from "src/components/Button";
import { TestModalContent } from "src/components/Modal/TestModalContent";
import { useModal } from "src/components/Modal/useModal";
import { SuperDrawerHeader } from "src/components/SuperDrawer/components/SuperDrawerHeader";
import { SuperDrawer as SuperDrawerComponent } from "src/components/SuperDrawer/SuperDrawer";
import { SuperDrawerContent } from "src/components/SuperDrawer/SuperDrawerContent";
import { useSuperDrawer } from "src/components/SuperDrawer/useSuperDrawer";
import { Css } from "src/Css";
import { withBeamDecorator, withDimensions } from "src/utils/sb";

export default {
  title: "Playground/SuperDrawer",
  component: SuperDrawerComponent,
  decorators: [withBeamDecorator, withDimensions()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

/** Example showing how to add a canClose check after the SuperDrawer is shown */
export function CanCloseDrawerChecks() {
  const { openInDrawer, addCanCloseDrawerCheck } = useSuperDrawer();

  function open() {
    openInDrawer({ content: <PlaygroundDrawerContent title="Drawer Title" hasActions={false} /> });
    // Add two canClose check to show that all checks are ran
    addCanCloseDrawerCheck(() => true);
    addCanCloseDrawerCheck({
      check: () => false,
      discardText: "Get me outta here!",
      continueText: "Whoops! I didn't mean to do that",
    });
  }

  useEffect(open, [openInDrawer, addCanCloseDrawerCheck]);

  return (
    <>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer Open With CanClose Checks</h1>
      <Button label="Show SuperDrawer" onClick={open} />
    </>
  );
}

export function OpenAtDetail() {
  const { openInDrawer, openDrawerDetail } = useSuperDrawer();

  function open() {
    openInDrawer({ content: <PlaygroundDrawerContent title="Drawer Title" /> });
    openDrawerDetail({ content: <PlaygroundDetailContent title="Drawer Title" /> });
  }
  useEffect(open, [openInDrawer, openDrawerDetail]);
  return (
    <>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer Open at Detail</h1>
      <Button label="Show SuperDrawer" onClick={open} />
    </>
  );
}

/**
 * Example showing how to add a canClose check for SuperDrawer details. When
 * attempting to close the details page, this actions should trigger a fail
 * canClose check and when trying to close the SuperDrawer this will also
 * trigger a failing check.
 * */
export function CanCloseDrawerDetailsChecks() {
  const { openInDrawer, openDrawerDetail, addCanCloseDrawerCheck, addCanCloseDrawerDetailCheck } = useSuperDrawer();

  function open() {
    openInDrawer({ content: <PlaygroundDrawerContent title="Drawer Title" /> });
    openDrawerDetail({ content: <PlaygroundDetailContent title="Drawer Title" /> });
    // Add failing checks for both drawer and drawer details
    addCanCloseDrawerCheck(() => false);
    addCanCloseDrawerDetailCheck(() => false);
  }

  useEffect(open, [openInDrawer, openDrawerDetail, addCanCloseDrawerCheck, addCanCloseDrawerDetailCheck]);

  return (
    <>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer Open at Detail</h1>
      <Button label="Show SuperDrawer" onClick={open} />
    </>
  );
}

export function OpenWithModal() {
  const { openInDrawer } = useSuperDrawer();
  const { openModal } = useModal();
  function open() {
    openInDrawer({ content: <PlaygroundDrawerContent title="Drawer Title" /> });
    openModal({ content: <TestModalContent /> });
  }
  useEffect(open, [openInDrawer, openModal]);
  return (
    <>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer Open at Modal</h1>
      <Button label="Show SuperDrawer" onClick={open} />
    </>
  );
}

export function HiddenControls() {
  const { openInDrawer, isDrawerOpen } = useSuperDrawer();
  function open() {
    openInDrawer({ content: <PlaygroundDrawerContent title="Drawer Title" hideControls /> });
  }
  useEffect(open, [openInDrawer]);
  return (
    // Purposely set height to validate no scrolling behaviour
    <div css={Css.hPx(5000).$}>
      <h1 css={Css.xl2.mb1.$}>SuperDrawer Open</h1>
      <Button label={isDrawerOpen ? "SuperDrawer is open" : "Show SuperDrawer"} onClick={open} />
    </div>
  );
}

type PlaygroundDrawerContentProps = { title: string; hasActions?: boolean; hideControls?: boolean };

function PlaygroundDrawerContent({ title, hasActions = true, hideControls }: PlaygroundDrawerContentProps) {
  const { openDrawerDetail, closeDrawer } = useSuperDrawer();
  return (
    <>
      <SuperDrawerHeader hideControls={hideControls} title={title} />
      <SuperDrawerContent
        actions={hasActions ? [{ label: "Close", onClick: () => closeDrawer(), variant: "tertiary" }] : undefined}
      >
        <h2 css={Css.xl.mb1.$}>Atomic Habits</h2>
        <p css={Css.md.$}>A revolutionary system to get 1 per cent better every day.</p>
        <hr css={Css.my1.$} />
        <Button
          variant="tertiary"
          label="Learn more about James"
          onClick={() => openDrawerDetail({ content: <PlaygroundDetailContent title={title} /> })}
        />
      </SuperDrawerContent>
    </>
  );
}

function PlaygroundDetailContent({ title }: { title: string }) {
  const { closeDrawerDetail } = useSuperDrawer();
  return (
    <>
      <SuperDrawerHeader title={title} />
      <SuperDrawerContent
        actions={[{ label: `Back to "Atomic Habits"`, onClick: closeDrawerDetail, variant: "tertiary" }]}
      >
        <h2 css={Css.xl.mb1.$}>James Clear</h2>
        <p css={Css.md.$}>James Clear's work has appeared in the New York Times, Time, and Entrepreneur.</p>
      </SuperDrawerContent>
    </>
  );
}
