# Beam page layouts

This document is the **canonical contract** for structural page layouts in Beam. It ships with the `@homebound/beam` package so **consuming apps** (e.g. `internal-frontend`) can adopt the same rules without duplicating tribal knowledge.

## Rules (normative)

1. **Use the layouts for app page structure** — When a screen matches the navbar + body, side nav + content, or page-header + body pattern, compose **`EnvironmentBannerLayout`**, **`NavbarLayout`**, **`SideNavLayout`**, and **`PageHeaderLayout`** from `@homebound/beam` instead of ad-hoc flex wrappers that recreate the same regions.
2. **Preserve nesting order** when all apply: **`EnvironmentBannerLayout` → `NavbarLayout` → `SideNavLayout` → `PageHeaderLayout`**. Put **`CenteredLayout`** / **`FormSectionLayout`** in `PageHeaderLayout` / `StepperLayout` / `FocusedFormLayout` **children** — they are body-width shells, not chrome peers. Page headers stay full-bleed. `CenteredLayout` is a new-layout shell meant for those document-scroll bodies (`ContentInsetProvider` / `insetHandled` is that signal; it can wrap other trees, but product usage is document-scroll). Body chrome in a document-scroll page (`ContentHeader`, `GridTableLayout`'s actions / filters, table gutter columns) applies `pageContentPaddingX` so it clears the viewport edge, and drops it inside `CenteredLayout`, which already insets children. `GridTable` also defaults to `allWhite` on a page: bordered with a rounded header inside that inset shell, square-headered when full-bleed. Pass a `GridStyleDef` to opt out. (Unrelated to `as="card"` / card view.) `PageHeaderLayout` pads the top of its body 24px, unless the first child spreads **`selfTopSpaced`** (`data-self-top-spaced`) because it pads its own top edge. Sticky chrome must do this: a gap outside the pinned box scrolls away, so the inset has to be padding inside that box — `GridTableLayout` marks its wrapper whenever it renders the actions toolbar. `TabContent` marks itself and pads the panel the same way, so a tabbed page is not spaced twice. `FormSectionLayout` wraps `CenteredLayout size="sm"` (do not wrap it again).
3. **Workflow layouts are standalone, not `PageHeaderLayout` peers** — Pick **`StepperLayout`** when the user is led through sequential steps, **`FocusedFormLayout`** for a single-page workflow without steps. Nest either as **`EnvironmentBannerLayout` → `StepperLayout` / `FocusedFormLayout`**, never under `NavbarLayout` or `SideNavLayout` — the intent is to keep attention on the workflow, not offer other exits via app nav. Both render `WorkflowHeader` (stepper strip only on `StepperLayout`) and own their chrome. Do not use a stepless `StepperLayout` for a form with no steps. JumpLinks live on **`FormSectionLayout`** (`withJumpLinks`), not on the workflow chrome.
4. **Layouts render Beam components, not arbitrary nodes** — Each layout owns its chrome and renders the real Beam component internally. Pass the component's props as a **nested object** (`environmentBanner`, `navbar`, `sideNav`, `pageHeader`); pass page body content via **`children`**. Workflow layouts are the exception: header-config props are flattened (since `WorkflowHeader` isn't public). `StepperLayout`'s body comes from `steps`; `FocusedFormLayout`'s body is **`children`** (typically `FormSectionLayout`). The layouts handle the document-scroll coordination (sticky chrome, the navbar and page header scrolling with the page, CSS-var offsets) for you.
5. **Do not compose `AiPanel` / `AiCard` for app page structure** — Use a pre-composed AI surface: **`AiBanner`**, **`AiLinkCardGroup`**, **`AiLoadingPanel`**, **`AiSlimBanner`**, or **`aiMode`** on **`FormSectionLayout`**, **`StepperLayout`**, **`FocusedFormLayout`**, or **`Modal`**. `AiPanel` and `AiCard` are an escape hatch for one-off chrome only. If none of those fit, ask the Design System team whether a component already exists or should — do not invent a parallel AI layout.

## React (`@homebound/beam`)

