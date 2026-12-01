# Composition examples

Two Figma frames, and the Beam page each one becomes. Read [`composition.md`](composition.md) for the procedure and [`figma-mapping.md`](figma-mapping.md) for the lookup. The "Mistakes seen" lists are what earlier attempts got wrong.

## Change Event review (last step of a workflow)

Frame: Guided Change Event Workflow, `Create Change Event`, step 4 of 4.

Shell: `StepperLayout`, inside the app's usual outer chrome. The body of the last step is `FormSectionLayout`.

The body, with the shell and the app's data left out. The app supplies `changeEvent` and `reasons`:

```tsx
const formState = useFormState({
  config: {
    title: { type: "value" },
    reason: { type: "value" },
    description: { type: "value" },
    contractSigned: { type: "value" },
  },
  init: { input: changeEvent },
});

<FormSectionLayout
  title="Ready to Submit"
  description="…"
  initialFields={
    <FieldLayout>
      <BoundTextField field={formState.title} />
      <BoundMenuSelectField field={formState.reason} options={reasons} />
      <BoundTextAreaField field={formState.description} />
      <BoundCheckboxField field={formState.contractSigned} description="…" fullWidth />
    </FieldLayout>
  }
/>;
```

| Region in the frame | Beam |
| --- | --- |
| Small project line and title | `breadcrumbs={{ breadcrumbs: [{ label: "Lakeside", href: "#" }, { label: "8503 Lakemont", href: "#" }] }}`, `title="Create Change Event"` |
| Cancel, Save & Exit, Submit | `onCancel`, `onSaveAndExit`, `onComplete`, `nonStandardCompleteLabel="Submit"`. **Flag:** Submit is not Create, Save, or Publish. |
| Four tabs, three with checks | `steps` with four entries and `defaultStep="reviewChangeEvent"` (the step label in camelCase). |
| Circle comment button | `rightPaneTriggers: [{ icon: "comment", label: "Comments", content: <MissingComponent name="Comments pane" /> }]` on the step. `content` is required and the frame does not show the pane. |
| "Ready to Submit" and its text | `title` and `description` of `FormSectionLayout` |
| Title | `BoundTextField`. The fields from Title to the checkbox have no section title of their own, so they go in `initialFields` inside `FieldLayout`. |
| Reason | `BoundMenuSelectField`, one option, the one the frame shows |
| Description | `BoundTextAreaField` |
| Existing signed contract | `BoundCheckboxField` with `description` and `fullWidth` |
| Summary rows, label left and value right | Placeholder `Key Value`. **Flag:** `StaticField` stacks its label. |
| Files and the dashed upload box | A section with `title` and `description`. The upload box is a placeholder `Drag and Drop (Dropzone)`. |
| Approvals list | A section with `title` and `description`. The rows are a placeholder, since a row of avatar, name, and role is not a component. |
| What Happens Next | A section with `title` and `description` and no fields |
| Steps 1 to 3 | Not in the frame. Each is a placeholder step. |

State is one `useFormState` on the page, with `isDirty={() => formState.dirty}`.

Mistakes seen:

- Adding Reason options the frame does not show.
- Building the approvals rows from `Avatar` plus a CSS grid. The result differs from the frame in color, weight, and spacing.
- Leaving off `fullWidth` on the checkbox, so the description wraps at about 340 px.
- Inventing breadcrumb paths. Use `#`.

## Add Material (AI imported details)

Frame: Material Catalog Cleanup, `Add Material`, the Details step.

Shell: `StepperLayout aiMode`, inside the app's usual outer chrome. The body is `FormSectionLayout aiMode`.

The details fields, with the shell left out. `proposal` is the imported material, and the app supplies it:

```tsx
const formState = useFormState({
  config: {
    name: { type: "value" },
    brand: { type: "value" },
    sku: { type: "value" },
    description: { type: "value" },
  },
  init: { input: proposal },
});

<FormSectionLayout
  aiMode
  title="Details"
  sections={[
    {
      title: "Material Details",
      fields: (
        <FieldLayout>
          <BoundTextField field={formState.name} proposedValue={proposal.name} />
          <BoundTextField field={formState.brand} proposedValue={proposal.brand} />
          <BoundTextField field={formState.sku} proposedValue={proposal.sku} />
          <BoundTextAreaField field={formState.description} proposedValue={proposal.description} />
        </FieldLayout>
      ),
    },
  ]}
/>;
```

| Region in the frame | Beam |
| --- | --- |
| Small line, title, Cancel, Add | `breadcrumbs`, `title`, `onCancel`, `onComplete`, `nonStandardCompleteLabel="Add"`. **Flag:** Add is not a standard label. |
| Import and Details tabs | `steps`, `defaultStep="details"`. Import is a placeholder step. |
| Blueprint AI logo, card, purple title | Drawn by `aiMode`. Set `title` and `description`. |
| "6 variants have been added" strip with Next Variant | `AiSlimBanner` in `initialFields`. **Flag:** the frame runs it edge to edge and Beam insets it. |
| Material Details: name, item, brand, SKU, description | `BoundTextField`, `BoundMenuSelectField`, `BoundTextAreaField` in `FieldLayout`, each with `proposedValue` |
| Variant Details and Add Variant | A section with `actions: [{ label: "Add Variant", variant: "secondary", ... }]` |
| Variant 1 with a three dots button | `childSections`. The three dots button is a `menu` action. The frame does not show the menu, so give it one placeholder item or none. |
| Row of six photo thumbnails, some with a star | `RadioGroupField layout="thumbnail"` in a `Carousel`, with a solid-color `imgSrc` per option. **Flag:** the star has no Beam equivalent, and `SelectCardGroup` cards are larger and labeled. |
| Color and Weather Strip, and the next four rows | One `FieldRow` per pair. Selects are `BoundMenuSelectField`. Numbers are `BoundNumberField`. A 40% value is `type="percent"`. |
| Website | `BoundTextField` |
| Set as Default | `BoundCheckboxField` |
| Pricing and Lead Time | `AccordionList`, collapsed. The bodies are not in the frame. |

State is one `useFormState` with a list for the variants. Start it with the proposal values and pass the same values as `proposedValue`, so the form is not dirty and nothing is struck through.

Mistakes seen:

- Adding `required` to Name. The frame has no asterisk, and the page gated the Add button on it.
- Using `SelectCardGroup` for the photos. The cards wrap into large labeled tiles.
- Making up image files and card labels. Use a solid-color `imgSrc` and the labels the frame shows.
- Making up menu items such as Remove variant.
- Drawing the logo again. `aiMode` already does.
