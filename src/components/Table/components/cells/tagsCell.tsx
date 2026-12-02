import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Tag } from "src/components/Tag";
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

/** No `aiMode`: it's per tag, so a cell can mix AI suggestions with regular tags. */
export type TagsCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "cardSlot"> & {
  /** Shows at most this many tags, then collapses the rest into a "+N" tag whose tooltip lists them. */
  max?: number;
};

/**
 * Builds a body cell for a list of secondary tags, like `TagGroup`, e.g. a project's rooms or trades.
 *
 * - Every tag is secondary, even when the list has only one, so a column looks the same row to row.
 * - Not for a single status; use `textCell`'s `status` instead.
 * - Flexible rows wrap the tags onto more lines; fixed rows keep them on one line, shrinking and truncating them.
 * - A tag with `aiMode` gets a purple outline. So does "+N" when it hides one, so a suggestion isn't lost.
 * - Repeated tags (same text) show once; the first one wins.
 * - An empty list renders the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the tags' text, joined with ", ".
 */
export function tagsCell(tags: TagsCellTag[], opts: TagsCellOpts = {}): GridCellContent {
  const { max, ...common } = opts;

  if (tags.length === 0) {
    return { ...common, content: "" };
  }

  // Tags are keyed by their text, so drop repeats; the first one wins.
  const byText = new Map<string, NormalizedTag>();
  for (const tag of tags) {
    const normalized = typeof tag === "string" ? { text: tag } : tag;
    if (!byText.has(normalized.text)) byText.set(normalized.text, normalized);
  }
  const normalized = [...byText.values()];
  return {
    ...common,
    content: () => <TagsCellContent tags={normalized} max={max} />,
    value: normalized.map((t) => t.text).join(", "),
  };
}

type NormalizedTag = { text: string; aiMode?: boolean };
type TagsCellContentProps = { tags: NormalizedTag[]; max: number | undefined };

function TagsCellContent({ tags, max }: TagsCellContentProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const tid = useTestIds({}, "tagsCell");
  // A `max` below 1 would hide every tag behind "+N", so always show at least one.
  const shown = max === undefined ? tags : tags.slice(0, Math.max(1, max));
  const hidden = tags.slice(shown.length);
  const hidesAi = hidden.some((t) => t.aiMode);
  // AI tags have a thicker border, so the tallest tag on the line sets how far to pull into the padding.
  const hasAi = shown.some((t) => t.aiMode) || hidesAi;

  return (
    <div
      {...tid}
      css={{
        ...Css.df.aic.gap1.mw0.maxw100.if(fixed).fwnw.else.fww.$,
        // Tags are taller than a line of text, so pull them into the cell's padding. The first line of tags then
        // centers on neighboring cells' first line of text, and a row of tags is as tall as a row of text.
        ...Css.my(`calc((1lh - ${tagHeight(hasAi)}px) / 2)`).$,
      }}
    >
      {shown.map(({ text, aiMode }) => (
        <Tag key={text} text={text} type={aiMode ? "ai" : undefined} variant="secondary" />
      ))}
      {hidden.length > 0 && (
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
            <Tag
              text={`+${hidden.length}`}
              type={hidesAi ? "ai" : undefined}
              variant="secondary"
              preventTooltip
              {...tid.more}
            />
          </span>
        </Tooltip>
      )}
    </div>
  );
}

/** A secondary tag's rendered height: its 16px line height, plus 2px padding and its border, top and bottom. */
function tagHeight(ai: boolean): number {
  // The AI tag's border is 2px rather than 1px.
  return 16 + 2 * 2 + (ai ? 2 : 1) * 2;
}
