import { useCallback, useRef, useState } from "react";
import type { TextFieldBaseProps } from "src/inputs/TextFieldBase";
import { type Value, valueToKey } from "src/inputs/Value";

/** The display half of AI mode, ready to spread onto `TextFieldBase`. */
export type AiProposalProps = Pick<
  TextFieldBaseProps<any>,
  "proposedValue" | "originalValue" | "onUserEdit" | "onUserBlur"
>;

export type UseAiProposalResult<V> = {
  /** The value the field should render and edit — the proposal until the user types. */
  effectiveValue: V | undefined;
  /** The proposal is showing: there is one and the user hasn't edited yet. */
  isAiMode: boolean;
  /** The props `TextFieldBase` needs, already gated on where the user is in reviewing the proposal. */
  proposalProps: AiProposalProps;
  /** The on-record values a list proposal removes, shown until the same point `originalValue` is. Undefined for a non-list or when none are removed. */
  removedValues: V | undefined;
};

/**
 * Drives a field's "AI mode": the proposal becomes the field's effective value — displayed and handed
 * to its input — while the on-record value is rendered struck through below it.
 *
 * The two halves end at different times, on purpose. The AI styling drops as soon as the user types,
 * so they see their own text normally, but the struck original stays until they leave the field so it
 * remains a reference while they edit over the proposal.
 *
 * Both are driven by events rather than by watching `value`, because a user rejecting a proposal by
 * re-entering the on-record value produces no change to `value` at all — there is nothing to observe.
 *
 * A proposal that matches what is already on record has no original worth striking through, so we
 * skip it. That is how creation flows arrive: the entity is created from the agent's own values, so
 * `value` already equals the proposal by the time the user reviews it.
 */
export function useAiProposal<V>(
  value: V | undefined,
  proposedValue: V | undefined,
  /** Turns a `V` into display text; fields whose value isn't already a string pass their own. */
  format: (value: V) => string | undefined = String,
): UseAiProposalResult<V> {
  // Pinned, because it stays on screen while the user types over the proposal — reading `value` would
  // strike through their own in-progress edit.
  const originalValue = useRef(value);
  const [hasTyped, setHasTyped] = useState(false);
  const [isReviewed, setIsReviewed] = useState(false);
  const onUserEdit = useCallback(() => setHasTyped(true), []);
  // Leaving the field after an edit is what retires the original; a bare tab-through leaves it alone.
  const onUserBlur = useCallback(() => setIsReviewed((wasReviewed) => wasReviewed || hasTyped), [hasTyped]);

  const hasProposal = proposedValue !== undefined;
  const isAiMode = hasProposal && !hasTyped;

  // Compared as display text, so each field's own formatting decides what counts as "the same",
  // i.e. two `PlainDate`s or two option lists that read identically.
  const proposedText = hasProposal ? format(proposedValue as V) : undefined;
  // A list strikes only the values the proposal removes. An empty removal means nothing to strike.
  const removed = hasProposal ? removedValues(originalValue.current, proposedValue as V) : undefined;
  const originalText = removed !== undefined && !isEmptyList(removed) ? format(removed) : undefined;
  const isUnchanged = originalText === proposedText;
  const showOriginal = hasProposal && !isReviewed && !isUnchanged;

  return {
    effectiveValue: isAiMode ? proposedValue : value,
    isAiMode,
    proposalProps: {
      proposedValue: isAiMode ? proposedText : undefined,
      originalValue: showOriginal ? originalText : undefined,
      onUserEdit,
      onUserBlur,
    },
    removedValues: showOriginal && Array.isArray(removed) && removed.length > 0 ? removed : undefined,
  };
}

/** The part of `original` that `proposed` removes. For lists, that is the values missing from `proposed`; otherwise the whole original. */
function removedValues<V>(original: V | undefined, proposed: V): V | undefined {
  if (!Array.isArray(original) || !Array.isArray(proposed)) return original;
  const kept = new Set(proposed.map((value) => valueToKey(value as Value)));
  return original.filter((value) => !kept.has(valueToKey(value as Value))) as V;
}

function isEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}
