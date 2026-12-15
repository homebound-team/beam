import type { AriaButtonProps } from "@react-types/button";
import type { Placement } from "@react-types/overlays";
import type { PressEvent } from "@react-types/shared";
import { type MutableRefObject, type ReactElement, type ReactNode, useMemo, useRef } from "react";
import { useOverlayPosition } from "react-aria";
import type { MenuTriggerState } from "react-stately";
import { AvatarButton, type AvatarButtonProps } from "src/components/Avatar/AvatarButton";
import { Button, type ButtonProps, type ButtonVariant } from "src/components/Button";
import { Icon } from "src/components/Icon";
import { IconButton, type IconButtonProps } from "src/components/IconButton";
import { Popover } from "src/components/internal/Popover";
import { NavLink, type NavLinkProps } from "src/components/NavLinks/NavLink";
import { Css } from "src/Css";
import { defaultTestId } from "src/utils/defaultTestId";
import { noop } from "src/utils/helpers";
import { useTestIds } from "src/utils/useTestIds";
import { zIndices } from "src/utils/zIndices";

type TextButtonTriggerProps = Pick<ButtonProps, "label" | "variant" | "size" | "icon" | "colorScheme">;
type IconButtonTriggerProps = Pick<IconButtonProps, "icon" | "color" | "compact" | "inc" | "variant">;
type AvatarButtonTriggerProps = Pick<AvatarButtonProps, "src" | "name" | "size" | "preventTooltip">;
type NavLinkButtonTriggerProps = {
  navLabel: string;
} & Pick<NavLinkProps, "active" | "variant" | "icon">;

export type OverlayTriggerProps = {
  trigger: TextButtonTriggerProps | IconButtonTriggerProps | AvatarButtonTriggerProps | NavLinkButtonTriggerProps;
  /** Defaults to "left" */
  placement?: "left" | "right";
  /** Whether the Button is disabled. If a ReactNode, it's treated as a "disabled reason" that's shown in a tooltip. */
  disabled?: boolean | ReactNode;
  /** Text to be shown via a tooltip when the user hovers over the button */
  tooltip?: ReactNode;
  /** The component to be shown within the overlay */
  children: ReactElement;
  /** Props returned by the useMenuTrigger hook to be passed to the button element */
  menuTriggerProps: AriaButtonProps;
  /** Ref for the button element */
  buttonRef: MutableRefObject<HTMLButtonElement | null>;
  /** Result of the useMenuTriggerState hook */
  state: MenuTriggerState;
  /** Prop set the style of the button element */
  variant?: ButtonVariant;
  hideEndAdornment?: boolean;
  showActiveBorder?: boolean;
};

