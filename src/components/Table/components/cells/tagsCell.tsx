import { useLayoutEffect, useResizeObserver } from "@react-aria/utils";
import { type ReactNode, type RefObject, useCallback, useRef, useState } from "react";
import { ButtonModal } from "src/components/ButtonModal";
import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Tag, tagHeightPx, type TagType } from "src/components/Tag";
import { Css } from "src/Css";
import type { Maybe } from "src/types";
import { isDefined } from "src/utils/helpers";

/** One tag in a `tagsCell`: its text, or an object to mark it as AI (e.g. a suggested option) or give it a tooltip. */
export type TagsCellTag =
  | string
  | {
      text: string;
      /** Gives this tag the AI tag's purple outline. */
      aiMode?: boolean;
      /** Shown on hover instead of the tag's own tooltip (its full text, when truncated), e.g. a code's label. */
      tooltip?: ReactNode;
    };

/** A tag passed on its own, rather than in a list, can also be primary, e.g. a status. */
export type TagsCellSingleTag =
  | string
  | { text: string; variant?: "secondary"; aiMode?: boolean; type?: never; tooltip?: ReactNode }
  | {
      text: string;
      variant: "primary";
      /** Defaults to "neutral". */
      type?: TagType;
      aiMode?: never;
      /** Shown on hover instead of the tag's own tooltip (its full text, when truncated), e.g. a status's reason. */
      tooltip?: ReactNode;
    };

export type TagsCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "cardSlot">;

/**
 * Builds a body cell for a list of secondary tags, like `TagGroup`, e.g. a project's rooms or trades.
 *
 * - Shows up to 6 tags. The rest collapse into a "+ N" link, which opens them.
 * - Flexible rows wrap the tags onto more lines. Fixed rows keep them on one line: they show the tags that fit whole and
 *   collapse the rest into "+ N", and truncate the first tag if not even it fits.
 * - With more than one tag, the cell stays out of the row's link (`wrapAction: false`), since "+ N" is a button.
 * - A tag with `aiMode` gets a purple outline.
 * - A tag's `tooltip` replaces its own (its full text, when truncated), e.g. to show a label for a code. Avoid it with
 *   the cell's `tooltip` option, which would wrap the tag's tooltip in another.
 * - Repeated tags (same text) show once; the first one wins.
 * - An empty list renders the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is every tag's text, joined with ", ", not their tooltips.
 */
export function tagsCell(tags: TagsCellTag[], opts?: TagsCellOpts): GridCellContent;
/**
 * Builds a body cell for one tag. It's secondary by default, so it matches list columns, or pass
 * `{ variant: "primary", type }` for e.g. a status.
 *
 * - A `tooltip` replaces the tag's own (its full text, when truncated), e.g. to explain a status.
 * - `null`, `undefined` and `""` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the tag's text, not its tooltip.
 */
export function tagsCell(tag: Maybe<TagsCellSingleTag>, opts?: TagsCellOpts): GridCellContent;
export function tagsCell(
  tagOrTags: Maybe<TagsCellTag[] | TagsCellSingleTag>,
  opts: TagsCellOpts = {},
): GridCellContent {
  const tags = Array.isArray(tagOrTags)
    ? uniqueByText(tagOrTags.map(normalizeTag))
    : isDefined(tagOrTags)
      ? [normalizeTag(tagOrTags)]
      : [];

  if (tags.length === 0 || (tags.length === 1 && tags[0].text === "")) {
    return { ...opts, content: "" };
  }

  return {
    ...opts,
    content: () => <TagsCellContent tags={tags} />,
    value: tags.map((t) => t.text).join(", "),
    // "+ N" is a button, which can't sit inside the row's link. Fixed rows collapse whatever doesn't fit into it, which
    // isn't known until it renders, so any list of more than one tag might show it.
    ...(tags.length > 1 && { wrapAction: false }),
  };
}

/** Lists show at most this many tags, then "+ N". */
const maxTags = 6;

type NormalizedTag = { text: string; variant: "primary" | "secondary"; type?: TagType; tooltip?: ReactNode };

function normalizeTag(tag: TagsCellSingleTag): NormalizedTag {
  if (typeof tag === "string") return { text: tag, variant: "secondary" };
  const { text, tooltip } = tag;
  if (tag.variant === "primary") return { text, variant: "primary", type: tag.type, tooltip };
  return { text, variant: "secondary", type: tag.aiMode ? "ai" : undefined, tooltip };
}

/** Tags are keyed by their text, so drop repeats; the first one wins. */
function uniqueByText(tags: NormalizedTag[]): NormalizedTag[] {
  const byText = new Map<string, NormalizedTag>();
  for (const tag of tags) {
    if (!byText.has(tag.text)) byText.set(tag.text, tag);
  }
  return [...byText.values()];
}

