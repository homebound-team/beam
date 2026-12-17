import type { FieldState } from "@homebound/form-state";
import { Observer } from "mobx-react";
import { DeprecatedToggleChipGroup, type ToggleChipGroupProps } from "src/inputs/DeprecatedToggleChipGroup";
import { defaultLabel } from "src/utils/defaultLabel";
import { useTestIds } from "src/utils/useTestIds";

/** @deprecated Do not use in new code. */
export type BoundToggleChipGroupFieldProps = Omit<ToggleChipGroupProps, "values" | "onChange" | "label"> & {
  field: FieldState<string[] | null | undefined>;
  /** Make optional so that callers can override if they want to. */
  onChange?: (values: string[]) => void;
  label?: string;
};

/**
 * Wraps `DeprecatedToggleChipGroup` and binds it to a form field.
 *
 * @deprecated Do not use in new code.
 */
export function DeprecatedBoundToggleChipGroupField(props: BoundToggleChipGroupFieldProps) {
  const { field, onChange = (value) => field.set(value), label = defaultLabel(field.key), ...others } = props;
  const testId = useTestIds(props, field.key);
  return (
    <Observer>
      {() => (
        <DeprecatedToggleChipGroup
          label={label}
          required={field.required}
          values={field.value || []}
          onChange={onChange}
          {...testId}
          {...others}
        />
      )}
    </Observer>
  );
}
