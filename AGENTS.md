# Agent guide

This file is the **source of truth** for agent-oriented conventions in this repo. Cursor rules under [`.cursor/rules/`](.cursor/rules/) only route you here — they do not duplicate guidance, so practices stay in one place.

## Imports

Use the `src/` path alias (e.g. `import { Css } from "src/Css"`), not relative paths like `../../utils/...`. This applies repo-wide — components, hooks, tests, and stories.

**Do not re-export types through component files.** Put shared types in a dedicated module (e.g. `types.ts`) and import them from there; do not `export type { … } from "…/types"` from a component file just to create a second import path. `src/index.ts` is the only barrel and defines the public API; there are no folder `index.ts` files, and product code always imports the module that declares a symbol (oxlint enforces this for `src`). Prop types for the component (e.g. `FooProps`) stay **above** the component; other file-local types may live **below** it — see [`docs/components.md`](docs/components.md).

## File naming

Match the existing conventions when adding files:

- **Components** — PascalCase matching the export: `NavbarLayout.tsx`.
- **React contexts** — PascalCase with a `Context` suffix: `BeamContext.tsx`, `ModalContext.tsx`, `SideNavLayoutContext.tsx` (even when the file also exports the Provider and hooks).
- **Hooks** — camelCase `use*`: `useTestIds.tsx`, `useMeasuredHeight.ts`.
- **Utility / constant modules** — camelCase: `zIndices.ts`, `layoutVars.ts`.
- Co-locate `*.test.tsx` and `*.stories.tsx` beside the file they cover.

## Form fields

- **Selects:** Use the menu-based fields in new code. `SelectField`, `MultiSelectField`, `TreeSelectField` and their `Bound*` wrappers are `@deprecated`. Do not add new usages or extend them.

| Deprecated | Use |
| ------------------------ | ----------------------------- |
| `SelectField` | `MenuSelectField` |
| `MultiSelectField` | `MenuMultiSelectField` |
| `TreeSelectField` | `MenuMultiSelectField` (nested options) |
| `BoundSelectField` | `BoundMenuSelectField` |
| `BoundMultiSelectField` | `BoundMenuMultiSelectField` |
| `BoundTreeSelectField` | `BoundMenuMultiSelectField` (nested options) |

- **Width:** Fields have no max width and fill their container. Constrain width with the parent (e.g. a grid, `FieldRow`, or a wrapper). The `fullWidth` field prop is `@deprecated`, has no effect, and should not be passed. (`fullWidth` on `Button`, `ButtonGroup`, `Card`, `AiPanel` and `Checkbox` is a separate prop and unchanged.)

## Component files

File order and placement for `*.tsx` component modules: **[`docs/components.md`](docs/components.md)**.

## Deprecated components

- **`DeprecatedChip`, `DeprecatedChips`, `DeprecatedToggleChip`, `DeprecatedToggleChips`, `DeprecatedToggleChipGroup`, `DeprecatedBoundToggleChipGroupField` (formerly `Chip`, `Chips`, `ToggleChip`, `ToggleChips`, `ToggleChipGroup`, `BoundToggleChipGroupField`):** `@deprecated`. Do not use in new code. Use `Tag` (typically with `variant="secondary"` to replace the default chip, and `onRemove` for removable tags) and `TagGroup` instead.

## Building a page from a Figma frame

Read [`docs/composition.md`](docs/composition.md) first. It has the procedure and the rules, and points to [`docs/figma-mapping.md`](docs/figma-mapping.md) (Figma component to Beam component and prop) and [`docs/composition-examples.md`](docs/composition-examples.md) (two finished pages).

## Running the repo

Use the Node version in `.nvmrc` (`nvm use`). Lint and typecheck fail on older versions. Storybook runs with `yarn storybook` at <http://localhost:9000> by default. If another worktree already uses that port, check the terminal for the port it uses.

## Selects

Use `MenuSelectField` and `MenuMultiSelectField` for a new select. Both take nested options (a row with `children`). With form state, use `BoundMenuSelectField` and `BoundMenuMultiSelectField`.

