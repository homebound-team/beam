import { waitFor } from "@homebound/rtl-utils";
import { Button } from "src/components/Button";
import { RightPaneLayout } from "src/components/Layout/RightPaneLayout/RightPaneLayout";
import { useRightPane } from "src/components/Layout/RightPaneLayout/useRightPane";
import { click, clickAndWait, render } from "src/utils/rtl";

describe("useRightPane", () => {
  it("should show right pane when calling openRightPane hook", async () => {
    // Given a page that can open the right pane
    const r = await render(<TestRightPaneLayoutContent />);

    // When the pane is opened
    await clickAndWait(r.openPaneBtn);

    // Then the pane content is visible
    expect(r.rightPaneContent).toBeInTheDocument();
  });

  it("should close right pane when calling closeRightPane hook", async () => {
    // Given an open right pane
    const r = await render(<TestRightPaneLayoutContent />);
    await clickAndWait(r.openPaneBtn);
    expect(r.closePaneBtn).toBeTruthy();

    // When the pane is closed
    click(r.closePaneBtn);

    // Then the pane content is removed from the DOM
    await waitFor(() => {
      expect(r.query.rightPaneContent).not.toBeInTheDocument();
    });
  });

  it("runs onClose when the pane is closed", async () => {
    // Given a pane opened with an onClose
    const onClose = vi.fn();
    const r = await render(<TestRightPaneLayoutContent onClose={onClose} />);
    await clickAndWait(r.openPaneBtn);

    // When the pane is closed
    click(r.closePaneBtn);

    // Then onClose runs
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not run onClose when other content replaces the pane's", async () => {
    // Given a pane opened with an onClose
    const onClose = vi.fn();
    const r = await render(<TestRightPaneLayoutContent onClose={onClose} />);
    await clickAndWait(r.openPaneBtn);

    // When other content replaces it, and that pane is closed
    await clickAndWait(r.openOtherPaneBtn);
    click(r.closePaneBtn);

    // Then the replaced content's onClose never runs
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not run onClose when the host unmounts", async () => {
    // Given a pane opened with an onClose
    const onClose = vi.fn();
    const r = await render(<TestRightPaneLayoutContent onClose={onClose} />);
    await clickAndWait(r.openPaneBtn);

    // When the host unmounts, e.g. on a route change
    r.unmount();

    // Then onClose does not run
    expect(onClose).not.toHaveBeenCalled();
  });
});

function TestPageContent(props: { onClose?: VoidFunction }) {
  const { onClose } = props;
  const { openRightPane } = useRightPane();
  return (
    <>
      <Button
        data-testid="openPaneBtn"
        label={"Open Pane"}
        onClick={() => openRightPane({ content: <TestDetailPane />, onClose })}
      />
      <Button
        data-testid="openOtherPaneBtn"
        label={"Open Other Pane"}
        onClick={() => openRightPane({ content: <TestDetailPane key="other" /> })}
      />
    </>
  );
}

function TestDetailPane() {
  const { closeRightPane } = useRightPane();
  return <Button data-testid="closePaneBtn" label={"Close Pane"} onClick={() => closeRightPane()} />;
}

function TestRightPaneLayoutContent(props: { onClose?: VoidFunction }) {
  return (
    <RightPaneLayout>
      <TestPageContent onClose={props.onClose} />
    </RightPaneLayout>
  );
}
