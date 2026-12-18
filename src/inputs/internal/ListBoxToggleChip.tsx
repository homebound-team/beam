import type { Key as AriaKey } from "@react-types/shared";
import type { ListState } from "react-stately";
import { DeprecatedToggleChip } from "src/components/DeprecatedToggleChip";
import { Css } from "src/Css";

type ListBoxToggleChipProps<O, V extends AriaKey> = {
  state: ListState<O>;
  option: O;
  getOptionLabel: (opt: O) => string;
  getOptionValue: (opt: O) => V;
  disabled?: boolean;
};

/** Chip used to display selections within ListBox when using the MultiSelectField */
export function ListBoxToggleChip<O, V extends AriaKey>(props: ListBoxToggleChipProps<O, V>) {
  const { state, option, getOptionLabel, getOptionValue, disabled = false } = props;
  return (
    <li css={Css.mr1.mb1.$}>
      <DeprecatedToggleChip
        text={getOptionLabel(option)}
        onClick={() => {
          state.selectionManager.toggleSelection(String(getOptionValue(option)));
        }}
        disabled={disabled}
      />
    </li>
  );
}
