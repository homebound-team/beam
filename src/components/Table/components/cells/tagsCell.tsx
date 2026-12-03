import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Tag, type TagType } from "src/components/Tag";
import { Tooltip } from "src/components/Tooltip";
import { Css } from "src/Css";
import { useTestIds } from "src/utils/useTestIds";

/** One tag in a `tagsCell`: its text, or an object to mark it as AI, e.g. a suggested option. */
export type TagsCellTag =
  | string
  | {
      text: string;
      /** Gives this tag the AI tag's purple outline. */
      aiMode?: boolean;
    };

/** A tag passed on its own, rather than in a list, can also be primary, e.g. a status. */
export type TagsCellSingleTag =
  | string
  | { text: string; variant?: "secondary"; aiMode?: boolean; type?: never }
  | {
      text: string;
      variant: "primary";
      /** Defaults to "neutral". */
      type?: TagType;
      aiMode?: never;
    };

type CommonOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "cardSlot">;

export type TagsCellOpts = CommonOpts & {
  /** Shows at most this many tags, then collapses the rest into a "+N" tag whose tooltip lists them. */
  max?: number;
};

/**
 * Builds a body cell for a list of secondary tags, like `TagGroup`, e.g. a project's rooms or trades.
 *
 * - Flexible rows wrap the tags onto more lines; fixed rows keep them on one line, shrinking and truncating them.
 * - A tag with `aiMode` gets a purple outline. So does "+N" when it hides one, so a suggestion isn't lost.
 * - Repeated tags (same text) show once; the first one wins.
 * - An empty list renders the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the tags' text, joined with ", ".
 */
export function tagsCell(tags: TagsCellTag[], opts?: TagsCellOpts): GridCellContent;
/**
 * Builds a body cell for one tag. It's secondary by default, so it matches list columns, or pass
 * `{ variant: "primary", type }` for e.g. a status.
 *
 * - `null`, `undefined` and `""` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the tag's text.
 */
export function tagsCell(tag: TagsCellSingleTag | null | undefined, opts?: CommonOpts): GridCellContent;
export function tagsCell(
  tagOrTags: TagsCellTag[] | TagsCellSingleTag | null | undefined,
  opts: TagsCellOpts = {},
): GridCellContent {
  const { max, ...common } = opts;
  const tags = Array.isArray(tagOrTags)
    ? uniqueByText(tagOrTags.map(toRenderedTag))
    : tagOrTags === null || tagOrTags === undefined
      ? []
      : [toRenderedTag(tagOrTags)];

  if (tags.length === 0 || (tags.length === 1 && tags[0].text === "")) {
    return { ...common, content: "" };
  }

  return {
    ...common,
    content: () => <TagsCellContent tags={tags} max={max} />,
    value: tags.map((t) => t.text).join(", "),
  };
}

type RenderedTag = { text: string; variant: "primary" | "secondary"; type?: TagType };

function toRenderedTag(tag: TagsCellSingleTag): RenderedTag {
  if (typeof tag === "string") return { text: tag, variant: "secondary" };
  if (tag.variant === "primary") return { text: tag.text, variant: "primary", type: tag.type };
  return { text: tag.text, variant: "secondary", type: tag.aiMode ? "ai" : undefined };
}

/** Tags are keyed by their text, so drop repeats; the first one wins. */
function uniqueByText(tags: RenderedTag[]): RenderedTag[] {
  const byText = new Map<string, RenderedTag>();
  for (const tag of tags) {
    if (!byText.has(tag.text)) byText.set(tag.text, tag);
  }
  return [...byText.values()];
}

type TagsCellContentProps = { tags: RenderedTag[]; max: number | undefined };

function TagsCellContent({ tags, max }: TagsCellContentProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const tid = useTestIds({}, "tagsCell");
  // A `max` below 1 would hide every tag behind "+N", so always show at least one.
  const shown = max === undefined ? tags : tags.slice(0, Math.max(1, max));
  const hidden = tags.slice(shown.length);
  const more: RenderedTag | undefined =
    hidden.length > 0
      ? {
          text: `+${hidden.length}`,
          variant: "secondary",
          type: hidden.some((t) => t.type === "ai") ? "ai" : undefined,
        }
      : undefined;
  // The tallest tag on the line sets how far to pull into the padding.
  const height = Math.max(...[...shown, ...(more ? [more] : [])].map(tagHeight));

  return (
    <div
      {...tid}
      css={{
        ...Css.df.aic.gap1.mw0.maxw100.if(fixed).fwnw.else.fww.$,
        // Tags are taller than a line of text, so pull them into the cell's padding. The first line of tags then
        // centers on neighboring cells' first line of text, and a row of tags is as tall as a row of text.
        ...Css.my(`calc((1lh - ${height}px) / 2)`).$,
      }}
    >
      {shown.map(({ text, variant, type }) => (
        <Tag key={text} text={text} type={type} variant={variant} />
      ))}
      {more && (
        <Tooltip
          title={
            <div css={Css.df.fdc.gapPx(2).$}>
              {hidden.map(({ text }) => (
                <span key={text}>{text}</span>
              ))}
            </div>
          }
        >
          <span css={Css.df.fs0.$}>
            <Tag text={more.text} type={more.type} variant="secondary" preventTooltip {...tid.more} />
          </span>
        </Tooltip>
      )}
    </div>
  );
}

/** A tag's rendered height: its line height, plus 2px padding and any border, top and bottom. */
function tagHeight({ variant, type }: RenderedTag): number {
  // Primary is 14px text with no border. Secondary is 16px text with a 1px border, or 2px for AI.
  if (variant === "primary") return 14 + 2 * 2;
  return 16 + 2 * 2 + (type === "ai" ? 2 : 1) * 2;
}