`SelectField`, `MultiSelectField`, and `TreeSelectField`, and their `Bound*` wrappers, are deprecated. The contract is [`SelectFields.mdx`](src/inputs/MenuSelectField/SelectFields.mdx).

## Utility modules

In camelCase utility files (e.g. `formatDocumentTitle.ts`), put **types first**, then the **primary exported function** the file exists for, then other exports and private helpers. Do not bury the main export below unrelated helpers.

## Naming

Name functions and variables so a reader can tell **what** they act on or hold, not just the bare verb or generic noun (`flushRowState` over `flush`, `startDragSession` over `begin`, `draggedRowIds` over `stack`). Only add context when it genuinely improves readability — leave idiomatic or already-clear names short (`onChange`, not `onChangeTextInput`).

## Comments

Say what the code does. Name the result, where it comes from, and the case that changes the result (a fallback, a tree, a value that was removed). One or two lines. A second sentence is for that second case, not for a walk through the steps. Leave out a sentence that does not change what the reader does ("a flat list is unchanged", "so a nested current stays listed").

- **JSDoc:** The first line is a single sentence. Further sentences go in their own paragraphs. Use it on exports, and on a helper whose name does not carry that behavior. Point to `docs/` for a full contract (e.g. [`docs/layouts.md`](docs/layouts.md), [`docs/components.md`](docs/components.md)).
- **Inline comments:** Use them for non-obvious logic beside the code. One line when the behavior fits in one sentence.
- **Avoid:** Multi-paragraph JSDoc, a label for the next block ("for the pills", "flat case"), a stand-in for the data ("memory", "written"), restating the next line, and duplicating a contract that already lives in `docs/`.

## Testing

Use **vitest**, not Jest. Example:

```
npx vitest run src/forms/FormLines.test.tsx
```

Tests use a custom wrapper around React Testing Library: [`src/utils/rtl.tsx`](src/utils/rtl.tsx) and helpers in [`src/utils/rtlUtils.tsx`](src/utils/rtlUtils.tsx).

After editing a test file, run `yarn lint:fix:files` on that path (see **Linting** below). Before a PR, run `yarn lint:ci`.

### What to test

Test behavior: what renders, what is omitted, and what happens on interaction. Do not assert the default look — colors, type, fill, spacing, or other static styles. Chromatic snapshots stories for that. A style assertion belongs in a test only when the style is the behavior under test and no story captures it, which should be rare.

### Structure

- **One top-level `describe`:** The file has a single top-level `describe` named after the file (without extension), e.g. `describe("withRightPane", …)` in `withRightPane.test.ts`. Nest further `describe`s inside it.
- **Given/When/Then:** In each `it` block, use `// Given …` for setup, `// When …` for the action (render, click, rerender, etc.), and `// Then …` before assertions. Omit `When` only when there is no separate action step after setup. See [`PageHeaderLayout.test.tsx`](src/layouts/PageHeaderLayout/PageHeaderLayout.test.tsx).
- Each test should focus on one behavior; cover happy path and important edge cases.
- Use descriptive `it` names.
- **Inline test data:** Define props, items, and other fixtures **inside the `it` body** when only that test needs them. Extract a shared factory only when **multiple tests** need the same shape and duplicating it would hurt maintainability.
- **Describe-scoped helpers:** Helpers used only in one `describe` (e.g. a local `withState` wrapper) go **after all `it` / `test` cases** in that block (tests first, helpers last). Example: [`NavGroup.test.tsx`](src/components/NavLinks/NavGroup.test.tsx).
- **File-scoped helpers:** Harness components and factories shared across the file belong at **module level** (outside `describe`), typically after the `describe` block(s) — e.g. [`useSideNavLinkGroupExpanded.test.tsx`](src/components/SideNav/useSideNavLinkGroupExpanded.test.tsx). Prefer module level over nesting inside `describe`. Name a test-only component with a `Test` prefix (`TestHierarchyField`). A `Harness` suffix is the other accepted form; prefer the `Test` prefix.
- **No module-level fixture values:** Do not declare objects, arrays, or other non-trivial **values** at the top level of a test file. Vitest loads the whole module eagerly, so `const items = [{ … }]` at module scope runs even when this file’s tests do not. Module-level **functions** (factories, harness components) are fine. Inline literals inside an `it` body are preferred for one-off data.

