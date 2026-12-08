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
 * - More than one renders a small `AvatarGroup`; each avatar's name is in its tooltip. It doesn't show `subText`.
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
  // Overrides the usual `subText` line under the content: avatars are taller than a line and spill into the cell's
  // padding, so they'd overlap it. `ImageCellLayout` puts it in the text column beside the avatar instead, and groups
  // don't show it yet (no design for it).
  const { subText, ...rest } = opts;

  if (list.length === 1) {
    const [{ src, name }] = list;
    return {
      ...rest,
      content: () => (
        <ImageCellLayout
          // The name is shown next to it, so the avatar doesn't need a tooltip.
          image={<Avatar src={src} name={name} size="sm" preventTooltip />}
          title={name}
          subText={subText}
        />
      ),
      value,
    };
  }

  return {
    ...rest,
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

type ImageCellLayoutProps = {
  image: ReactNode;
  title: string;
  subText?: ReactNode;
};

/**
 * An image followed by a title and an optional `subText` line.
 *
 * - With just a title, the image is centered on it, spilling into the cell's padding rather than growing the row.
 * - With `subText`, the image is centered beside both lines instead, so it can't overlap the second line.
 * - Flexible rows wrap each line (breaking long words), fixed rows clamp each to one. The image never shrinks.
 *
 * Renders the text itself rather than using `Avatar`'s `showName`, which has its own typography and doesn't wrap or
 * clamp. This way it matches the cell's typography, like a `textCell`.
 */
function ImageCellLayout({ image, title, subText }: ImageCellLayoutProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const lineCss = Css.mw0.if(fixed).lineClamp1.wbba.else.add("overflowWrap", "anywhere").$;
  const hasSubText = isDefined(subText) && subText !== "" && subText !== false;
  return (
    <span css={Css.df.gap1.mw0.maxw100.$}>
      {hasSubText ? <span css={Css.fs0.df.asc.$}>{image}</span> : <CenterOnFirstLine>{image}</CenterOnFirstLine>}
      <span css={Css.df.fdc.mw0.$}>
        <span css={lineCss} title={fixed ? title : undefined}>
          {title}
        </span>
        {hasSubText && (
          <span
            css={{ ...Css.xs.color(Tokens.OnSurfaceMuted).$, ...lineCss }}
            title={fixed && typeof subText === "string" ? subText : undefined}
          >
            {subText}
          </span>
        )}
      </span>
    </span>
  );
}
