import { Avatar } from "src/components/Avatar/Avatar";
import { AvatarGroup } from "src/components/Avatar/AvatarGroup";
import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { CenterOnFirstLine } from "src/components/Table/components/cells/CenterOnFirstLine";
import { Css } from "src/Css";
import { isDefined } from "src/utils/helpers";

export type AvatarCellAvatar = { src?: string; name: string };

export type AvatarCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "aiMode" | "cardSlot">;

/**
 * Builds a body cell for one person or several.
 *
 * - One avatar renders a small `Avatar` followed by the person's name.
 * - More than one renders a small `AvatarGroup`; each avatar's name is in its tooltip.
 * - `null`, `undefined` and `[]` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the names, joined with ", ".
 */
export function avatarCell(
  avatars: AvatarCellAvatar | AvatarCellAvatar[] | null | undefined,
  opts: AvatarCellOpts = {},
): GridCellContent {
  const list = !isDefined(avatars) ? [] : Array.isArray(avatars) ? avatars : [avatars];

  if (list.length === 0) {
    return { ...opts, content: "" };
  }

  const value = list.map((a) => a.name).join(", ");

  if (list.length === 1) {
    const [{ src, name }] = list;
    return { ...opts, content: () => <SingleAvatar src={src} name={name} />, value };
  }

  return {
    ...opts,
    content: () => (
      <CenterOnFirstLine>
        <AvatarGroup avatars={list.map(({ src, name }) => ({ src, name }))} size="sm" />
      </CenterOnFirstLine>
    ),
    value,
    // Past 8 avatars, `AvatarGroup` shows a "+ N more" button, which can't sit inside the row's link.
    ...(list.length > 8 && { wrapAction: false }),
  };
}

/**
 * Flexible rows wrap the name (breaking long words), fixed rows clamp it to one line; the avatar never shrinks.
 *
 * Renders the name itself rather than using `Avatar`'s `showName`, which sets it in semibold `sm` text and doesn't
 * wrap or clamp it. This way it matches the cell's typography, like a `textCell`.
 */
function SingleAvatar({ src, name }: AvatarCellAvatar) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  return (
    <span css={Css.df.gap1.mw0.maxw100.$}>
      <CenterOnFirstLine>
        {/* The name is shown next to it, so the avatar doesn't need a tooltip. */}
        <Avatar src={src} name={name} size="sm" preventTooltip />
      </CenterOnFirstLine>
      <span
        css={Css.mw0.if(fixed).lineClamp1.wbba.else.add("overflowWrap", "anywhere").$}
        title={fixed ? name : undefined}
      >
        {name}
      </span>
    </span>
  );
}
