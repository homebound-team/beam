import type { Meta } from "@storybook/react-vite";
import { useMemo } from "react";
import { Button } from "src/components/Button";
import { IconButton } from "src/components/IconButton";
import { FullBleed } from "src/components/Layout/FullBleed";
import { PreventBrowserScroll } from "src/components/Layout/PreventBrowserScroll";
import { ScrollableContent } from "src/components/Layout/ScrollableContent";
import { ScrollableParent } from "src/components/Layout/ScrollableParent";
import type { GridDataRow } from "src/components/Table/components/Row";
import { GridTable } from "src/components/Table/GridTable";
import type { GridColumn } from "src/components/Table/types";
import type { SimpleHeaderAndData } from "src/components/Table/utils/simpleHelpers";
import { Css } from "src/Css";
import type { ChildrenOnly } from "src/types";
import { withBeamDecorator, zeroTo } from "src/utils/sb";
import { RightPaneLayout } from "./RightPaneLayout";
import { useRightPaneActions } from "./useRightPane";

export default {
  title: "Components/Layout/RightPaneLayout/RightPaneLayout",
  component: RightPaneLayout,
  decorators: [withBeamDecorator],
} as Meta;

export function GridTableWithRightPane() {
  return (
    <TestProjectLayout>
      <ExamplePageComponent />
    </TestProjectLayout>
  );
}

function ExamplePageComponent() {
  return (
    <>
      <FullBleed>
        <header css={{ ...Css.py2.bb.bcGray200.$ }}>
          <h1 css={Css.xl.$}>Page content fixed to top</h1>
        </header>
      </FullBleed>
      <ScrollableTableExample />
    </>
  );
}

function TestProjectLayout({ children }: ChildrenOnly) {
  return (
    <PreventBrowserScroll>
      <div css={Css.df.h100.oh.$}>
        <ScrollableParent>{children}</ScrollableParent>
      </div>
    </PreventBrowserScroll>
  );
}

function ScrollableTableExample({ numCols, numRows }: { numCols?: number; numRows?: number }) {
  return (
    <ScrollableContent virtualized>
      <RightPaneLayout>
        <TableExample numCols={numCols} numRows={numRows} />
      </RightPaneLayout>
    </ScrollableContent>
  );
}

type Row = SimpleHeaderAndData<{ name: string; value: number }>;
function TableExample({ numCols = 10, numRows = 100 }: { numCols?: number; numRows?: number }) {
  const { openRightPane } = useRightPaneActions();

  const rows: GridDataRow<Row>[] = useMemo(
    () => [
      // simpleHeader,
      ...zeroTo(numRows).map((i) => ({
        kind: "data" as const,
        id: String(i),
        data: { name: `ccc ${i}`, value: i + 1 },
      })),
    ],
    [numRows],
  );
  const columns: GridColumn<Row>[] = useMemo(
    () =>
      zeroTo(numCols - 1).map((i) => ({
        header: `Header ${i + 1}`,
        data: ({ value }) =>
          i === 0 ? (
            <div>
              <Button
                label={"Open Pane"}
                onClick={() => openRightPane({ content: <TestDetailPane value={value} /> })}
              />
            </div>
          ) : (
            `Cell ${i + 1}x${value}`
          ),
        w: "200px",
        sticky: i === 0 ? "left" : undefined,
      })),
    // TODO: validate this eslint-disable. It was automatically ignored as part of https://app.shortcut.com/homebound-team/story/40033/enable-react-hooks-exhaustive-deps-for-react-projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [numCols],
  );

  return <GridTable as={"virtual"} stickyHeader columns={columns} rows={rows} style={{ rowHeight: "fixed" }} />;
}

function TestDetailPane({ value }: { value: number }) {
  const { closeRightPane } = useRightPaneActions();

  return (
    <div css={Css.df.fdc.h100.$}>
      <div css={Css.df.jcsb.p2.aic.bb.$}>
        <h2 css={Css.py2.$}>Detail Pane {value}</h2>
        <div>
          <IconButton icon={"x"} onClick={() => closeRightPane()} />
        </div>
      </div>
      <ScrollableParent>
        <ScrollableContent virtualized={true}>
          <nav>
            <ul css={Css.listReset.df.fdc.gap5.mt2.p2.$}>
              {zeroTo(20).map((i) => (
                <li key={i}>scroll items</li>
              ))}
              <li>Bottom!</li>
            </ul>
          </nav>
        </ScrollableContent>
      </ScrollableParent>
    </div>
  );
}