function TagsCellContent({ tags }: { tags: NormalizedTag[] }) {
  const { wrap } = usePresentationContext();
  return wrap === false ? <FixedTagsCellContent tags={tags} /> : <TagsRow tags={tags} shown={maxTags} fixed={false} />;
}

/**
 * Fixed rows have one line for the tags, so show as many whole tags as fit and collapse the rest into "+ N". If not
 * even the first tag fits, it truncates.
 *
 * It measures every tag (and the "+ N") at full width in a hidden copy, then re-counts whenever the cell resizes.
 */
function FixedTagsCellContent({ tags }: { tags: NormalizedTag[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  // Until measured, show what flexible rows would, i.e. up to `maxTags`.
  const [shown, setShown] = useState(Math.min(tags.length, maxTags));

  const recount = useCallback(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;
    const children = [...measure.children] as HTMLElement[];
    const tagWidths = children.slice(0, -1).map((el) => el.offsetWidth);
    const moreWidth = children[children.length - 1].offsetWidth;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    setShown(fitTagCount(tagWidths, moreWidth, gap, row.clientWidth));
  }, []);

  useLayoutEffect(recount, [recount, tags]);
  useResizeObserver({ ref: rowRef, onResize: recount });

  return (
    <TagsRow tags={tags} shown={shown} fixed rowRef={rowRef}>
      {/* Absolutely positioned, so it doesn't take up room in the row, and hidden from view and screen readers. It's
          clipped to nothing, or its full width would widen the table's scroll area. */}
      <div aria-hidden css={Css.absolute.top0.left0.w0.h0.oh.vh.$}>
        {/* `max-content`, so the tags keep their full width rather than shrinking to fit the clip. */}
        <div ref={measureRef} css={Css.df.wsnw.w("max-content").$}>
          {tags.map(({ text, variant, type }) => (
            <Tag key={text} text={text} type={type} variant={variant} preventTooltip data-testid="tagMeasure" />
          ))}
          {/* "+ N" is widest when only the first tag shows. */}
          <span css={moreCss}>{moreLabel(tags.length - 1)}</span>
        </div>
      </div>
    </TagsRow>
  );
}

/**
 * How many of the tags fit in `available` px on one line: as many as fit whole, leaving room for "+ N" if any are
 * left over. At least one shows (truncated, if it's too wide on its own), and at most `maxTags`.
 */
export function fitTagCount(tagWidths: number[], moreWidth: number, gap: number, available: number): number {
  for (let count = Math.min(tagWidths.length, maxTags); count > 1; count--) {
    const tagsWidth = tagWidths.slice(0, count).reduce((sum, w) => sum + w, 0) + gap * (count - 1);
    const needed = count < tagWidths.length ? tagsWidth + gap + moreWidth : tagsWidth;
    if (needed <= available) return count;
  }
  return Math.min(tagWidths.length, 1);
}

type TagsRowProps = {
  tags: NormalizedTag[];
  /** How many tags to show; the rest collapse into "+ N". */
  shown: number;
  fixed: boolean;
  rowRef?: RefObject<HTMLDivElement | null>;
  children?: ReactNode;
};

function TagsRow({ tags, shown, fixed, rowRef, children }: TagsRowProps) {
  const visible = tags.slice(0, shown);
  const hidden = tags.slice(shown);
  return (
    <div
      ref={rowRef}
      css={{
        ...Css.df.aic.gap1.mw0.maxw100.if(fixed).relative.fwnw.else.fww.$,
        // Tags are taller than a line of text, so pull them into the cell's padding. The first line of tags then
        // centers on neighboring cells' first line of text, and a row of tags is as tall as a row of text.
        ...Css.my(`calc((1lh - ${tagHeightPx}px) / 2)`).$,
      }}
    >
      {visible.map(({ text, variant, type, tooltip }, i) => {
        const tag = <Tag key={text} text={text} type={type} variant={variant} tooltip={tooltip} />;
        if (!fixed) return tag;
        // Fixed rows set `white-space: nowrap` on the cell, which stops a tag's text from truncating. Only the first
        // tag truncates (when it's too wide on its own); the rest only show when they fit whole.
        return (
          <span key={text} css={Css.df.if(i === 0).mw0.wsn.else.fs0.$}>
            {tag}
          </span>
        );
      })}
      {hidden.length > 0 && (
        <span css={moreCss}>
          <ButtonModal
            trigger={{ label: moreLabel(hidden.length), variant: "text" }}
            hideEndAdornment
            content={
              <div css={Css.df.fdc.aifs.gap1.$}>
                {hidden.map(({ text, variant, type, tooltip }) => (
                  <Tag key={text} text={text} type={type} variant={variant} tooltip={tooltip} />
                ))}
              </div>
            }
          />
        </span>
      )}
      {children}
    </div>
  );
}

const moreCss = Css.df.fs0.xsSb.$;

function moreLabel(count: number): string {
  return `+ ${count}`;
}
