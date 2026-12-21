import { createContext, useContext } from "react";

export type StepperLayoutContextValue = {
  /** Derived value (`defaultTestId(step.label)`) of the active step. */
  currentStep: string;
  /** Zero-based index of the active step. */
  currentIndex: number;
  isFirstStep: boolean;
  isLastStep: boolean;
  /** Jump to a step by its label (e.g. `"Map items"`) or derived value (`"mapItems"`). No-op if unknown, disabled, or already active. */
  goToStep: (labelOrValue: string) => void;
  /** Move to the previous step. No-op on the first step. */
  goBack: () => void;
  /** Run the active step's `onContinue` (if set) and advance to the next step. No-op on the last step. */
  goForward: () => Promise<void>;
};

export const StepperLayoutContext = createContext<StepperLayoutContextValue | undefined>(undefined);

/**
 * Access the enclosing `StepperLayout`'s step state and navigation helpers from inside a step's `content`.
 * Throws if called outside a `StepperLayout`.
 */
export function useStepperLayout(): StepperLayoutContextValue {
  const ctx = useContext(StepperLayoutContext);
  if (!ctx) {
    throw new Error("useStepperLayout must be used within a StepperLayout");
  }
  return ctx;
}
