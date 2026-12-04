import type { ReactNode } from "react";
import { Avatar } from "src/components/Avatar/Avatar";
import { AvatarGroup } from "src/components/Avatar/AvatarGroup";
import { usePresentationContext } from "src/components/PresentationContext";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { CenterOnFirstLine } from "src/components/Table/components/cells/CenterOnFirstLine";
import { Css, Tokens } from "src/Css";
import { isDefined } from "src/utils/helpers";

export type AvatarCellAvatar = { src?: string; name: string };

/**
 * Builds a body cell for one person or several.
 *
 * - One avatar renders a small `Avatar` followed by the person's name, with any `subText` under the name.
 * - More than one renders a small `AvatarGroup`; each avatar's name is in its tooltip, and any `subText` follows it.
 * - `null`, `undefined` and `[]` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the names, joined with ", ".
 */
export function avatarCell(
  avatars: AvatarCellAvatar | AvatarCellAvatar[] | null | undefined,
  opts: CellBuilderOpts = {},
): GridCellContent {
  const list = !isDefined(avatars) ? [] : Array.isArray(avatars) ? avatars : [avatars];

  if (list.length === 0) {
    return { ...opts, content: "" };
  }

  const value = list.map((a) => a.name).join(", ");
  // Avatars are taller than a line and spill into the cell's padding, so they'd overlap the cell's own `subText`
  // line. Render it in the text column beside them instead.
  const { subText, ...rest } = opts;

  if (list.length === 1) {
    const [{ src, name }] = list;
    return {
      ...rest,
      content: () => (
        <AvatarLockup
          // The name is shown next to it, so the avatar doesn't need a tooltip.
          avatar={<Avatar src={src} name={name} size="sm" preventTooltip />}
          name={name}
          subText={subText}
        />
      ),
      value,
    };
  }

  return {
    ...rest,
    content: () => (
      <AvatarLockup
        avatar={<AvatarGroup avatars={list.map(({ src, name }) => ({ src, name }))} size="sm" />}
        subText={subText}
      />
    ),
    value,
    // Past 8 avatars, `AvatarGroup` shows a "+ N more" button, which can't sit inside the row's link.
    ...(list.length > 8 && { wrapAction: false }),
  };
}

type AvatarLockupProps = { avatar: ReactNode; name?: string; subText?: ReactNode };

/**
 * The avatar(s), then a text column with the name and/or `subText`. Flexible rows wrap the text (breaking long words),
 * fixed rows clamp each line to one; the avatar never shrinks.
 *
 * Renders the name itself rather than using `Avatar`'s `showName`, which sets it in semibold `sm` text and doesn't
 * wrap or clamp it. This way it matches the cell's typography, like a `textCell`.
 */
function AvatarLockup({ avatar, name, subText }: AvatarLockupProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const clamp = Css.if(fixed).lineClamp1.wbba.else.add("overflowWrap", "anywhere").$;
  const hasSubText = isDefined(subText) && subText !== "" && subText !== false;
  if (!name && !hasSubText) return <CenterOnFirstLine>{avatar}</CenterOnFirstLine>;
  return (
    <span css={Css.df.gap1.mw0.maxw100.$}>
      <CenterOnFirstLine>{avatar}</CenterOnFirstLine>
      <span css={Css.df.fdc.mw0.$}>
        {name && (
          <span css={clamp} title={fixed ? name : undefined}>
            {name}
          </span>
        )}
        {hasSubText && (
          <span
            css={{ ...Css.xs.color(Tokens.OnSurfaceMuted).$, ...clamp }}
            title={fixed && typeof subText === "string" ? subText : undefined}
          >
            {subText}
          </span>
        )}
      </span>
    </span>
  );
}