| Layout                    | Renders                        | Props                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EnvironmentBannerLayout` | `EnvironmentBanner` (optional) | `environmentBanner?: EnvironmentBannerProps`; body → **`children`**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `NavbarLayout`            | `Navbar`                       | `navbar: NavbarProps`; body → **`children`**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `SideNavLayout`           | `SideNav`                      | `sideNav: SideNavProps`; content → **`children`**; `railWidthPx?`, `showCollapseToggle?`, `contrastRail?`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `PageHeaderLayout`        | `PageHeader`                   | `pageHeader: PageHeaderProps`; optional `banner?: PageBannerProps` (stay-pinned under the header; does not auto-hide); always includes `AutoSaveIndicator` in the header actions area (hidden while idle); body → **`children`**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `StepperLayout`           | `WorkflowHeader` + steps       | `title`, `onCancel`, `completeLabel?` (`"Create" | "Save" | "Publish"`, defaults to `"Save"`; `nonStandardCompleteLabel?` wins when set; see below), `onComplete`, `onSaveAndExit?`, `destructiveAction?` (`{ onConfirm, label?, confirmTitle?, confirmMessage? }` — a `danger` button before Continue/Complete; see below), `isDirty?`, `allowNavigation?` flattened onto `StepperLayoutProps`, optional `banner?: PageBannerProps` (stay-pinned under the header), `steps: StepperLayoutStep[]` (label/`primaryDisabled?`/`disabled?`/content — no `value`, it's derived from `label`) — `primaryDisabled` gates Continue/Complete (`boolean \| ReactNode`, same as `Button.disabled`); `disabled` only locks the tab. Active step's `content` is the body and need not be `FormSectionLayout`; `defaultStep?` picks the initial step; standalone, only ever under `EnvironmentBannerLayout` (see rule 3). `aiMode?` paints the body AI background and uses the `ai` Continue/Complete variant — pair with `FormSectionLayout` `aiMode` for the card + gradient title. Step `rightPaneTriggers?` (`{ icon, label, content }[]`) hosts the document-scroll pane at the workflow from the active step and renders icon triggers (desktop: floating stack; `sm`: header right slot). Triggers slide off the right edge while the pane is open and return when it closes; the pane closes on step change; close via `RightPanePanel`'s header X — do not also set `withRightPane` on a step body. Components inside a step's `content` can call `useStepperLayout()` to read `{ currentStep, currentIndex, isFirstStep, isLastStep }` and navigate with `goToStep(labelOrValue)` (no-op if disabled), `goBack()`, or `goForward()`. |
| `FocusedFormLayout`       | `WorkflowHeader` (no steps)    | Same flattened chrome as `StepperLayout` (`isDirty?` / `allowNavigation?` / `banner?` included), plus `primaryDisabled?` (gates Create/Save/Publish; a ReactNode is the tooltip), `aiMode?` (page wash + `ai` CTA), `rightPaneTriggers?` (`{ icon, label, content }[]`, layout-level), and body → **`children`** (typically `FormSectionLayout`). Does **not** own JumpLinks — pass `withJumpLinks` on the body. Standalone, only ever under `EnvironmentBannerLayout` (see rule 3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `CenteredLayout`          | centered body-width shell      | `size: "sm" \| "lg"`; body → **`children`**; optional `withRightPane?` wraps the shell in `DocumentScrollOverlayRightPaneLayout`. **Not** a chrome peer (see rule 2). Meant for document-scroll page / workflow bodies; wraps children in `ContentInsetProvider` so descendants skip a second page inset. Horizontal padding is the shared `pageContentPaddingX` (12px below `md`, 24px at `mdAndUp`), published as `--beam-layout-content-padding-x` for `layoutContainer` / sticky in-column chrome. `sm` = 720px content (768px shell max); `lg` = 1392px content (1440px shell max). `FormSectionLayout` wraps `CenteredLayout size="sm"` — do not wrap it again, and do not also set `withRightPane` on that inner shell when the form already hosts the pane. `FormSectionLayout` `aiMode` wraps that content in `AiCard`.                                                                                                                                                                                                                                                                                                                                                                                                     |
| `FormSectionLayout`       | form + optional JumpLinks      | `title`, `sections?`, `withJumpLinks?` (default false; rail needs 2+ includable links, hidden on `sm`), `includeTitleJumpLink?` to prepend the form title as the first rail link, `excludeJumpLink` on a section to omit it from the rail, `aiMode?` (`AiCard` + gradient title), `withRightPane?` to host a fixed 448px pane around JumpLinks + form in `DocumentScrollOverlayRightPaneLayout` (open via `useRightPane` — do not nest another right-pane host). Use as a `StepperLayout` step body or as `FocusedFormLayout` children. The rail does **not** shift the form: the content column mirrors the rail's 192px on its right, so the shell stays centered on the page exactly as it is without the rail (CSS-only `clamp`, no measuring). Below ~1152px there is no room for both, so the mirror shrinks and the form keeps its full width instead of narrowing.                                                                                                                                                                                                                                                                                                                                                        |

`EnvironmentBannerLayout` is the **outermost** wrapper. Pass `environmentBanner` when `shouldShowEnvironmentBanner(env, impersonating, showProdWarning)` is true (`dev`, `qa`, `local-prod`, or `prod` while impersonating or with `showProdWarning`); omit it (or pass `undefined`) when hidden (`local`, or `prod` without impersonation or `showProdWarning`). The banner does **not** auto-hide.

The navbar and page header scroll with the page until their reserve element leaves the viewport. The reserve element is an in-flow placeholder that holds the bar's space while the bar is `position: fixed`, so content below does not jump. The height they publish shrinks to the part still on screen so sticky content rises with them. That rise is instant.
Once off screen they hide on scroll-down and slide back in on scroll-up, and sticky `top` eases with that slide. (Workflow layout headers are the exception — see
below.) Optional `banner` on
`PageHeaderLayout` / `StepperLayout` / `FocusedFormLayout` is **stay-pinned** — it does not auto-hide
with the page header. When the header or navbar hides, their height vars collapse to `0px` and the
banner slides up to sit under the remaining chrome.

#### Page banners from a tab, step, or body

When the banner depends on what the body loaded (e.g. one tab's query), call **`usePageBanner(banner | undefined)`**
from inside that body instead of lifting state up to the layout prop. It pins the banner in the mounted
`PageHeaderLayout` / `StepperLayout` / `FocusedFormLayout` slot with the same sticky chrome. Pass `undefined` when
the data calls for no banner; unmounting (a tab or step change) clears it, so nothing goes stale.

- A descendant's `usePageBanner` **wins over** the layout's `banner` prop. Keep the prop for static, page-wide status.
- One banner per slot — a second `usePageBanner` replaces the first (dev warning).
- Outside a page layout the hook warns in dev and renders nothing.
- `<PageBanner {...props} />` is the JSX form; it renders nothing in place.
- Memoize the object (or derive it from primitives) so the banner is not set again on every render.

```tsx
function LineItemsTab() {
  const { data } = useLineItemsQuery();
  const banner = useMemo(
    () => (data?.costsStale ? { type: "update", title: "Updated Costs Ready", primaryAction } : undefined),
    [data?.costsStale],
  );
  usePageBanner(banner);
  return <GridTableLayout … />;
}
```

Use **`StatusBanner`** in-line: it lives within the page content and scrolls with the page. Pass **`items`** for a detailed
banner, a list of specific issues with per-row actions. That stays in-line. The sticky slot affects the whole page
and stays persistent regardless of scrolling. It takes **`PageBannerProps`**, the simple-banner fields.
Props are in [`src/components/StatusBanner/StatusBanner.mdx`](../src/components/StatusBanner/StatusBanner.mdx).
`useToast` / `Toast` are deprecated in favor of `usePageBanner`.

```tsx
// main.tsx (once at bootstrap, before render)
import { setEnvironmentFavicon } from "@homebound/beam";