### Selectors

- Prefer `data-testid` for DOM selection; avoid text, classes, or other brittle selectors.
- In tests, use each component’s default prefix (e.g. `r.sideNav_trigger`) — do not pass `data-testid` on the component under test.
- For **absence** checks, use `r.query.someTestId` (e.g. `expect(r.query.sideNav_section_label).toBeNull()`), not `r.queryByTestId("sideNav_section_label")`.

### Never query by accessible name

**Do not use `getByRole(role, { name })`** (or `getAllByRole` / `findByRole` / `queryByRole` with a `name`). It is the single most expensive thing a Beam test can do, and it has repeatedly caused CI timeouts.

Passing `name` makes Testing Library compute each candidate’s **accessible name** via `dom-accessibility-api`, which calls `getComputedStyle` on every candidate _and its subtree_. jsdom has no cascade cache, so each of those calls re-matches **every CSS rule in the document** — and Truss injects ~2.5k atomic utility rules (`.br4 { … }`), for ~2.7k rules total. Measured on a 14-option `TreeSelectField` listbox:

| Query                                            | Cost      |
| ------------------------------------------------ | --------- |
| `getByRole("option", { name: "Grandparent 0" })` | **270ms** |
| `getAllByRole("option")` (no `name`)             | 10ms      |
| `getByText("Grandparent 0")`                     | ~0ms      |
| the `click` itself                               | 10ms      |

That is ~96% of the interaction spent in jsdom’s CSS matcher, and it scales with both option count and stylesheet size. Three such lookups per test made `TreeFilter.test.tsx` take 1.1s locally and **16.4s in CI** (CI runs ~13x slower), blowing the 15s `testTimeout` on `main` and on unrelated branches until the queries were replaced.

Use instead:

- **Beam listbox options** — [`select(r.field, "Label")`](src/utils/rtlUtils.tsx) or `select(r.field, ["A", "B"])`, which opens the listbox and matches each option’s `data-label` / `data-key`. Related helpers: `getOptions(r.field)`, `getSelected(r.field)`.
- **Everything else** — `data-testid` via `useTestIds` (see above), or `getByText` when the text is unique.
- If you genuinely need role semantics, query the role **without** `name` (`getAllByRole("option")` is cheap) and narrow by `textContent` / `dataset` yourself.

### `useTestIds` for components

Use [`useTestIds`](src/utils/useTestIds.tsx) for any element tests need to target — do **not** set `data-testid={...}` by hand in components or tests.

```tsx
const tid = useTestIds(props, "myComponent");
return <div {...tid}>…</div>;
```

- **Never declare `"data-testid"` on a component’s props type.** Do not add `"data-testid"?: string` (or `data-testid?: string`) to `FooProps`. It is not part of the public API. `useTestIds(props, …)` already reads `props["data-testid"]` if a parent forwarded a prefix via `{...tid.child}`.
- Prefix comes from `props["data-testid"]` when a parent forwarded it, otherwise `defaultTestId(defaultPrefix)` (e.g. `"myComponent"`).
- Named parts use the proxy: `tid.trigger` → `{ "data-testid": "myComponent_trigger" }`.
- Apply with spreads only: `{...tid}` on the root, `{...tid.panel}` on named DOM nodes.
- **No entity ids in test ids.** Do not build test ids from row, record, or other data ids (`edit_${row.id}`); use the label or a fixed name instead. In tests, scope the lookup to its row or cell (e.g. `within(cell(r, 1, 2)).getByTestId("edit")`), since the same test id repeats across rows.
- **Nested components:** Parent spreads `tid` into the child (`<NavGroupTrigger {...tid} … />` or `<SideNavLinkGroupView {...tid.linkGroup} … />`); child calls `useTestIds(props, "trigger")` and spreads `{...tid.trigger}`. Do **not** build or pass `data-testid` strings by hand.

