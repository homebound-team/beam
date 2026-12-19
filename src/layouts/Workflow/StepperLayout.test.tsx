import { act } from "@testing-library/react";
import { usePageBanner } from "src/layouts/PageBanner/usePageBanner";
import { setViewport } from "src/tests/viewport";
import { click, clickAndWait, render, withRouter } from "src/utils/rtl";
import { StepperLayout, type StepperLayoutProps, type StepperLayoutStep } from "./StepperLayout";
import { type StepperLayoutContextValue, useStepperLayout } from "./StepperLayoutContext";

describe("StepperLayout", () => {
  it("renders the header and the active step's content", async () => {
    // Given a StepperLayout on its first step
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());

    // Then the header and the first step's content both render
    expect(r.stepperLayout_header).toHaveTextContent("Test Workflow");
    expect(r.stepperLayout_body).toBeInTheDocument();
    expect(r.query.stepperLayout_banner).toBeNull();
  });

  it("renders a stay-pinned page banner under the header", async () => {
    // Given a stepper with a page banner
    // When rendered
    const r = await render(
      <StepperLayout
        {...baseProps({
          banner: { type: "info", title: "Updated Costs Ready", description: "Review the new calculations." },
        })}
      />,
      withRouter(),
    );

    // Then the banner sits in the workflow chrome
    expect(r.stepperLayout_banner_title).toHaveTextContent("Updated Costs Ready");
  });

  it("pins a step's usePageBanner and clears it when the step changes", async () => {
    // Given a first step that registers a page banner and a second step that does not
    const r = await render(
      <StepperLayout
        {...baseProps({
          steps: [
            { label: "Step One", content: <StepWithBanner /> },
            { label: "Step Two", content: <div>Second step</div> },
          ],
        })}
      />,
      withRouter(),
    );
    expect(r.stepperLayout_banner_title).toHaveTextContent("Step banner");

    // When moving to the next step
    click(r.continue);

    // Then the banner leaves with the first step
    expect(r.query.stepperLayout_banner).toBeNull();
  });

  it("starts on defaultStep instead of the first step", async () => {
    // Given a StepperLayout whose defaultStep is its second step
    const r = await render(<StepperLayout {...baseProps({ defaultStep: "stepTwo" })} />, withRouter());

    // Then only the second step's content renders
    expect(r.query.body).not.toBeInTheDocument();
    expect(r.stepTwoBody).toBeInTheDocument();
  });

  it("renders the CTAs in the header on desktop", async () => {
    // Given a desktop viewport (the test default)
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());

    // Then the CTAs render inside the header, and no footer is rendered
    expect(r.stepperLayout_header).toHaveTextContent("Continue");
    expect(r.query.stepperLayout_footer).not.toBeInTheDocument();
  });

  it("moves the CTAs to a mobile footer at the sm breakpoint", async () => {
    // Given a mobile viewport
    setViewport("sm");
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());

    // Then the CTAs render in the footer instead of the header
    expect(r.stepperLayout_footer).toHaveTextContent("Continue");
    expect(r.stepperLayout_header).not.toHaveTextContent("Continue");
  });

  it("calls onCancel when Cancel is clicked", async () => {
    // Given a StepperLayout with a spy onCancel
    const onCancel = vi.fn();
    const r = await render(<StepperLayout {...baseProps({ onCancel })} />, withRouter());

    // When Cancel is clicked
    click(r.cancel);

    // Then it's called
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel immediately when Cancel is clicked and the form is clean", async () => {
    // Given a StepperLayout that reports not dirty
    const onCancel = vi.fn();
    const r = await render(<StepperLayout {...baseProps({ onCancel, isDirty: () => false })} />, withRouter());

    // When Cancel is clicked
    click(r.cancel);

    // Then onCancel is called without a confirm modal
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(r.query.discardChanges).toBeNull();
  });

  it("confirms before calling onCancel when Cancel is clicked and the form is dirty", async () => {
    // Given a StepperLayout that reports dirty
    const onCancel = vi.fn();
    const r = await render(<StepperLayout {...baseProps({ onCancel, isDirty: () => true })} />, withRouter());

    // When Cancel is clicked
    click(r.cancel);

    // Then a confirm modal appears and onCancel is not called yet
    expect(r.discardChanges).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // When Discard Changes is clicked
    click(r.discardChanges);

    // Then onCancel is called
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("does not call onCancel when Continue Editing is chosen on Cancel confirm", async () => {
    // Given a dirty StepperLayout whose Cancel confirm is open
    const onCancel = vi.fn();
    const r = await render(<StepperLayout {...baseProps({ onCancel, isDirty: () => true })} />, withRouter());
    click(r.cancel);

    // When Continue Editing is clicked
    click(r.continueEditing);

    // Then onCancel is not called
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("blocks in-app navigation when dirty and proceeds after Discard Changes", async () => {
    // Given a dirty StepperLayout
    const router = withRouter("/");
    const r = await render(<StepperLayout {...baseProps({ isDirty: () => true })} />, router);

    // When navigating away
    await act(async () => {
      await router.navigate("/other");
    });

    // Then navigation is blocked and a confirm modal appears
    expect(router.location.pathname).toBe("/");
    expect(r.discardChanges).toBeInTheDocument();

    // When Discard Changes is clicked
    await clickAndWait(r.discardChanges);

    // Then navigation proceeds
    expect(router.location.pathname).toBe("/other");
  });

  it("skips the leave prompt for navigations allowNavigation permits", async () => {
    // Given a dirty StepperLayout that allows navigations under /workflow
    const router = withRouter("/workflow/a");
    const r = await render(
      <StepperLayout
        {...baseProps({
          isDirty: () => true,
          allowNavigation: ({ nextLocation }) => nextLocation.pathname.startsWith("/workflow/"),
        })}
      />,
      router,
    );

    // When navigating within the workflow
    await act(async () => {
      await router.navigate("/workflow/b");
    });

    // Then navigation proceeds with no confirm modal
    expect(router.location.pathname).toBe("/workflow/b");
    expect(r.query.discardChanges).toBeNull();
  });

  it("stays on the page when Continue Editing is chosen after a blocked navigation", async () => {
    // Given a dirty StepperLayout with a blocked navigation
    const router = withRouter("/");
    const r = await render(<StepperLayout {...baseProps({ isDirty: () => true })} />, router);
    await act(async () => {
      await router.navigate("/other");
    });

    // When Continue Editing is clicked
    await clickAndWait(r.continueEditing);

    // Then we remain on the current route
    expect(router.location.pathname).toBe("/");
  });

  it("calls onComplete when Save is clicked on the last step", async () => {
    // Given a StepperLayout on its last step with a spy onComplete
    const onComplete = vi.fn();
    const r = await render(<StepperLayout {...baseProps({ onComplete, defaultStep: "stepTwo" })} />, withRouter());

    // When Save is clicked
    click(r.save);

    // Then it's called
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("renders a non-standard completion label on the last step", async () => {
    // Given a StepperLayout on its last step with an agreed one-off completion label and a standard label
    const onComplete = vi.fn();
    const r = await render(
      <StepperLayout
        {...baseProps({
          completeLabel: "Publish",
          nonStandardCompleteLabel: "Send to trade",
          onComplete,
          defaultStep: "stepTwo",
        })}
      />,
      withRouter(),
    );

    // Then the one-off label is the completion button
    expect(r.sendToTrade).toHaveTextContent("Send to trade");
    expect(r.query.publish).toBeNull();

    // When it is clicked
    click(r.sendToTrade);

    // Then onComplete is called
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("disables Continue when the active step is primaryDisabled, and enables it once omitted", async () => {
    // Given a StepperLayout whose first (active) step has primaryDisabled
    const r = await render(
      <StepperLayout {...baseProps({ steps: makeSteps({ onePrimaryDisabled: true }) })} />,
      withRouter(),
    );

    // Then Continue is disabled
    expect(r.continue).toBeDisabled();

    // When primaryDisabled is omitted
    r.rerender(<StepperLayout {...baseProps({ steps: makeSteps() })} />);

    // Then Continue is enabled
    expect(r.continue).not.toBeDisabled();
  });

  it("disables Save when the active (last) step is primaryDisabled, and enables it once omitted", async () => {
    // Given a StepperLayout on its last step, which is primaryDisabled
    const r = await render(
      <StepperLayout {...baseProps({ steps: makeSteps({ twoPrimaryDisabled: true }), defaultStep: "stepTwo" })} />,
      withRouter(),
    );

    // Then Save is disabled
    expect(r.save).toBeDisabled();

    // When the same step becomes valid
    r.rerender(<StepperLayout {...baseProps({ steps: makeSteps(), defaultStep: "stepTwo" })} />);

    // Then Save is enabled
    expect(r.save).not.toBeDisabled();
  });

  it("uses the ai button variant for Continue when aiMode is true", async () => {
    // Given a StepperLayout in aiMode on its first step
    const r = await render(<StepperLayout {...baseProps({ aiMode: true })} />, withRouter());
    // Then Continue uses the ai variant styling
    expect(r.continue.className).toContain("aiBoldBg");
  });

  it("navigates between steps by clicking their tab on desktop", async () => {
    // Given a StepperLayout on its first step, on a desktop viewport (the test default)
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());

    // Then clicking the second step's tab navigates to it
    click(r.header_stepperTabs_tab_stepTwo);
    expect(r.stepTwoBody).toBeInTheDocument();
    click(r.header_stepperTabs_tab_stepOne);
    expect(r.body).toBeInTheDocument();
  });

  it("collapses the tabs to a non-interactive indicator bar on mobile", async () => {
    // Given a StepperLayout on a mobile viewport
    setViewport("sm");
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());

    // Then the tab collapses to its 0px indicator bar
    expect(r.header_stepperTabs_tab_stepTwo).toHaveStyle({ height: "0px" });
  });

  it("advances on Continue when the step has no onContinue", async () => {
    // Given a StepperLayout whose steps don't intercept Continue
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());
    // When Continue is clicked
    await clickAndWait(r.continue);
    // Then we advance to the next step
    expect(r.stepTwoBody).toBeInTheDocument();
  });

  it("awaits the active step's onContinue before advancing", async () => {
    // Given a first step whose onContinue resolves after a tick
    let resolveContinue: () => void = () => {};
    const onContinue = vi.fn(() => new Promise<void>((resolve) => (resolveContinue = () => resolve())));
    const steps = makeSteps();
    const r = await render(
      <StepperLayout {...baseProps({ steps: [{ ...steps[0], onContinue }, steps[1]] })} />,
      withRouter(),
    );
    // When Continue is clicked
    click(r.continue);
    // Then that step's onContinue is called, and we've not advanced yet
    expect(onContinue).toHaveBeenCalled();
    expect(r.body).toBeInTheDocument();
    // And once it resolves, we advance
    await act(async () => {
      resolveContinue();
    });
    expect(r.stepTwoBody).toBeInTheDocument();
  });

  it("stays on the active step when its onContinue returns false", async () => {
    // Given a first step whose onContinue vetoes synchronously
    const steps = makeSteps();
    const r = await render(
      <StepperLayout {...baseProps({ steps: [{ ...steps[0], onContinue: () => false }, steps[1]] })} />,
      withRouter(),
    );
    // When Continue is clicked
    await clickAndWait(r.continue);
    // Then we stay on the first step
    expect(r.body).toBeInTheDocument();
    expect(r.query.stepTwoBody).not.toBeInTheDocument();
  });

  it("scrolls to the top when the step changes, but not on mount", async () => {
    // Given a StepperLayout on its first step
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const r = await render(<StepperLayout {...baseProps()} />, withRouter());
    // Then mounting does not scroll
    expect(scrollTo).not.toHaveBeenCalled();

    // When Continue moves to the next step
    await clickAndWait(r.continue);

    // Then the new step starts at the top
    expect(r.stepTwoBody).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0 });
  });

  it("disables Continue without a tooltip when primaryDisabled is true", async () => {
    // Given a first step with primaryDisabled true
    const r = await render(
      <StepperLayout {...baseProps({ steps: makeSteps({ onePrimaryDisabled: true }) })} />,
      withRouter(),
    );

    // Then Continue is disabled and there is no tooltip
    expect(r.continue).toBeDisabled();
    expect(r.query.continue_tooltip).toBeNull();
  });

  it("shows a Beam tooltip on disabled Continue when primaryDisabled is a reason", async () => {
    // Given a first step with a primaryDisabled reason
    const r = await render(
      <StepperLayout
        {...baseProps({ steps: makeSteps({ onePrimaryDisabled: "Fill all required fields to continue." }) })}
      />,
      withRouter(),
    );

    // Then Continue is disabled and wrapped in Beam's tooltip
    expect(r.continue).toBeDisabled();
    expect(r.continue_tooltip).toHaveAttribute("title", "Fill all required fields to continue.");

    // When primaryDisabled is omitted
    r.rerender(<StepperLayout {...baseProps({ steps: makeSteps() })} />);

    // Then Continue is enabled and the tooltip is gone
    expect(r.continue).not.toBeDisabled();
    expect(r.query.continue_tooltip).toBeNull();
  });

  it("shows a Beam tooltip on disabled Complete when primaryDisabled is a reason", async () => {
    // Given a last step with a primaryDisabled reason
    const r = await render(
      <StepperLayout
        {...baseProps({
          steps: makeSteps({ twoPrimaryDisabled: "Fill all required fields to continue." }),
          defaultStep: "stepTwo",
        })}
      />,
      withRouter(),
    );

    // Then Save is disabled and wrapped in Beam's tooltip
    expect(r.save).toBeDisabled();
    expect(r.save_tooltip).toHaveAttribute("title", "Fill all required fields to continue.");
  });

  describe("useStepperLayout", () => {
    it("throws a clear error when called outside a StepperLayout", async () => {
      // Given a component calling useStepperLayout outside StepperLayout
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});

      // When rendered without a StepperLayout ancestor
      // Then it throws a clear error
      await expect(render(<TestOutsideStepper />)).rejects.toThrow(
        "useStepperLayout must be used within a StepperLayout",
      );
      spy.mockRestore();
    });

    it("exposes currentStep, currentIndex, isFirstStep, and isLastStep", async () => {
      // Given a three-step StepperLayout with a step reading useStepperLayout
      const r = await render(
        <StepperLayout
          {...baseProps({
            steps: [
              { label: "Select Template", content: <TestStepNav /> },
              { label: "Map Items", content: <TestStepNav /> },
              { label: "Summary", content: <TestStepNav /> },
            ],
          })}
        />,
        withRouter(),
      );

      // Then on the first step
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");

      // When advancing to the middle step
      await clickAndWait(r.goForward);
      expect(r.navState).toHaveTextContent("mapItems|1|false|false");

      // When advancing to the last step
      await clickAndWait(r.goForward);
      expect(r.navState).toHaveTextContent("summary|2|false|true");
    });

    it("navigates with goToStep by label or derived value", async () => {
      // Given a three-step StepperLayout starting on Summary
      const r = await render(
        <StepperLayout
          {...baseProps({
            defaultStep: "summary",
            steps: [
              { label: "Select Template", content: <TestStepNav /> },
              { label: "Map Items", content: <TestStepNav /> },
              { label: "Summary", content: <TestStepNav /> },
            ],
          })}
        />,
        withRouter(),
      );
      expect(r.navState).toHaveTextContent("summary|2|false|true");

      // When calling goToStep with a step label
      click(r.jumpByLabel);
      // Then it jumps to Map Items
      expect(r.navState).toHaveTextContent("mapItems|1|false|false");

      // When calling goToStep with a derived value
      click(r.jumpByValue);
      // Then it jumps to Select Template
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");
    });

    it("does not navigate to a disabled step with goToStep", async () => {
      // Given a StepperLayout where Map Items is disabled
      const r = await render(
        <StepperLayout
          {...baseProps({
            steps: [
              { label: "Select Template", content: <TestStepNav /> },
              { label: "Map Items", disabled: true, content: <TestStepNav /> },
              { label: "Summary", content: <TestStepNav /> },
            ],
          })}
        />,
        withRouter(),
      );

      // When calling goToStep targeting the disabled step
      click(r.jumpByLabel);

      // Then the active step does not change
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");
    });

    it("runs onContinue on goForward and respects false return", async () => {
      // Given a step whose onContinue blocks the first call and allows the second
      const onContinue = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      const r = await render(
        <StepperLayout
          {...baseProps({
            steps: [
              { label: "Select Template", onContinue, content: <TestStepNav /> },
              { label: "Map Items", content: <TestStepNav /> },
            ],
          })}
        />,
        withRouter(),
      );

      // When goForward is called and onContinue returns false
      await clickAndWait(r.goForward);
      // Then it stays on the first step
      expect(onContinue).toHaveBeenCalledTimes(1);
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");

      // When goForward is called again and onContinue returns true
      await clickAndWait(r.goForward);
      // Then it advances to the second step
      expect(onContinue).toHaveBeenCalledTimes(2);
      expect(r.navState).toHaveTextContent("mapItems|1|false|true");
    });

    it("treats goBack on the first step and goForward on the last step as no-ops", async () => {
      // Given a two-step StepperLayout
      const r = await render(
        <StepperLayout
          {...baseProps({
            steps: [
              { label: "Select Template", content: <TestStepNav /> },
              { label: "Map Items", content: <TestStepNav /> },
            ],
          })}
        />,
        withRouter(),
      );

      // When goBack is called on the first step
      click(r.goBack);
      // Then it stays on the first step
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");

      // When advancing to the last step and calling goForward again
      await clickAndWait(r.goForward);
      await clickAndWait(r.goForward);
      // Then it stays on the last step
      expect(r.navState).toHaveTextContent("mapItems|1|false|true");

      // When calling goBack from the last step
      click(r.goBack);
      // Then it returns to the first step
      expect(r.navState).toHaveTextContent("selectTemplate|0|true|false");
    });

    it("memoizes the context value across unrelated parent re-renders", async () => {
      // Given a StepperLayout whose step captures the context value identity
      const seen: StepperLayoutContextValue[] = [];
      const makeRecordedSteps = (): StepperLayoutStep[] => [
        { label: "Select Template", content: <TestContextRecorder seen={seen} /> },
        { label: "Map Items", content: <div>Second</div> },
      ];
      const r = await render(
        <StepperLayout {...baseProps({ steps: makeRecordedSteps(), title: "Title A" })} />,
        withRouter(),
      );

      // When the parent re-renders with an unrelated prop change and a fresh steps array
      r.rerender(<StepperLayout {...baseProps({ steps: makeRecordedSteps(), title: "Title B" })} />);

      // Then the context value reference is unchanged
      expect(seen.length).toBe(2);
      expect(seen[1]).toBe(seen[0]);
    });
  });
});

