import { useState } from "react";
import { Icon } from "src/components/Icon";
import { usePresentationContext } from "src/components/PresentationContext";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { Css, Tokens } from "src/Css";
import { isDefined } from "src/utils/helpers";

export type LockupCellLockup = {
  /** Thumbnail image URL, e.g. a photo of a home or product. Missing or broken images show a placeholder. */
  imgSrc?: string;
  title: string;
  /** A second line under the title, beside the image, e.g. a plan's product type. */
  description?: string;
};

/**
 * Builds a body cell with a small photo beside a title and an optional description, e.g. a plan's elevation photo,
 * name and product type.
 *
 * - The title is semibold, the description is regular, both in the cell's typography.
 * - `null` and `undefined` render the table's `emptyCell` ("-").
 * - `value` (and so sorting, filtering and CSV) is the title.
 */
export function lockupCell(lockup: LockupCellLockup | null | undefined, opts: CellBuilderOpts = {}): GridCellContent {
  if (!isDefined(lockup)) {
    return { ...opts, content: "" };
  }
  return { ...opts, content: () => <Lockup {...lockup} />, value: lockup.title };
}

/**
 * Flexible rows wrap the text (breaking long words), fixed rows clamp each line to one. The photo never shrinks and
 * sits at the top, like other cells with a slot before their text.
 */
function Lockup({ imgSrc, title, description }: LockupCellLockup) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const lineCss = Css.mw0.if(fixed).lineClamp1.wbba.else.add("overflowWrap", "anywhere").$;
  return (
    <span css={Css.df.gap1.mw0.maxw100.$}>
      {/* Keyed so a new image gets another chance to load after a broken one. */}
      <Photo key={imgSrc} src={imgSrc} />
      <span css={Css.df.fdc.mw0.$}>
        <span css={{ ...Css.fw6.$, ...lineCss }} title={fixed ? title : undefined}>
          {title}
        </span>
        {isDefined(description) && (
          <span css={lineCss} title={fixed ? description : undefined}>
            {description}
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
