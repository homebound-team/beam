import { useLayoutEffect, useResizeObserver } from "@react-aria/utils";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Avatar } from "src/components/Avatar/Avatar";
import { AvatarGroup } from "src/components/Avatar/AvatarGroup";
import { Icon } from "src/components/Icon";
import { usePresentationContext } from "src/components/PresentationContext";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { CenterOnFirstLine } from "src/components/Table/components/cells/CenterOnFirstLine";
import { Css, Tokens } from "src/Css";
import type { Maybe } from "src/types";
import { isDefined } from "src/utils/helpers";

/** One image and the name beside it, e.g. a person for `avatarCell`, or a plan and its photo for `lockupCell`. */
export type ImageCellItem = {
  /** Image URL. Missing or broken images fall back to initials (`avatarCell`) or a placeholder (`lockupCell`). */
  src?: string;
  name: string;
};

/**
 * Builds a body cell for one person or several.
 *
 * - One avatar renders a small `Avatar` followed by the person's name, with any `subText` under the name.
 * - More than one renders a small `AvatarGroup`; each avatar's name is in its tooltip. It doesn't show `subText`.
 * - `null`, `undefined` and `[]` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the names, joined with ", ".
 */
export function avatarCell(
  avatars: Maybe<ImageCellItem | ImageCellItem[]>,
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

/**
 * Builds a body cell with a small photo beside a semibold name, e.g. a plan's elevation photo and name, with any
 * `subText` (e.g. the plan's product type) under the name. It identifies the row, so it's usually the table's first
 * column.
 *
 * - Unlike other cells, the `subText` is regular text at the cell's size, not smaller and muted. It stays regular in
 *   `aiMode`, which only styles the name.
 * - `null` and `undefined` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the name.
 */
export function lockupCell(item: Maybe<ImageCellItem>, opts: CellBuilderOpts = {}): GridCellContent {
  if (!isDefined(item)) {
    return { ...opts, content: "" };
  }
  const { src, name } = item;
  // Like `avatarCell`, `ImageCellLayout` puts the `subText` beside the photo rather than under the whole cell.
  const { subText, ...rest } = opts;
  return {
    ...rest,
    content: () => (
      <ImageCellLayout
        // Keyed so a new image gets another chance to load after a broken one.
        image={<Photo key={src} src={src} />}
        title={name}
        subText={subText}
        lockup
      />
    ),
    value: name,
  };
}

type ImageCellLayoutProps = {
  image: ReactNode;
  title: string;
  subText?: ReactNode;
  /**
   * `lockupCell`'s styling: a semibold title, and `subText` as regular text at the cell's size rather than smaller and
   * muted. The `subText` keeps that regular styling in `aiMode`, per the design.
   */
  lockup?: boolean;
};

/**
 * An image followed by a title and an optional `subText` line.
 *
 * - With a one-line title, the image is centered on the text: on the title, spilling into the cell's padding rather
 *   than growing the row, or on the title and `subText` together.
 * - When the title wraps, the image's top lines up with the top of the text instead, so it stays beside the start of
 *   the title rather than drifting down the lines or overhanging above them.
 * - Flexible rows wrap each line (breaking long words), fixed rows clamp each to one. The image never shrinks.
 *
 * Renders the text itself rather than using e.g. `Avatar`'s `showName`, which has its own typography and doesn't wrap
 * or clamp. This way it matches the cell's typography, like a `textCell`.
 */
function ImageCellLayout({ image, title, subText, lockup }: ImageCellLayoutProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const lineCss = Css.mw0.if(fixed).lineClamp1.wbba.else.ovwa.$;
  const hasSubText = isDefined(subText) && subText !== "" && subText !== false;

  // CSS can't tell when text wraps, so measure the title. Fixed rows clamp it to one line, so they skip this.
  const titleRef = useRef<HTMLSpanElement>(null);
  const [titleWraps, setTitleWraps] = useState(false);
  const measure = useCallback(() => {
    const el = titleRef.current;
    if (!el || fixed) return setTitleWraps(false);
    // More than one line tall, with room for rounding. `NaN` (no measurable line height) counts as one line.
    setTitleWraps(el.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5);
  }, [fixed]);
  useLayoutEffect(measure, [measure, title]);
  useResizeObserver({ ref: fixed ? undefined : titleRef, onResize: measure });

  return (
    <span css={Css.df.gap1.mw0.maxw100.if(!titleWraps && hasSubText).aic.$}>
      {titleWraps ? (
        <span css={Css.fs0.df.asfs.$}>{image}</span>
      ) : hasSubText ? (
        // Centered on the title and subText together by the row's `aic`.
        <span css={Css.fs0.df.$}>{image}</span>
      ) : (
        <CenterOnFirstLine>{image}</CenterOnFirstLine>
      )}
      <span css={Css.df.fdc.mw0.$}>
        <span ref={titleRef} css={{ ...Css.if(!!lockup).fw6.$, ...lineCss }} title={fixed ? title : undefined}>
          {title}
        </span>
        {hasSubText && (
          <span
            css={{ ...Css.if(!lockup).xs.color(Tokens.OnSurfaceMuted).else.fw4.color(Tokens.OnSurface).$, ...lineCss }}
            title={fixed && typeof subText === "string" ? subText : undefined}
          >
            {subText}
          </span>
        )}
      </span>
    </span>
  );
}

/** Like `Avatar`, falls back to a muted placeholder when there's no image or it fails to load. */
function Photo({ src }: { src: string | undefined }) {
  const [broken, setBroken] = useState(false);
  const css = Css.fs0.w5.hPx(30).br4.$;
  if (src === undefined || broken) {
    return (
      <span css={{ ...css, ...Css.df.aic.jcc.bgColor(Tokens.SurfaceSubtle).color(Tokens.OnSurfaceMuted).$ }}>
        <Icon icon="image" inc={2.5} />
      </span>
    );
  }
  // The title is right beside it, so the photo is decorative.
  return (
    <img src={src} alt="" loading="lazy" css={{ ...css, ...Css.objectCover.db.$ }} onError={() => setBroken(true)} />
  );
}