setEnvironmentFavicon(env, {
  default: "/favicons/favicon.png",
  dev: "/favicons/favicon-dev.png",
  qa: "/favicons/favicon-qa.png",
  "local-prod": "/favicons/favicon-local-prod.png",
  prod: "/favicons/favicon-prod.png",
});

// App shell
import {
  EnvironmentBannerLayout,
  NavbarLayout,
  PageHeaderLayout,
  shouldShowEnvironmentBanner,
  SideNavLayout,
} from "@homebound/beam";

<EnvironmentBannerLayout
  environmentBanner={
    shouldShowEnvironmentBanner(env, impersonating, showProdWarning)
      ? { env, impersonating, showProdWarning }
      : undefined
  }
>
  <NavbarLayout navbar={{ brand, items, user }}>
    <SideNavLayout sideNav={{ top, items, footer }}>
      <PageHeaderLayout pageHeader={{ title, tabs }}>
        <YourPageBody />
      </PageHeaderLayout>
    </SideNavLayout>
  </NavbarLayout>
</EnvironmentBannerLayout>;
```

On the `sm` breakpoint (≤599px), `NavbarLayout` + `SideNavLayout` share **one hamburger**. `SideNavLayout` does not render its rail or collapse toggle; it registers its `items` (and optional `top` / `footer`) as the mobile menu's nested pane. The drawer renders both levels with the same `AppNavItems` chrome and page-content inset. Opening the menu shows that mobile sub-nav first (`level: "sub"`), with **Main Menu** to switch to `Navbar.items` (`level: "global"`). Close, scrim, or route change dismisses the drawer; the next open lands on the sub-nav again. Pages without a registered mobile sub-nav keep the main-only drawer. On `mdAndUp` the SideNav rail is unchanged; a hamburger that appears from navbar overflow stays main-only.

When the rail is collapsed, `SideNav` hides `top`, `items`, and `footer` (toggle-only strip). Pass `showContentWhenCollapsed` on `sideNav` to keep those slots (icon-only items when every link has an icon). The mobile sub-nav always receives the full slots.

Workflow pages skip `NavbarLayout`/`SideNavLayout` entirely. **`StepperLayout`** is the sequential
experience: `steps` drives the header's tab strip, the active step's `content` is the body, and
Continue/Complete is gated on that step's `primaryDisabled` (`boolean | ReactNode`, same as
`Button.disabled`). Step `disabled` only locks the tab — it does not affect the CTA. The layout owns
step navigation (`defaultStep` only picks the start). **`FocusedFormLayout`** is the stepless
workflow chrome: pass the body as **`children`** (typically `FormSectionLayout`). JumpLinks are owned by
**`FormSectionLayout`** (`withJumpLinks`, `includeTitleJumpLink`, section `excludeJumpLink`) — use the same body in a Stepper step or under FocusedForm.
`aiMode` on the workflow paints a full-bleed wash; pair with `FormSectionLayout` `aiMode` for the card

- gradient title. **`rightPaneTriggers`** on `FocusedFormLayout` or on each `StepperLayout` step hosts the document-scroll pane at the workflow and renders the trigger chrome (slides off-screen to the right while the pane is open) — do **not** also set `withRightPane` on the body. On a stepper, chrome comes from the active step and the pane closes when the step changes. Without triggers, form bodies still use `FormSectionLayout withRightPane` and table bodies `GridTableLayout withRightPane`. Do **not** nest another right-pane host around those bodies.

```tsx
import {
  EnvironmentBannerLayout,
  FocusedFormLayout,
  shouldShowEnvironmentBanner,
  StepperLayout,
} from "@homebound/beam";

