import type { IconKey } from "src/components/Icon";
import { Tag } from "src/components/Tag";
import { maybeTooltip } from "src/components/Tooltip";
import { Css, Tokens } from "src/Css";
import { useTestIds } from "src/utils/useTestIds";

export type TagGroupItem = {
  text: string;
  preventTooltip?: boolean;
} & ({ iconOnly?: false; icon?: IconKey } | { iconOnly: true; icon: IconKey });

export type TagGroupProps = {
  tags: TagGroupItem[];
  /** Caps visible tags and shows `+ N` for the rest (`true` uses 4). Avoids hiding a single tag, so up to `limit + 1` show in full. */
  maxTags?: true | number;
};

/** Renders a wrapping list of secondary tags, with optional `+ N` overflow truncation. */
export function TagGroup(props: TagGroupProps) {
  const { tags, maxTags, ...otherProps } = props;
  const tid = useTestIds(otherProps, "tagGroup");

  const limit = maxTags === true ? defaultMaxTags : maxTags;
  // Never hide just 1 tag for "+ 1": only truncate when at least 2 tags would overflow.
  const shouldTruncate = limit !== undefined && tags.length > limit + 1;
  const visibleTags = shouldTruncate ? tags.slice(0, limit) : tags;
  const hiddenTags = shouldTruncate ? tags.slice(limit) : [];
  const hideTooltip = hiddenTags.length >= minHiddenWithoutTooltip;

  const overflowTooltip =
    !hideTooltip && hiddenTags.length > 0 ? (
      <div>
        {keyTags(hiddenTags).map(({ key, tag }) => (
          <div key={key}>{tag.text}</div>
        ))}
      </div>
    ) : undefined;

  return (
    <div {...tid} css={Css.df.aic.fww.gap1.$}>
      {keyTags(visibleTags).map(({ key, tag }) => (
        <Tag key={key} {...tag} variant="secondary" />
      ))}
      {hiddenTags.length > 0 &&
        maybeTooltip({
          ...tid.overflowTooltip,
          title: overflowTooltip,
          children: (
            <span {...tid.overflow} css={Css.xsSb.fs0.color(hideTooltip ? Tokens.OnSurface : Tokens.TextLinkDefault).$}>
              + {hiddenTags.length}
            </span>
          ),
        })}
    </div>
  );
}

const defaultMaxTags = 4;
const minHiddenWithoutTooltip = 10;

/** Keys each tag by its text plus how many times that text came before, so repeated text stays unique. */
function keyTags(tags: TagGroupItem[]): { key: string; tag: TagGroupItem }[] {
  const seen = new Map<string, number>();
  return tags.map((tag) => {
    const occurrence = seen.get(tag.text) ?? 0;
    seen.set(tag.text, occurrence + 1);
    return { key: `${tag.text}-${occurrence}`, tag };
  });
}
