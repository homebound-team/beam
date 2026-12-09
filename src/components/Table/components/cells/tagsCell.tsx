import { ButtonModal } from "src/components/ButtonModal";
import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Tag, tagHeightPx, type TagType } from "src/components/Tag";
import { Css } from "src/Css";
import type { Maybe } from "src/types";
import { isDefined } from "src/utils/helpers";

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

export type TagsCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "cardSlot">;

/**
 * Builds a body cell for a list of secondary tags, like `TagGroup`, e.g. a project's rooms or trades.
 *
 * - Shows up to 6 tags. The rest collapse into a "+ N" link, which opens them.
 * - Flexible rows wrap the tags onto more lines; fixed rows keep them on one line, shrinking and truncating them.
 * - A tag with `aiMode` gets a purple outline.
 * - Repeated tags (same text) show once; the first one wins.
 * - An empty list renders the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is every tag's text, joined with ", ".
 */
export function tagsCell(tags: TagsCellTag[], opts?: TagsCellOpts): GridCellContent;
/**
 * Builds a body cell for one tag. It's secondary by default, so it matches list columns, or pass
 * `{ variant: "primary", type }` for e.g. a status.
 *
 * - `null`, `undefined` and `""` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the tag's text.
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
    // "+ N" is a button, which can't sit inside the row's link.
    ...(tags.length > maxTags && { wrapAction: false }),
  };
}

/** Lists show at most this many tags, then "+ N". */
const maxTags = 6;

type NormalizedTag = { text: string; variant: "primary" | "secondary"; type?: TagType };

function normalizeTag(tag: TagsCellSingleTag): NormalizedTag {
  if (typeof tag === "string") return { text: tag, variant: "secondary" };
  if (tag.variant === "primary") return { text: tag.text, variant: "primary", type: tag.type };
  return { text: tag.text, variant: "secondary", type: tag.aiMode ? "ai" : undefined };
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
  const fixed = wrap === false;
  const shown = tags.slice(0, maxTags);
  const hidden = tags.slice(maxTags);

  return (
    <div
      css={{
        ...Css.df.aic.gap1.mw0.maxw100.if(fixed).fwnw.else.fww.$,
        // Tags are taller than a line of text, so pull them into the cell's padding. The first line of tags then
        // centers on neighboring cells' first line of text, and a row of tags is as tall as a row of text.
        ...Css.my(`calc((1lh - ${tagHeightPx}px) / 2)`).$,
      }}
    >
      {shown.map(({ text, variant, type }) => (
        <Tag key={text} text={text} type={type} variant={variant} />
      ))}
      {hidden.length > 0 && (
        <span css={Css.df.fs0.xsSb.$}>
          <ButtonModal
            trigger={{ label: `+ ${hidden.length}`, variant: "text" }}
            hideEndAdornment
            content={
              <div css={Css.df.fdc.aifs.gap1.$}>
                {hidden.map(({ text, variant, type }) => (
                  <Tag key={text} text={text} type={type} variant={variant} />
                ))}
              </div>
            }
          />
        </span>
      )}
    </div>
  );
}