<EnvironmentBannerLayout
  environmentBanner={
    shouldShowEnvironmentBanner(env, impersonating, showProdWarning)
      ? { env, impersonating, showProdWarning }
      : undefined
  }
>
  <StepperLayout
    title={title}
    onCancel={onCancel}
    completeLabel={completeLabel}
    onComplete={onComplete}
    isDirty={() => formState.dirty}
    steps={steps}
  />
</EnvironmentBannerLayout>;
```

```tsx
<FocusedFormLayout
  title={title}
  onCancel={onCancel}
  completeLabel="Create"
  onComplete={onComplete}
  primaryDisabled={formState.valid ? false : "Fill all required fields to continue."}
  isDirty={() => formState.dirty}
>
  <FormSectionLayout withJumpLinks title={formTitle} sections={sections} />
</FocusedFormLayout>
```

When `isDirty` returns true, Cancel, in-app React Router navigation, and tab close/refresh ask the user to confirm before leaving. Confirming Discard on Cancel lets `onCancel`'s navigation through without a second prompt — do not clear dirty first. Requires a data router (`RouterProvider` / `createBrowserRouter`) for in-app blocking. Do **not** also register the same form with an app-level navigation check (e.g. `useRegisterNavigationCheck`) — only one `useBlocker` should guard the page.

#### Completion label

`completeLabel` is `"Create"`, `"Save"`, or `"Publish"`, and defaults to `"Save"`. For a one-off CTA, pass `nonStandardCompleteLabel` — it wins over `completeLabel`. Use it only after confirming with product and/or design that a specialized label is really needed.

```tsx
<FocusedFormLayout
  title={title}
  onCancel={onCancel}
  nonStandardCompleteLabel="Send to trade"
  onComplete={onComplete}
