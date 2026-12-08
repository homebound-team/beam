import type { ReactNode } from "react";
import { AutoSaveStatus, AutoSaveStatusContext } from "src/components/AutoSaveStatus/AutoSaveStatusProvider";
import { Button } from "src/components/Button";
import { PageHeader } from "src/components/Headers/PageHeader";
import type { Tab } from "src/components/Tabs";
import { setViewport } from "src/tests/viewport";
import { noop } from "src/utils/helpers";
import { click, render, withRouter } from "src/utils/rtl";

describe("PageHeader", () => {
  it("renders with tabs", async () => {
    // Given a PageHeader with tabs
    const tabs: Tab[] = [
      { name: "Tab A", value: "tabA" },
      { name: "Tab B", value: "tabB" },
      { name: "Tab C", value: "tabC" },
    ];
    // When rendered
    const r = await render(
      <PageHeader
        title="Test Title"
        tabs={{
          tabs,
          selected: "tabA",
          onChange: noop,
        }}
      />,
      withRouter(),
    );
    // Then each tab is shown, nested under the header's tabs test id
    expect(r.header_tabs_tabA).toBeInTheDocument();
    expect(r.header_tabs_tabB).toBeInTheDocument();
    expect(r.header_tabs_tabC).toBeInTheDocument();
  });

  it("renders actions as buttons on desktop", async () => {
    // Given a PageHeader with two actions
    const r = await render(
      <PageHeader
        title="Documents"
        actions={[
          { label: "Upload", onClick: noop },
          { kind: "icon", icon: "refresh", label: "Refresh", onClick: noop },
        ]}
      />,
    );
    // Then both render as buttons
    expect(r.upload).toBeInTheDocument();
    expect(r.refresh).toBeInTheDocument();
  });

  it("collapses two or more actions into a ButtonMenu at sm", async () => {
    // Given a mobile viewport and two actions
    setViewport("sm");
    const r = await render(
      <PageHeader
        title="Documents"
        actions={[
          { label: "Upload", onClick: noop },
          { kind: "icon", icon: "refresh", label: "Refresh", onClick: noop },
        ]}
      />,
      withRouter(),
    );
    // Then the overflow menu is shown instead of the individual buttons
    expect(r.verticalDots).toBeInTheDocument();
    expect(r.query.upload).toBeNull();
    click(r.verticalDots);
    expect(r.verticalDots_upload).toBeInTheDocument();
    expect(r.verticalDots_refresh).toBeInTheDocument();
  });

  it("keeps a single action as a button at sm", async () => {
    // Given a mobile viewport and one action
    setViewport("sm");
    const r = await render(<PageHeader title="Documents" actions={[{ label: "Upload", onClick: noop }]} />);
    // Then it stays a button
    expect(r.upload).toBeInTheDocument();
    expect(r.query.verticalDots).toBeNull();
  });

  it("renders a status tag after the title", async () => {
    // Given a PageHeader with a status tag and actions
    // When rendered
    const r = await render(
      <PageHeader
        title="Documents"
        tag={{ kind: "status", text: "Active", type: "info" }}
        actions={[{ label: "Upload", onClick: noop }]}
      />,
    );
    // Then the tag follows the title and sits outside the actions slot
    expect(r.header_title.compareDocumentPosition(r.header_tag)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(r.header_tag).toHaveTextContent("Active");
    expect(r.header_actions).not.toContainElement(r.header_tag);
  });

  it("omits the tag when none is provided", async () => {
    // Given a PageHeader without a tag
    // When rendered
    const r = await render(<PageHeader title="Documents" />);
    // Then no tag is rendered
    expect(r.query.header_tag).toBeNull();
  });

  it("hides AutoSaveIndicator while idle", async () => {
    // Given a PageHeader with no in-flight auto-save
    // When rendered
    const r = await render(<PageHeader title="Documents" />);
    // Then AutoSaveIndicator is hidden
    expect(r.query.autoSave).toBeNull();
  });

  it("prepends AutoSaveIndicator in the actions area while saving", async () => {
    // Given a PageHeader with actions and an in-flight auto-save
    const r = await render(
      <MockAutoSaveProvider status={AutoSaveStatus.SAVING}>
        <PageHeader title="Documents" actions={[{ label: "Upload", onClick: noop }]} />
      </MockAutoSaveProvider>,
    );
    // Then AutoSaveIndicator renders before the actions
    expect(r.autoSave).toHaveTextContent("Saving");
    expect(r.autoSave.compareDocumentPosition(r.upload)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("renders AutoSaveIndicator in the actions area while saving when actions are omitted", async () => {
    // Given a PageHeader with an in-flight auto-save and no actions
    const r = await render(
      <MockAutoSaveProvider status={AutoSaveStatus.SAVING}>
        <PageHeader title="Documents" />
      </MockAutoSaveProvider>,
    );
    // Then the actions slot still renders with AutoSaveIndicator
    expect(r.header_actions).toBeInTheDocument();
    expect(r.autoSave).toHaveTextContent("Saving");
  });

  it("still renders rightSlot at sm", async () => {
    // Given a mobile viewport, actions, and a rightSlot
    setViewport("sm");
    const r = await render(
      <PageHeader
        title="Documents"
        actions={[
          { label: "Upload", onClick: noop },
          { label: "Export", onClick: noop },
        ]}
        rightSlot={<Button label="Custom" onClick={noop} />}
      />,
      withRouter(),
    );
    // Then rightSlot is still shown next to the collapsed actions
    expect(r.custom).toBeInTheDocument();
    expect(r.verticalDots).toBeInTheDocument();
  });

  it("renders keepVisible-only actions in the bottom slot at sm without a overflow menu", async () => {
    // Given a mobile viewport and only keepVisible actions
    setViewport("sm");
    const r = await render(
      <PageHeader
        title="Bid Packages"
        actions={[
          { keepVisible: true, label: "Start Cycle", onClick: noop },
          { keepVisible: true, label: "View History", onClick: noop },
        ]}
      />,
    );
    // Then both render in the bottom slot and there is no overflow menu
    expect(r.header_bottomSlot).toHaveTextContent("Start Cycle");
    expect(r.header_bottomSlot).toHaveTextContent("View History");
    expect(r.query.verticalDots).toBeNull();
  });
});

function MockAutoSaveProvider({
  status = AutoSaveStatus.IDLE,
  children,
}: {
  status?: AutoSaveStatus;
  children: ReactNode;
}) {
  return (
    <AutoSaveStatusContext.Provider
      value={{ status, resetStatus: noop, errors: [], resolveAutoSave: noop, triggerAutoSave: noop }}
    >
      {children}
    </AutoSaveStatusContext.Provider>
  );
}