**Passing test ids to children** — spread the parent’s `tid` (or a scoped part like `tid.linkGroup`); never `data-testid={someVariable}`:

```tsx
// Parent (NavGroup)
const tid = useTestIds(props, "navGroup");
return (
  <div {...tid}>
    <NavGroupTrigger {...tid} label={label} … />
    <div {...tid.panel}>…</div>
  </div>
);

// Child (NavGroupTrigger)
const tid = useTestIds(props, "trigger");
return <button {...mergeProps(…, tid.trigger)}>…</button>;
```

References: [`NavGroup.tsx`](src/components/NavLinks/NavGroup.tsx), [`NavGroupTrigger.tsx`](src/components/NavLinks/NavGroupTrigger.tsx), [`SideNavLinkGroup.tsx`](src/components/SideNav/SideNavLinkGroup.tsx), [`SnackbarNotice.tsx`](src/components/Snackbar/SnackbarNotice.tsx).

### Interactions

Use helpers from `@homebound/rtl-utils` (re-exported via `rtl.tsx`), e.g. `click(r.save)`, `type(r.name, "value")`, `blur`, `focus`, `input`.

- **Do not await:** `click`, `type`, `blur`, `focus`, `input`, `change`
- **Await:** `render`, `clickAndWait`, `typeAndWait`, `changeAndWait`, `wait`

### Assertions and examples

- Prefer `toHaveTextContent`, `toBeInTheDocument`, `not.toBeDisabled`, `toHaveValue` as appropriate.
- Prefer `toBe` / `toBeDefined` / `toBeUndefined` over `toEqual` / `toBeTruthy` / `toBeFalsy`.
- Assert the whole value. Do not use `expect.objectContaining` or another partial matcher when the call or object is known. Write every field, including nested ones, so the assertion shows what was passed.
- Hard-code the expected value in the assertion. Write the labels, ids, and objects in the `expect`. A helper that derives the expected list from the fixture hides the value the test is checking.

Example tests: [`DateField.test.tsx`](src/inputs/DateFields/DateField.test.tsx), [`BoundDateField.test.tsx`](src/forms/BoundDateField.test.tsx), [`useTestIds.test.tsx`](src/utils/useTestIds.test.tsx), [`useFilter.test.tsx`](src/hooks/useFilter.test.tsx).

## Storybook

- Primary development surface for components; Storybook **helpers** (decorators, viewport modes) in [`src/utils/sb.tsx`](src/utils/sb.tsx); shared story **fixtures** in [`src/utils/sbComponents.tsx`](src/utils/sbComponents.tsx) — do not export reusable fixtures from `*.stories.tsx` or Storybook will register them as stories.
- Every feature should have at least one story; use `PlayFunction` for interaction states (hover, focus, etc.).
- Chromatic snapshots stories for visual regression. When a Chromatic mode name matches a Storybook viewport key, use [`viewportModes()`](src/utils/sb.tsx) (e.g. `modes: viewportModes("desktop", "mobile1")`). Keys are type-checked against Storybook's [`MINIMAL_VIEWPORTS`](https://storybook.js.org/docs/essentials/viewport#use-a-detailed-set-of-devices) (`mobile1` Small mobile, `mobile2` Large mobile, `tablet`, `desktop`) via the `StorybookViewportKey` type.
- **Chromatic budget:** Every snapshot costs CI time, so keep the count low.
  - One story per component by default. Use `LabeledExamples` or `samples` for variants instead of one story per variant.
  - Set `chromatic: { disableSnapshot: true }` (via `newStory` parameters) on behavior, harness, QA, and full-app demo stories. Stories covered by vitest should not snapshot.
  - Keep a snapshot when a story verifies visual placement, such as a spinner, loader, opened menu, or popover position.
  - Use `viewportModes(...)` only where responsive chrome changes. Do not add a mobile or tablet mode to play-only stories.
  - Do not snapshot `*.qa.stories.tsx` harnesses. Put them under the **Playground** section.