>
  <FormSectionLayout title={formTitle} sections={sections} />
</FocusedFormLayout>
```

#### Destructive action (Remove, Revert, …)

Pass `destructiveAction` for a workflow that needs a destructive action in the workflow actions. It renders a `danger` button before Continue/Complete, labelled `label`, and always confirms in a modal (`confirmTitle` / `confirmMessage`) before `onConfirm` runs.

```tsx
<FocusedFormLayout
  title={title}
  onCancel={onCancel}
  completeLabel="Save"
  onComplete={onSave}
  isDirty={() => formState.dirty}
  destructiveAction={{
    confirmTitle: "Remove this material?",
    confirmMessage: "The listing and its variants will be deleted from the catalog.",
    onConfirm: async () => {
      await clearImport({ variables: { id } });
      navigate(createMaterialCatalogUrl());
    },
  }}
>
  <FormSectionLayout title={formTitle} sections={sections} />
</FocusedFormLayout>
```

#### Allowing route changes that stay on the same form

Some pages address their own state in the URL, so a route change is not always "leaving". Pass `allowNavigation` to allowlist those: it is consulted **only while `isDirty` is true**, and returning true lets that navigation through without prompting. It receives React Router's blocker args (`currentLocation`, `nextLocation`, `historyAction`), with pathnames already basename-stripped like `useLocation`.

```tsx
<FocusedFormLayout
  title={title}
  onCancel={onCancel}
  completeLabel="Save"
  onComplete={onSave}
  isDirty={() => formState.dirty}
  // Swapping variants stays on this listing and this form; every other path still prompts.
  allowNavigation={({ nextLocation }) => isVariantOnThisListing(nextLocation.pathname)}
>
  <FormSectionLayout title={formTitle} sections={sections} />
