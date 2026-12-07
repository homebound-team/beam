import type { Meta } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { ChipSelectField } from "src";
import type { InternalUser } from "src/components/Filters/testDomain";
import { zeroTo } from "src/utils/sb";
import { action } from "storybook/actions";

export default {
  title: "Playground/Chip Select Field",
  component: ChipSelectField,
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function PerfTest() {
  const [internalUsers, setInternalUsers] = useState<InternalUser[]>(
    zeroTo(100).map((i) => ({ id: `iu:${i}`, name: `Internal User ${i}` })),
  );
  const [createValue, setCreateValue] = useState<string>(internalUsers[0].id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onFocus = useCallback(action("onFocus"), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onBlur = useCallback(action("onBlur"), []);
  return (
    <ChipSelectField
      clearable
      label="Test"
      placeholder="+ User"
      options={internalUsers}
      value={createValue}
      onSelect={(v) => setCreateValue(v)}
      onFocus={onFocus}
      onBlur={onBlur}
      onCreateNew={async (name) => {
        const newOpt = { id: `ts:${internalUsers.length + 1}`, name };
        // Requires user to update their local state.
        setInternalUsers((prevState) => [...prevState, newOpt]);
        setCreateValue(newOpt.id);
      }}
    />
  );
}