// FIXME: The `popover` doesn't automatically get focus in all use cases so we cant tab through inputs/buttons immediately without
// a second click on the popover
// - EX: EditColumnsButton
export function OverlayTrigger(props: OverlayTriggerProps) {
  const {
    trigger,
    buttonRef,
    menuTriggerProps,
    placement,
    state,
    disabled,
    tooltip,
    children,
    variant,
    hideEndAdornment,
    showActiveBorder = false,
  } = props;
  // react-aria v3.33+ changed useMenuTrigger so that mouse/virtual clicks call state.open() instead
  // of state.toggle(), breaking click-to-close behavior (specifically for our rtl-utils `click(...)`
  // helper which uses lighter-weight virtual events instead of real mouse events).
  // Override onPressStart to restore the toggle-on-click behavior for all pointer types.
  const wrappedMenuTriggerProps = useMemo<AriaButtonProps>(
    () => ({
      ...menuTriggerProps,
      onPressStart: (e: PressEvent) => {
        if (e.pointerType !== "touch" && e.pointerType !== "keyboard") {
          // Mouse/virtual clicks should toggle, not just open
          state.toggle(e.pointerType === "virtual" ? "first" : null);
        } else {
          menuTriggerProps.onPressStart?.(e);
        }
      },
    }),
    [menuTriggerProps, state],
  );

  const popoverRef = useRef(null);
  const { overlayProps: positionProps } = useOverlayPosition({
    targetRef: buttonRef,
    overlayRef: popoverRef,
    shouldFlip: true,
    isOpen: state.isOpen,
    onClose: state.close,
    placement: (placement ? `bottom ${placement}` : "bottom left") as Placement,
    offset: showActiveBorder ? 4 : undefined,
    // Prevents a react-aria ResizeObserver loop that prevents full scrollability in menus
    // that scroll when the trigger is inside a virtual GridTable with nested
    // scroll containers (e.g. stepper + layout + virtuoso), and the trigger is far
    // enough from the viewport edge that the calculated maxHeight differs significantly
    // This is a very specific set of circumstances that have appeared w/in blueprint
    // after we upgraded truss to v2
    maxHeight: window.visualViewport?.height ?? window.innerHeight,
  });
  const tid = useTestIds(
    props,
    isTextButton(trigger)
      ? defaultTestId(labelOr(trigger, "overlayTrigger"))
      : isNavLinkButton(trigger)
        ? defaultTestId(trigger.navLabel)
        : isIconButton(trigger)
          ? trigger.icon
          : trigger.name,
  );

  return (
    // Add `line-height: 0` to prevent the Icon button and Avatar buttons from inheriting the line-height, causing them to be taller than they should.
    <div css={Css.dib.add("lineHeight", 0).$}>
      {isTextButton(trigger) ? (
        <Button
          variant={variant ? variant : "secondary"}
          {...trigger}
          menuTriggerProps={wrappedMenuTriggerProps}
          buttonRef={buttonRef}
          endAdornment={
            !hideEndAdornment ? (
              <Icon
                icon={state.isOpen ? "chevronUp" : "chevronDown"}
                // Text triggers: smaller increment keeps the button inline and prevents content from appearing unaligned
                {...((trigger.variant ?? variant) === "text" && { inc: 2, xss: Css.mlPx(-6).$ })}
              />
            ) : null
          }
          disabled={disabled}
          tooltip={tooltip}
          onClick={wrappedMenuTriggerProps.onPress ?? noop}
          forceFocusStyles={showActiveBorder && state.isOpen}
          {...tid}
        />
      ) : isNavLinkButton(trigger) ? (
        <NavLink
          active={trigger.active}
          variant={trigger.variant}
          icon={trigger.icon}
          label={trigger.navLabel}
          disabled={!!disabled}
          menuTriggerProps={wrappedMenuTriggerProps}
          buttonRef={buttonRef}
          {...tid}
        />
      ) : isIconButton(trigger) ? (
        <IconButton
          {...trigger}
          menuTriggerProps={wrappedMenuTriggerProps}
          buttonRef={buttonRef}
          {...tid}
          disabled={disabled}
          tooltip={tooltip}
          onClick={wrappedMenuTriggerProps.onPress ?? noop}
          forceFocusStyles={showActiveBorder && state.isOpen}
        />
      ) : (
        <AvatarButton
          {...trigger}
          menuTriggerProps={wrappedMenuTriggerProps}
          buttonRef={buttonRef}
          {...tid}
          disabled={disabled}
          tooltip={tooltip}
          onClick={wrappedMenuTriggerProps.onPress ?? noop}
          forceFocusStyles={showActiveBorder && state.isOpen}
        />
      )}
      {state.isOpen && (
        <Popover
          triggerRef={buttonRef}
          popoverRef={popoverRef}
          // Overrides react-aria's 100000 so a menu opened inside the popover can draw above it.
          positionProps={{ ...positionProps, style: { ...positionProps.style, zIndex: zIndices.popover } }}
          onClose={() => state.close()}
          isOpen={state.isOpen}
        >
          {children}
        </Popover>
      )}
    </div>
  );
}

export function isTextButton(
  trigger: TextButtonTriggerProps | IconButtonTriggerProps | AvatarButtonTriggerProps | NavLinkButtonTriggerProps,
): trigger is TextButtonTriggerProps {
  return trigger && typeof trigger === "object" && "label" in trigger;
}
export function isIconButton(
  trigger: TextButtonTriggerProps | IconButtonTriggerProps | AvatarButtonTriggerProps | NavLinkButtonTriggerProps,
): trigger is IconButtonTriggerProps {
  return trigger && typeof trigger === "object" && "icon" in trigger;
}

export function isNavLinkButton(
  trigger: TextButtonTriggerProps | IconButtonTriggerProps | AvatarButtonTriggerProps | NavLinkButtonTriggerProps,
): trigger is NavLinkButtonTriggerProps {
  return trigger && typeof trigger === "object" && "navLabel" in trigger;
}

export function labelOr(trigger: { label: unknown }, fallback: string): string {
  return typeof trigger.label === "string" ? trigger.label : fallback;
}