function TestOutsideStepper() {
  useStepperLayout();
  return null;
}

function TestStepNav() {
  const { currentStep, currentIndex, isFirstStep, isLastStep, goToStep, goBack, goForward } = useStepperLayout();
  return (
    <div>
      <div data-testid="navState">{`${currentStep}|${currentIndex}|${isFirstStep}|${isLastStep}`}</div>
      <button type="button" data-testid="jumpByLabel" onClick={() => goToStep("Map Items")}>
        Map Items
      </button>
      <button type="button" data-testid="jumpByValue" onClick={() => goToStep("selectTemplate")}>
        Select Template
      </button>
      <button type="button" data-testid="goBack" onClick={goBack}>
        Back
      </button>
      <button type="button" data-testid="goForward" onClick={() => void goForward()}>
        Forward
      </button>
    </div>
  );
}

function TestContextRecorder({ seen }: { seen: StepperLayoutContextValue[] }) {
  const ctx = useStepperLayout();
  seen.push(ctx);
  return <div>Recorded</div>;
}

function makeSteps(
  overrides: {
    onePrimaryDisabled?: StepperLayoutStep["primaryDisabled"];
    twoPrimaryDisabled?: StepperLayoutStep["primaryDisabled"];
  } = {},
): StepperLayoutStep[] {
  const { onePrimaryDisabled, twoPrimaryDisabled } = overrides;
  return [
    { label: "Step One", primaryDisabled: onePrimaryDisabled, content: <div data-testid="body">Body content</div> },
    {
      label: "Step Two",
      primaryDisabled: twoPrimaryDisabled,
      content: <div data-testid="stepTwoBody">Step two content</div>,
    },
  ];
}

function StepWithBanner() {
  usePageBanner({ type: "update", title: "Step banner" });
  return <div>First step</div>;
}

function baseProps(overrides: Partial<StepperLayoutProps> = {}): StepperLayoutProps {
  const { steps = makeSteps(), ...rest } = overrides;
  return {
    title: "Test Workflow",
    onCancel: () => {},
    onComplete: () => {},
    steps,
    ...rest,
  };
}
