import type { Meta } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { IconButton } from "src/components/IconButton";
import { Css, Tokens } from "src/Css";
import { FormLines } from "src/forms/FormLines";
import {
  Button,
  FullBleed,
  PreventBrowserScroll,
  ScrollableContent,
  ScrollableFooter,
  ScrollableParent,
} from "src/index";
import { NumberField } from "src/inputs/NumberField";
import type { ChildrenOnly } from "src/types";
import { withBeamDecorator, withDimensions, withRouter, zeroTo } from "src/utils/sb";
import { TableExample } from "src/utils/sbComponents";

export default {
  title: "Playground/Layout",
  component: ScrollableParent,
  decorators: [withBeamDecorator, withDimensions(), withRouter()],
  parameters: { layout: "fullscreen", chromatic: { disableSnapshot: true } },
} as Meta;

export function EditableTableSize() {
  const [rows, setRows] = useState<number>(100);
  const [cols, setCols] = useState<number>(30);

  return (
    <TestProjectLayout>
      <TestHeader title="Change Event - Mud Room" />
      <div css={Css.py1.$}>
        <FormLines width="sm">
          <NumberField label="Number of rows" value={rows} onChange={(n) => n && setRows(n)} compact />
          <NumberField label="Number of columns" value={cols} onChange={(n) => n && setCols(n)} compact />
        </FormLines>
      </div>
      <ScrollableContent>
        <ScrollableTableExample numCols={cols} numRows={rows} />
      </ScrollableContent>
    </TestProjectLayout>
  );
}

export function VirtualizedScrolling() {
  return (
    <TestProjectLayout>
      <VirtualizedPage />
    </TestProjectLayout>
  );
}

export function WithFooter() {
  return (
    <TestProjectLayout>
      <TestHeader title="Enter Bid Information" />
      <ScrollableContent virtualized>
        <TableExample virtualized numCols={20} numRows={200} />
      </ScrollableContent>
      <ScrollableFooter>
        <div css={Css.df.aic.jcfe.gap2.bgWhite.bt.bcGray200.px3.py2.bshBasic.$}>
          <Button variant="quaternary" size="lg" label="Cancel" onClick={() => {}} />
          <Button size="lg" label="Save" onClick={() => {}} />
        </div>
      </ScrollableFooter>
    </TestProjectLayout>
  );
}

export function WithoutScrollableParent() {
  return (
    <PreventBrowserScroll>
      <TestTopNav />
      <TestHeader title="Change Event - Mud Room" />
      <p css={Css.py1.$}>
        This is page "forgot" to use the "ScrollableParent" component, though still can scroll thanks to an overflow
        auto fallback.
      </p>
      <TableExample />
    </PreventBrowserScroll>
  );
}

export function WithoutScrollableContent() {
  return (
    <TestLayout>
      <TestHeader title="Change Event - Mud Room" />
      <p css={Css.py1.$}>
        This is page "forgot" to use the "ScrollableContent" component, though still can scroll thanks to an overflow
        auto fallback.
      </p>
      <TableExample />
    </TestLayout>
  );
}

export function ScrollableParentFallback() {
  return (
    <TestProjectLayout>
      <TestHeader title="Change Event - Mud Room" />
      <p css={Css.py1.$}>
        This is page "forgot" to use the "ScrollableContent" component and lives within a layout that disables the
        scrolling fallback from "PreventBrowserScroll". Instead, it utilizes the fallback from within the
        ScrollableParent component.
      </p>
      <TableExample />
    </TestProjectLayout>
  );
}

function ScrollableTableExample({ numCols, numRows }: { numCols?: number; numRows?: number }) {
  return (
    <ScrollableContent>
      <TableExample numCols={numCols} numRows={numRows} />
    </ScrollableContent>
  );
}

function VirtualizedPage() {
  return (
    <>
      <TestHeader title="Change Event - Mud Room" />
      <p css={Css.py2.$}>Content above the table</p>
      {/*
        Use `ScrollableContent virtualized` whenever a `GridTable as="virtual"` lives inside a
        `ScrollableParent` layout. That keeps the page-level header pinned above the scroll area and
        lets react-virtuoso reuse the same bounded scroll container instead of creating a second one.
      */}
      <ScrollableContent virtualized>
        <TableExample virtualized numCols={30} />
      </ScrollableContent>
    </>
  );
}

function TestLayout({ children }: ChildrenOnly) {
  return (
    <PreventBrowserScroll>
      <TestTopNav />
      <ScrollableParent px={3}>{children}</ScrollableParent>
    </PreventBrowserScroll>
  );
}

function TestProjectLayout({ children }: ChildrenOnly) {
  return (
    <PreventBrowserScroll>
      <TestTopNav />
      {/* Required to use `overflowHidden` to prevent the `PreventBrowserScroll`'s scrollbar from kicking in,
          which would scroll both the side nav and the main content at the same time. */}
      <div css={Css.df.oh.h100.$}>
        <TestSideNav />
        <ScrollableParent px={3}>{children}</ScrollableParent>
      </div>
    </PreventBrowserScroll>
  );
}

function TestTopNav() {
  return <nav css={Css.hPx(56).w100.bgGray800.white.df.aic.px3.fs0.mh0.sticky.top0.z1.$}>Top Level Navigation</nav>;
}

function TestSideNav() {
  const [showNav, setShowNav] = useState(true);
  return (
    <ScrollableParent xss={Css.transition.br.bcGray200.fg0.fs0.wPx(224).if(!showNav).mlPx(-186).$} px={2}>
      <div css={Css.relative.$}>
        <div css={Css.absolute.top1.rightPx(-12).bgColor(Tokens.Surface).df.aic.jcc.$}>
          <IconButton icon={showNav ? "menuClose" : "menuOpen"} onClick={() => setShowNav(!showNav)} />
        </div>
        {showNav && (
          <>
            <FullBleed>
              <h2 css={Css.bb.bcGray200.py3.$}>Scrollable Side Navigation</h2>
            </FullBleed>
            <ScrollableContent>
              <nav>
                <ul css={Css.listReset.df.fdc.gap5.mt2.$}>
                  {zeroTo(20).map((i) => (
                    <li key={i}>Side Navigation Item</li>
                  ))}
                  <li>Bottom!</li>
                </ul>
              </nav>
            </ScrollableContent>
          </>
        )}
      </div>
    </ScrollableParent>
  );
}

function TestHeader({ title }: { title: ReactNode }) {
  return (
    <FullBleed>
      <header css={{ ...Css.py2.bb.bcGray200.$ }}>
        <h1 css={Css.xl.$}>{title}</h1>
      </header>
    </FullBleed>
  );
}
