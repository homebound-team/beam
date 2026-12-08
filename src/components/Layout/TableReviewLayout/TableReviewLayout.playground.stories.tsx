import type { Meta } from "@storybook/react-vite";
import { useEffect, useMemo } from "react";
import type { GridDataRow } from "src/components/Table/components/Row";
import { column } from "src/components/Table/utils/columns";
import { simpleHeader } from "src/components/Table/utils/simpleHelpers";
import { useToast } from "src/components/Toast/useToast";
import { withBeamDecorator, withDimensions, withRouter } from "src/utils/sb";
import { TableReviewLayout as TableReviewLayoutComponent } from "./TableReviewLayout";

export default {
  title: "Playground/TableReviewLayout",
  component: TableReviewLayoutComponent,
  decorators: [withBeamDecorator, withDimensions(), withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} satisfies Meta;

type HeaderRow = { kind: "header"; id: string; data: undefined };
type DataRow = { kind: "data"; id: string; data: { name: string } };
type Row = HeaderRow | DataRow;

export function WithToastVisible() {
  const columns = useMemo(() => [column<Row>({ header: "Name", data: ({ name }) => name })], []);
  const rows = useMemo<GridDataRow<Row>[]>(
    () => [
      simpleHeader,
      { kind: "data", id: "1", data: { name: "Towel / Robe Hook" } },
      { kind: "data", id: "2", data: { name: "Tissue Holder" } },
    ],
    [],
  );
  const { showToast } = useToast();
  useEffect(() => {
    showToast({ type: "error", message: "Validation failed: a takeoff line item already exists at this location." });
  }, [showToast]);

  return (
    <TableReviewLayoutComponent
      pageTitle="Review slot requests"
      breadCrumb={{ href: "/", label: "The Emerson plan" }}
      description="Review and manage slot change requests from design packages."
      closeAction={() => {}}
      tableProps={{ columns, rows }}
    />
  );
}