</FocusedFormLayout>
```

The allowlist covers in-app navigation only — Cancel and tab close/refresh still confirm while dirty, since both lose the form's changes regardless of where the user was headed. Keep the callback cheap and side-effect free: it runs on every navigation attempt, including browser Back (`historyAction === "POP"`).

#### Multiple form states (one per step)

When each step has its own `@homebound/form-state` instance, keep those forms **alive on the workflow page** (not created/destroyed with step mount). Load each step’s server data on demand into `useFormState`’s `init` so hydration does not mark the form dirty. Aggregate dirty flags in `isDirty`:

```tsx
function CreateThingWorkflow() {
  // Config-only at first — light. Fetch each step’s input when that step is visited, then pass it to `init`.
  const [basicsInput, setBasicsInput] = useState<BasicsInput | undefined>();
  const [detailsInput, setDetailsInput] = useState<DetailsInput | undefined>();

  const basicsForm = useFormState({
    config: basicsConfig,
    ...(basicsInput ? { init: { input: basicsInput, map: (i) => i } } : {}),
  });
  const detailsForm = useFormState({
    config: detailsConfig,
    ...(detailsInput ? { init: { input: detailsInput, map: (i) => i } } : {}),
  });

  return (
    <StepperLayout
      title={title}
      onCancel={onCancel}
      completeLabel="Create"
      onComplete={onComplete}
      isDirty={() => basicsForm.dirty || detailsForm.dirty}
      steps={[
        {
          label: "Basics",
          primaryDisabled: basicsForm.valid ? false : "Fill all required fields to continue.",
          content: <BasicsStep form={basicsForm} onLoad={setBasicsInput} />,
        },
        {
          label: "Details",
          primaryDisabled: detailsForm.valid ? false : "Fill all required fields to continue.",
          disabled: !basicsForm.valid,
          content: <DetailsStep form={detailsForm} onLoad={setDetailsInput} />,
        },
      ]}
    />
  );
}
```

Avoid creating form state only inside step content that unmounts when the user changes steps — leave protection would lose dirty state for unvisited/unmounted steps. Prefer feeding loaded data through `init` (or `set` + `commitChanges`) rather than field-by-field edits that look like user changes.

See Storybook: **StepperLayoutMultiFormApp** for a runnable example.

### Environment favicons

Favicon **image files** are app-owned (host PNGs under your app's `public/` directory; 32×32 PNG recommended for Safari). Beam provides **`setEnvironmentFavicon(env, favicons)`** — call it once at app bootstrap (e.g. `main.tsx`) with the same `env` used for `EnvironmentBannerLayout`. Keep a static default `<link rel="icon">` in `index.html` for first paint before React hydrates.

### Spacing you get for free (informative)

The layouts handle the gaps between chrome and page content, so page bodies rarely need their own outer margins or padding:

- **Below the page header** — `PageHeaderLayout` pads the top of its body 24px.
- **Header tabs** — `TabContent` takes that gap over and pads the panel, unless the tab starts with chrome that already pads its own top (table actions).
- **Below the workflow header** — `StepperLayout` / `FocusedFormLayout` pad the top of their body (32px on `sm`, 48px at `md` and up).
- **Left and right edges** — `CenteredLayout` / `FormSectionLayout` inset their content from the viewport edge, and body chrome like `ContentHeader` and `GridTableLayout`'s actions and gutters adds the same inset when it sits outside those shells.
- **Pinned toolbars** — `GridTableLayout`'s table actions bring their own top spacing (see `selfTopSpaced` in rule 2), so the gap stays visible after the bar pins while scrolling, and the page header does not add a second gap on top of it.

Start the body with your content, and let the layout own those edges.

### Field layouts (informative)

`FieldLayout` stacks fields, and `FieldRow` lays out fields side by side in equal columns. A row reads its own width, not the window's, so a 720px form column fits 4 columns, a right pane's form fits 2, and a row under 400px stacks:

- 640px and wider: `columns` (1 to 4).
- 376px to 639px: 2 columns.
- Under 376px: 1 column.

The gap is 16px. Bare fields in `FieldLayout` are full width. Rows in the same container resolve to the same width, so rows with the same `columns` line up without a parent grid. Rows of 3 do not share column edges with rows of 2 or 4. `FieldRowItem` spans columns. Keep `span` within `columns`; the row's width reduces it like the column count. Use `FieldLayout` and `FieldRow` instead of the deprecated `FormLines` and `FieldGroup`. Usage is on the Storybook page `Layouts/Forms/Docs`.

### Scroll coordination (informative)

The layouts share a **document-scroll** model: the environment banner, navbar, and page header pin via
`position: fixed` (so horizontal document scroll cannot move them). The side nav rail is `sticky`. Chrome
communicates through CSS custom properties so wide content (e.g. large tables) uses the document
scrollbars while that chrome stays in place:

- `DocumentScrollLayoutProvider` (via `EnvironmentBannerLayout` or each layout's outermost wrapper) measures and publishes the
  visible viewport size (`--beam-layout-viewport-width` / `--beam-layout-viewport-height`). Its root also uses
  `width: fit-content; min-width: 100%` so sticky chrome stays pinned when wide content expands the document horizontally,
  regardless of which layout is outermost.
- `EnvironmentBannerLayout` publishes the displayed banner height (`--beam-environment-banner-height`; `0px` when hidden, `32px` when shown).
- `NavbarLayout` measures and publishes the navbar height still on screen (`--beam-navbar-layout-height`); unset once the navbar has left.
- `SideNavLayout` publishes its rail width (`--beam-side-nav-layout-width`) for sticky column offsets.
- `PageHeaderLayout` reads those and publishes the page header height still on screen (`--beam-page-header-layout-height`). Optional `banner` is in-flow `position: sticky` (same pattern as `GridTableLayout` table actions — not `fixed`), publishes `--beam-page-banner-height` while mounted, and sticks at `pageBannerOffset()` (env + navbar + page header). `stickyNavAndHeaderOffset` / `stickyTableHeaderOffset` include the page banner so table actions, JumpLinks, and table headers sit below it.
- `GridTableLayout` — **inside `DocumentScrollLayoutProvider`** (e.g. under `NavbarLayout` / `PageHeaderLayout`): when filters, search, or edit-columns are shown, measures and publishes the table actions toolbar height (`--beam-table-actions-height`), pins table actions with the other document-scroll chrome, and renders the table inline for document scroll. **`GridTable`** reads these vars so its sticky header sits below the environment banner + navbar + page header + page banner + table actions and its sticky columns sit right of the side nav rail. Pass **`withRightPane`** to opt the table into a fixed 448px **`DocumentScrollOverlayRightPaneLayout`** around **only the table body** (table actions stay outside so they remain full-bleed); open the pane via **`useRightPane`** / **`useRightPaneActions`**. For virtual tables, prefer **`useRightPaneActions()`** in row click handlers so open/close does not re-render the table tree. The layout publishes scoped `--beam-right-pane-width` for sticky **right** columns when the pane is open. Omit `withRightPane` when the page does not use a detail pane. Do **not** wrap the whole `GridTableLayout` (or legacy **`RightPaneLayout`**) for this pattern. **Outside document-scroll layouts**, `GridTableLayout` does not pin table actions; it wraps the table in **`ScrollableParent` / `ScrollableContent`** (with `virtualized` when `as="virtual"`) so scrolling stays in the legacy page scroll region — keep using **`RightPaneLayout`** there until the page migrates.
- `DocumentScrollOverlayRightPaneLayout` — the document-scroll right pane (`children` = main content; pane body from `openRightPane`). Compose **at the body that knows its shape**, or on the workflow when `rightPaneTriggers` is set (`FocusedFormLayout`, or the active `StepperLayout` step — the layout hosts the pane and chrome; the pane closes when the step changes). At most **one** host in the tree (dev warning if nested). Open/close state lives in the right-pane external store so row swaps and pane toggles do not re-render the host's `children`. **Desktop / `md+`:** `position: fixed` pane portaled to `document.body`, anchored for top/height (follows scroll until pinned below `stickyTableHeaderOffset()`). The anchor's min-height is the layout viewport minus the environment banner, page banner, table actions, and workflow footer, so a short page can scroll the navbar and page header away and the pane can grow to that pinned height, and the scroll stops when the table reaches it. It stays while the layout is mounted, so a short table keeps a scrollbar with the pane closed; closing a scrolled page does not clamp it. Width is `min(448px, documentScrollChromeWidth())` via `documentScrollRightPaneWidthCss`. While open, publishes `--beam-right-pane-width` (sticky-right columns) and `--beam-floating-right-offset` on `document.documentElement` (e.g. `DocumentScrollToTopButton` via `getFloatingRightOffset`). A pane-width spacer (always mounted on `md+`, `0px` while closed) CSS-transitions to the pane width with the slide so centered content eases instead of jumping; it grows the document so content under the pane stays reachable. While open on `md+`, publishes `--beam-right-pane-content-min: 480px` (`0px` when closed) for the form/shell column to read — not overlay `main` — so JumpLinks sit outside the floor (wide leftover = side-by-side; tight leftover = horizontal scroll). Page-header chrome is `position: fixed` so horizontal scroll cannot move it. The overlay host shell does not subscribe to open state — chrome updates run in a sibling subtree. **`sm`:** full-bleed portal overlay below the env banner (same pattern as `NavbarMobileMenu`); scroll locked via `usePreventScroll`; no spacer / min-width / width vars stay `0px`. Optional pane chrome: **`RightPanePanel`** (title + close + optional `tag` on the close row — a `ContextTag`, or a status `Tag` with `kind: "status"` — a `RightPaneBanner` rendered anywhere in its children, which portals into a full-bleed slot under the header like `ModalBanner`, and a pinned footer: `deleteAction`, `secondaryAction`, `primaryAction`). Its `isDirty` asks before discarding unsaved changes on any `closeRightPane()`, and on any `openRightPane` that would remount the panel. Key content per item, e.g. `openRightPane({ content: <BookPanel key={row.id} /> })`: the same element type and `key` updates the open panel in place without asking, so re-clicking the open row keeps its edits. Unkeyed content of the same type counts as the same panel, so switching items never asks; Beam logs a warning in development when that happens over a panel with `isDirty`. Keep one key, e.g. a bulk edit, to update the open panel in place as rows are added. A `StepperLayout` step change asks too, and stays on the step if the user keeps editing. Host unmounts close without asking, since the panel unmounts with them; route changes unmount the host before it can ask, so include the pane's check in the page's router blocker (e.g. a workflow layout's `isDirty`). After deleting the shown item, revert its form, then call `closeRightPane()`. A guarded open/close can be cancelled, so track which item is open from the mounted content, not before calling `openRightPane`. Hooks: **`useRightPane()`** (open, close, `isRightPaneOpen`); **`useRightPaneActions()`** (open/close only — use in table row handlers). Used by `GridTableLayout` around the table body and by `CenteredLayout` / `FormSectionLayout` for form panes.
- `StepperLayout` / `FocusedFormLayout` publish `--beam-page-header-layout-height` the same way `PageHeaderLayout` does (so `stickyNavAndHeaderOffset` / `stickyTableHeaderOffset` / `GridTable` keep working unchanged inside a workflow page). Optional `banner` publishes `--beam-page-banner-height` the same way. Their headers do **not** auto-hide — they are `position: fixed` to the viewport (chrome width, same idea as the environment banner and a revealed `NavbarLayout`), with an in-flow spacer for height, so they do not ride horizontal document scroll. They do no scroll-position tracking of their own. `StepperLayout`'s stepper tabs collapse to a condensed indicator bar on the `sm` breakpoint only; there is no scroll-driven collapse at `md`+ (that behavior was removed pending a revisit — `useScrollCollapse` is kept but unused). On the `sm` breakpoint, action buttons move to a sticky mobile footer instead, whose height they publish as `--beam-workflow-layout-footer-height`. `getFloatingBottomOffset(basePx?)` reads that var so bottom-anchored floating chrome (e.g. `DocumentScrollToTopButton`) stacks above the footer instead of being covered by it — the same pattern future bottom-anchored elements should use. `aiMode` paints a full-bleed `aiBackground` wash on the body and uses the `ai` Continue/Complete variant — pair with `FormSectionLayout` `aiMode` for the `AiCard` + gradient title. `FormSectionLayout` JumpLinks (`withJumpLinks`) are hidden on `sm`. `rightPaneTriggers` on `FocusedFormLayout` or on each `StepperLayout` step hosts the pane at the workflow (active step only; pane closes on step change); without it, form bodies use `FormSectionLayout withRightPane` and table bodies `GridTableLayout withRightPane`.

The exported var-name constants (`beamNavbarLayoutHeightVar`, etc.) are available for advanced sticky
chrome inside a page body.

Source: `src/layouts/` in the Beam repo. **Storybook:** **Layouts** opens with two docs — **Which layout to use** and **Routing** — then complete app-page and workflow compositions, including AI and right-pane variants. Navbar / SideNav / PageHeader also live under **Components**.

## Consuming apps (e.g. internal-frontend)

After `yarn` / `npm install`, this file is available at:

`node_modules/@homebound/beam/docs/layouts.md`

How to fill the page with Beam components is `node_modules/@homebound/beam/docs/composition.md`.

**Hoist the rule into the app repo** so any AI or human touching pages sees it:

1. **Link or copy** — In the app's `AGENTS.md`, `CLAUDE.md`, or team onboarding doc, add a short **mandatory** pointer, for example:

   > Page structure: use Beam layouts (`EnvironmentBannerLayout`, `NavbarLayout`, `SideNavLayout`, `PageHeaderLayout`) per `@homebound/beam/docs/layouts.md` (or the same file under `node_modules` after install). Do not invent parallel page layouts unless design signs off.

2. **Cursor / IDE** — Add an app-level Cursor rule (or extend team defaults) that references the same path or the GitHub raw URL to `docs/layouts.md` on `main`.

3. **Versioning** — When Beam bumps, re-read the doc in the version you depend on; layout contracts may evolve in semver-minor releases—changelog / PR description should call out layout changes.

## GitHub (browse without install)

`https://github.com/homebound-team/beam/blob/main/docs/layouts.md`
