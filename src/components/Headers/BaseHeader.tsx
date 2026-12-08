import type { ReactNode } from "react";
import { Breadcrumbs, type BreadcrumbsProps } from "src/components/Breadcrumbs";
import { Css, Tokens } from "src/Css";
import { useDocumentTitle } from "src/hooks/useDocumentTitle";
import { pageContentPaddingX } from "src/layouts/layoutSpacing";
import { useTestIds } from "src/utils/useTestIds";

export type BaseHeaderProps = {
  title: string;
  /** Extra segment(s) for `document.title` only; not shown in the visible page heading. */
  documentTitleSuffix?: string;
  rightSlot?: ReactNode;
  breadcrumbs?: BreadcrumbsProps;
  /** Rendered 16px after the title, vertically centered with it. */
  tag?: ReactNode;
  bottomSlot?: ReactNode;
};

export function BaseHeader(props: BaseHeaderProps) {
  const { title, documentTitleSuffix, rightSlot, breadcrumbs, tag, bottomSlot, ...otherProps } = props;
  const tid = useTestIds(otherProps, "header");
  useDocumentTitle(title, documentTitleSuffix);

  const titleEl = (
    <h1 {...tid.title} css={Css.xl.color(Tokens.OnSurface).$}>
      {title}
    </h1>
  );

  return (
    <header {...tid} css={Css.df.fdc.pt3.bb.gap2.bc(Tokens.SurfaceSeparator).bgColor(Tokens.Surface).$}>
      <div
        css={{
          ...Css.df.jcsb.w100.gap1.$,
          ...pageContentPaddingX,
          ...Css.if(!bottomSlot).mb2.$,
        }}
      >
        <div css={Css.mw0.$}>
          {breadcrumbs && <Breadcrumbs {...breadcrumbs} />}
          {tag ? (
            <div css={Css.df.aic.gapPx(16).mw0.$}>
              {titleEl}
              {tag}
            </div>
          ) : (
            titleEl
          )}
        </div>
        <div css={Css.fs0.$}>{rightSlot}</div>
      </div>
      {bottomSlot}
    </header>
  );
}