- **Playground section:** Behavior, harness, QA, and app-demo stories live under a `Playground/...` title, not under Components. The intro page is [`src/playground/Playground.mdx`](src/playground/Playground.mdx). Storybook sorts it last.
- **Helper placement:** Local helpers in `*.stories.tsx` go **at the bottom of the file**, after meta, story exports, and play functions. A helper used by only one story file stays in that file, however long it is; move it to `sbComponents.tsx` only when a second file needs it, and do not create a separate `sb*` file for it.
- **No module-level fixture values:** Do not declare objects, arrays, or other non-trivial values at the **top level** of a story file — Storybook loads modules eagerly. Use **factory functions** at the bottom (`function createItems() { return […]; }`) or inline values inside a story export.
- **Docs pages** are opt-in MDX (no repo-wide autodocs). The welcome page is [`src/intro/Welcome.mdx`](src/intro/Welcome.mdx) (sidebar **Intro**). Foundations overview: [`src/foundations/Foundations.mdx`](src/foundations/Foundations.mdx). Co-locate `Component.mdx` next to `Component.stories.tsx`. Layouts are a sidebar **section**: docs in [`src/layouts/WhichLayout.mdx`](src/layouts/WhichLayout.mdx) (**Which layout to use**) and [`src/layouts/Routing.mdx`](src/layouts/Routing.mdx) (**Routing**), then one story file per page shape — `Layouts/Table Page`, `Layouts/Overview Page`, and `Layouts/Workflows/*`. `Layouts/Forms` also holds [`src/layouts/Forms/FieldLayouts.mdx`](src/layouts/Forms/FieldLayouts.mdx) (**Docs**, a standalone page for `FieldLayout`, `FieldRow`, and `FieldRowItem`), `Field Layout` (page, workflow, and right-pane compositions), and `Field Row`, the width reference. Every layout story shows a complete app-page or workflow composition; do not add isolated stories for layout wrappers. Shared layout fixtures (`PlaceholderFields`, `createFormSections`, `createRightPaneTriggers`, `SideNavBrand`) live in [`src/utils/sbComponents.tsx`](src/utils/sbComponents.tsx).

## Design tokens

Authoring, structure, nomenclature, and commands: [`tokens/README.md`](tokens/README.md). Colors: Figma → [`tokens/figma-colors.raw.json`](tokens/figma-colors.raw.json) → `yarn generate:design-tokens` (writes [`tokens/color.json`](tokens/color.json) + Truss/CSS). Motion: edit [`tokens/motion.json`](tokens/motion.json), then the same generate. Also runs at the start of `yarn build` / `yarn build:truss`. Then `yarn validate:tokens`. **CI** runs **`yarn validate:tokens`** then **`yarn check:token-drift`** before `yarn build`; on drift, regenerate and commit `color.json`, `truss-token-vars.ts`, `truss-palette.ts`, `truss-motion.ts`, and `src/css/generated/theme-scopes.css`, and push. Roadmap: [`docs/design-tokens/README.md`](docs/design-tokens/README.md).

## Linting

Linting is [oxlint](https://oxc.rs/docs/guide/usage/linter) with type-aware rules, configured in `oxlint.config.ts` via `@homebound/eslint-config`. CI **`validate-code`** runs **`yarn lint:ci`** (oxlint with `--quiet`, so only errors fail the job). **Before opening a PR**, run **`yarn lint:ci`** and fix all reported issues so the lint job does not fail downstream.

Whenever you edit **`.ts` / `.tsx` / `.js` under `src/`**, run oxlint with **`--fix`** on those paths (then address anything left manually):

```
yarn lint:fix:files src/components/Example.tsx
```

Pass every touched path under `src/`. For a full-tree autofix, use **`yarn lint:fix`**.
