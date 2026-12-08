import type { Meta } from "@storybook/react-vite";
import { useState } from "react";
import { Pagination } from "src/components/Pagination";
import { FormLines, StaticField } from "src/index";
import { samples } from "src/utils/sb";

export default {
  title: "Components/Pagination",
  component: Pagination,

  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/file/aWUE4pPeUTgrYZ4vaTYZQU/%E2%9C%A8Beam-Design-System?node-id=3214%3A10519",
    },
  },
} as Meta;

export function PageStates() {
  return (
    <>
      {samples(
        ["With pages", <RenderPagination key="999" totalRows={999} />],
        ["No pages", <RenderPagination key="0" totalRows={0} />],
        ["Only one page", <RenderPagination key="14" totalRows={14} />],
      )}
    </>
  );
}

function RenderPagination({ totalRows }: { totalRows: number }) {
  const page = useState({ pageNumber: 1, pageSize: 100 });
  return (
    <>
      <FormLines labelStyle="left" width="full">
        <StaticField label="Number of items" value={String(totalRows)} />
        <StaticField label="Current page" value={String(page[0].pageNumber)} />
      </FormLines>
      <Pagination totalCount={totalRows} page={page} />
    </>
  );
}
