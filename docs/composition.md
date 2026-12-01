# Composing a Beam page

Build a page by composing published Beam components. Pick the shell, split the body into regions, use the Beam component each region maps to, and copy structure from an existing page in the app.

| Need | Read |
| --- | --- |
| The shell for the page | **Layouts / Which layout to use** in the [Beam Storybook](https://main--60466f7d43c37c0021788867.chromatic.com/), then [`docs/layouts.md`](layouts.md) for nesting and scroll behavior |
| A Figma component's Beam component, props, or gap | [`docs/figma-mapping.md`](figma-mapping.md) |
| A finished example to copy | [`docs/composition-examples.md`](composition-examples.md), which has the code. Then the story source and the Storybook render below. |
| Setting up an app to use this with an AI agent | [`docs/consumer-ai-setup.md`](consumer-ai-setup.md) |

Read the examples first. For the full page, read the story source on GitHub, which is the code the Storybook pages are built from. Open the Storybook page last, to check the render.

| Page | Story source (GitHub, `main`) | Storybook page |
| --- | --- | --- |
| Form | [`FieldLayout.stories.tsx`](https://github.com/homebound-team/beam/blob/main/src/layouts/Forms/FieldLayout.stories.tsx) | **Layouts / Forms / Field Layout** |
| Table | [`TablePage.stories.tsx`](https://github.com/homebound-team/beam/blob/main/src/layouts/TablePage.stories.tsx) | **Layouts / Table Page** |
| Workflow | [`StepperLayout.stories.tsx`](https://github.com/homebound-team/beam/blob/main/src/layouts/Workflow/StepperLayout.stories.tsx), [`FocusedFormLayout.stories.tsx`](https://github.com/homebound-team/beam/blob/main/src/layouts/Workflow/FocusedFormLayout.stories.tsx) | **Layouts / Workflows / Stepper** and **Layouts / Workflows / Focused Form** |

## Procedure

1. **Read the frame.** Call `create_session` (it needs a `description`) for the file, then `get_design_context` and `get_screenshot`. `get_design_context` requires the Figma plugin's `figma-design-to-code` skill first. Its context is Tailwind markup with temporary asset URLs: use it to see the layout and the text, not as code to copy, and ignore its advice to download assets. If the context for a large frame is only a tree, fetch its child nodes (title row, each table column) one at a time. Ignore layers that are hidden or at opacity 0.
2. **Pick the shell** from Which layout to use:
   - A multi-step workflow is `StepperLayout`. A one-page workflow, with Cancel and Create but no step tabs, is `FocusedFormLayout`. `FormSectionLayout` is the body of each.
   - An app page with the global nav is `NavbarLayout` then `PageHeaderLayout`. See "Table page" below.

   The header is props, not components you place. See "Page chrome" in [`figma-mapping.md`](figma-mapping.md).
3. **Split the body into regions** and look up each in `figma-mapping.md`. Each region ends up as one of three outcomes, set by the Status column. See "Mapped, Use and flag, or placeholder" below.
4. **Ask once, if the page has inputs.** Ask one batch of questions. Skip it when the frame has no inputs.
   - Is this page form-backed? The default is yes, with `useFormState` and `Bound*` fields. If no, use the unbound fields and skip steps 5 and 6.
   - What is the mutation input type? A type name or a pasted type is fine. If none is given, build from the frame's fields only and flag that in the report.
   - Where do the initial values come from, including any required key the frame does not show? Examples are the query result, a route param, or a constant.
5. **Build the form state from the input.**
   - Put every required (non-null) field in the config. Put an optional field in only when the frame shows it.
   - A required key the frame does not show, such as `id`, goes in the config and is initialized from the source in step 4, but no field renders for it. A field named `id` is already the id key. Any other name needs `isIdKey: true`.
   - Add the `required` rule only to a field the frame shows with an asterisk.
   - An optional key the frame does not show is left out and not reported.
6. **Map frame fields to input keys.**
   - Match each frame label to a key, and pick the `Bound*` field from the input type. A cents amount is `BoundNumberField` with `type="cents"`.
   - If two keys are plausible for one field, ask.
   - If no key matches, use a placeholder and flag it.
   - If the choice does not change what gets built, decide and report it.
   - A required nested object or list in the input gets a question.
7. **Copy structure and conventions.** Find the closest existing page of the same kind in the app (form, workflow, or table) and copy its wrappers, routing, data fetching, and chrome. That includes the env banner and whether the page is a standalone focused layout or sits under the navbar. Frames often omit chrome, so do not drop it because the frame does not show it. If the app has no similar page, use [`layouts.md`](layouts.md) for nesting order and standalone workflow layouts. For structure, use [`composition-examples.md`](composition-examples.md) first, then the story source in the table above, then the Storybook render. A stepper needs a router above it.
8. **Verify.** Run the app's own lint, typecheck, and test commands, found in its `AGENTS.md` or `package.json`. Then check the real rendering: wire the page into the router, and if you can run the app and reach the page, load it and compare it with the frame. If auth or data blocks that, do not force it. Report where the page is wired and how an engineer reaches it (URL, required role, seed data, query args). If the app has Storybook, add a story too.
9. **Report.** End with two lists and a note.
   - Placeholders and compositions, with the candidates you rejected. A frame field with no input key is a placeholder.
   - Flags that need a person: labels, mappings, assumptions, anything in the frame that looks like a design mistake, and any text, option, field, or behavior you added that the frame does not show. Form-state items go here too: required keys the frame does not show and where their values come from, type disagreements (a date picker over a `String` key), and a required key shown without an asterisk.
   - A note on where the page is wired and how to reach it for manual testing.

   Ids and `#` hrefs are not flags.

## Rules

- **Build only what the frame shows.** Do not add form rules, required markers, select options, menu items, or behavior the frame does not show. A select shows only the options the frame shows, which can be none. A field is `required` only when the frame shows the asterisk.
- **Chrome follows the app.** The env banner, the navbar, and the choice of a focused layout come from the app's existing pages, not the frame. Frames often omit them.
- **Props, not variants.** Use the Beam component whose props express the region. Do not add a prop that exists only as a Figma variant. Pressed, hover, and focus are interaction states, not props.
- **One Figma text field is several Beam fields.** A name is `TextField`. An amount is `NumberField`. A date is `DateField`. A multi-line box is `TextAreaField`. The same split applies to the `Bound*` fields.
- **Do not size fields or space sections.** Fields fill their container, so pass no width and no `fullWidth`. `FieldLayout` sets the gap between fields, and `FieldRow` sets columns from its own width. `FormSectionLayout` sets the space between sections, so put each section in it and do not match the frame's gaps.
- **Do not download Figma asset URLs.** They expire. Use a placeholder for a photo. Icons come from `Icon`.
- **No match for the whole? Compose it from parts.** Find a Beam component for each piece and flag the composition. A product photo with a row of swatches under it is `EntityLockup` plus `RadioGroupField layout="thumbnail"` in a `Carousel`. See "Compose from parts" in [`figma-mapping.md`](figma-mapping.md). Do not build a new component.
- **Not sure a component fits? Use a placeholder and flag it.** Use one only for a piece with no candidate, one per missing region (a row group, a pane) and not one per item inside it. Name the candidates you rejected in it.
- **Labels.** The complete button label is `Create`, `Save`, or `Publish`. Any other label needs `nonStandardCompleteLabel` and a flag for design.

## Mapped, Use and flag, or placeholder

| Status in the mapping | What to do |
| --- | --- |
| Mapped | Use the Beam component. |
| Use and flag | Use the Beam component. List the difference from the frame in your report. |
| Compose | No whole component, but the pieces map. Use them and list the composition. |
| Placeholder | Do not use a Beam component. Put the placeholder below in the region and list it. |

A Partial row's Notes column says which of the last three applies.

The placeholder is a dashed gray box that names the missing component, what the frame shows there, and the candidates that did not fit. Define it next to the page. Do not export it.

```tsx
function MissingComponent({ name, candidates, children }: { name: string; candidates?: string; children?: ReactNode }) {
  return (
    <div css={Css.p2.br8.bgGray100.ba.bcGray300.bsDashed.$}>
      <div css={Css.smSb.$}>Missing component: {name}</div>
      {children && <div css={Css.xs.gray700.$}>{children}</div>}
      {candidates && <div css={Css.xs.gray700.$}>Candidates: {candidates}</div>}
    </div>
  );
}
```

## Form page

A page with a form object uses `useFormState` and `Bound*` fields. A page without one uses the unbound field (`TextField`, `NumberField`, `DateField`). `FieldLayout` stacks the fields with the gap between them. `FormLines` and `FieldGroup` are deprecated, so do not use them.

`Bound*` fields wrap themselves in an `Observer`, so do not wrap a page or section around them. Wrap only the part of the render that reads observable state directly, such as mapping over `formState` rows.

Put related fields side by side in a `FieldRow`. It sets the columns from its own width and stacks them when the column is narrow, so don't size them yourself. The usage is on the **Layouts / Forms / Docs** page.

Steps 4 to 6 of the procedure say which fields go in the form state and how to map the frame to them. The app supplies the query result, validation policy, permissions, and the mutation. This snippet leaves those as `tradePartner` and `saveDraft`.

```tsx
const formState = useFormState({
  config: {
    name: { type: "value" },
    contractAmountInCents: { type: "value" },
    startDate: { type: "value" },
  },
  init: { input: tradePartner },
});

<FormSectionLayout
  title="Trade Partners"
  actions={[{ label: "Save draft", onClick: saveDraft, variant: "tertiary" }]}
  initialFields={
    <FieldLayout>
      <BoundTextField field={formState.name} label="Name" />
    </FieldLayout>
  }
  sections={[
    {
      title: "General Contractor",
      fields: (
        <FieldLayout>
          <FieldRow>
            <BoundNumberField field={formState.contractAmountInCents} label="Contract amount" type="cents" />
            <BoundDateField field={formState.startDate} label="Start date" />
          </FieldRow>
        </FieldLayout>
      ),
    },
  ]}
/>
```

The same composition, rendered, is **Layouts / Forms / Field Layout** in the Beam Storybook.

## Table page

The page header, a title row, then the table. The header props are `title`, `breadcrumbs`, `tabs` (`{ tabs, selected, onChange }`), and `rightSlot` for a select, button, and icon button in the frame's order. `actions` renders before `rightSlot`.

- **Title row:** a section title with a supporting line and an Add button is `ContentHeader level={3}` with `actions`.
- **Search, filters, column picker:** these come from `GridTableLayout`. Add only the filters the frame names. It draws a Filter button once there are three or more, so a frame whose Filter button names none gets one filter or none, and a flag. Do not invent filters or the code that filters rows.
- **Empty cells:** match the frame. `""` (or `null`) renders a dash, because `GridTable` defaults `style.emptyCell` to `"-"`, so return that when the frame shows a dash and never write the dash yourself. When the frame shows a blank cell, return `emptyCell` from `@homebound/beam`, which renders an empty fragment.
- **Cells:** a filled gray type chip is a `Tag`. Outlined code pills are `Tag`s in a `TagGroup`. A trash icon in each row is `rowActionsColumn`. Inputs in each row are `fieldColumn`, a drag handle is `dragHandleColumn`, and a collapse chevron on a grouped row is `collapseColumn`; the `GridTable` stories show each.
- **A table in a narrow column** with no search, filters, or column picker is a plain `GridTable` in `CenteredLayout size="sm"`, one per group when the frame draws a header for each. Use `ContentHeader` above it.
- **Header controls:** a select in `rightSlot` is the one field you wrap at the frame's width. An icon button whose menu the frame does not show is an `IconButton`.
- **Sizes:** row heights and tag wrapping follow Beam, so do not match them. Do not set `w`. Give a column the frame's width as a minimum (`mw: "223px"`, in px), so it can grow and still holds its width on a phone. Leave the width of built-in columns (`rowActionsColumn`, `selectColumn`, `collapseColumn`, `dragHandleColumn`) as they are.

```tsx
<NavbarLayout navbar={navbar}>
  <PageHeaderLayout pageHeader={{ title, breadcrumbs: { breadcrumbs: [{ label, href: "#" }] }, tabs, rightSlot }}>
    <ContentHeader level={3} title="Section title" description="…" actions={[{ label: "Add", icon: "plus", variant: "secondary", onClick }]} />
    <GridTableLayout layoutState={layoutState} tableProps={{ columns, rows }} />
  </PageHeaderLayout>
</NavbarLayout>
```

The finished page is in [`TablePage.stories.tsx`](https://github.com/homebound-team/beam/blob/main/src/layouts/TablePage.stories.tsx), and renders as **Layouts / Table Page** in the Beam Storybook. For `navbar`, use the app's own navbar.

## Workflow page

A workflow keeps one form state on the page and passes it to each step, so a step change does not lose edits. The page passes `isDirty` and the step labels, and the stepper draws the tabs, Cancel, Back, Save & Exit, and the complete button.

`aiMode` on `StepperLayout` and on `FormSectionLayout` together give the AI wash, the card, the logo, and the gradient title. Do not add the logo yourself. To show an imported value as proposed, pass `proposedValue` to the field and start the form with the same value, so the form is not dirty.

The finished pages are in [`composition-examples.md`](composition-examples.md).
