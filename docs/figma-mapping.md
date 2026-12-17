# Figma to Beam mapping

How `BEAM_27_LIBRARY` components map to Beam components. The map is not one-to-one. One Figma component can stand in for several Beam components, and one Beam component can span several Figma pages.

Read it with [`docs/composition.md`](composition.md). When a region has no match, compose it from parts (see "Compose from parts"), and leave a "Missing component" placeholder only for a piece with no candidate. The placeholder names the piece, says what the frame shows there, and lists the candidates it rejected. See "Mapped, Use and flag, or placeholder" in [`composition.md`](composition.md). Do not build a new component for it.

| Status | Meaning | What to do |
| --- | --- | --- |
| Mapped | `BEAM_27_LIBRARY` has a component and Beam has a component that expresses it. | Use it. |
| Partial | One side covers only some variants or lives only as a proposal or a doc frame. | The Notes column says **Use and flag** or **Placeholder**. With neither, use a placeholder. |
| No Figma | Beam has the component and `BEAM_27_LIBRARY` has no component for it. | Use it if the frame shows the pattern. |
| No code | `BEAM_27_LIBRARY` has the component and Beam has no component for it. | Placeholder. |

## Page chrome and props that are not components

Some things in a frame are props, not components you place. Look here before looking for a component.

| In the frame | In Beam |
| --- | --- |
| Workflow header: title, small project line above it | `title` and `breadcrumbs` on `StepperLayout` or `FocusedFormLayout`. Note the shape: `breadcrumbs={{ breadcrumbs: [{ label, href }] }}`. A frame has no link targets, so use `#`. |
| Workflow header: Cancel, Save & Exit, complete button | `onCancel`, `onSaveAndExit`, `onComplete`, `nonStandardCompleteLabel` on `StepperLayout` (`completeLabel` on `FocusedFormLayout`). Cancel is always there. Save & Exit shows only with `onSaveAndExit`. Steps before the last show Continue and the last step shows the complete label. A "Next" in the frame is Beam's Continue: flag the label. Back is an icon on mobile only. `aiMode` makes the primary button the AI button. |
| Workflow step tabs with checks | `steps` on `StepperLayout`. Earlier steps show the check by themselves. |
| Circle comment or help button at the right of a workflow body (`CircleButton`) | `rightPaneTriggers` on the step. It draws a circle `IconButton`. The pane content is not in the frame, so use a placeholder. |
| Colored environment bar at the top | `env` on `EnvironmentBannerLayout`. Follow the app's convention, since the frame may omit the bar. |
| Purple wash, card, Blueprint AI logo, gradient title | `aiMode` on `StepperLayout` and `FormSectionLayout`. Do not draw the logo. |
| Purple tinted field value | `proposedValue` on the field. Start the form with the same value, so it is not dirty. |
| Strip with a star, a message, and a text link above the form | `AiSlimBanner` in `initialFields`. It sits inside the card padding. The frame runs it edge to edge, so flag that. |
| A form with no form-level title, only equal sections | The first section's title and description are the `FormSectionLayout` `title` and `description`, its fields are `initialFields`, and the rest are `sections`. Flag it. |
| Left list of category links beside a form | `withJumpLinks` on `FormSectionLayout`. The links are the section titles, so each link is a `sections` entry. A section the frame does not open gets a placeholder. Never place `JumpLink`s yourself: the layout keeps the rail sticky, tracks the active link, and hides it on small screens. |
| Right pane drawn open | `withRightPane` on the page's `FormSectionLayout`, and `openRightPane` from `useRightPaneActions` in an effect on mount. Do not also set `rightPaneTriggers`. The pane is 448 px, and the frame's may differ. |
| Section title, description, and a button at its right | A `FormSectionLayout` section with `title`, `description`, and `actions`. |
| Indented sub-section with a title and a three dots button | `childSections` with a `menu` action. |
| Two fields side by side | `FieldRow`, in equal columns (the default is the child count, up to 4). When one is narrower, count the frame's column grid, set `columns` to it (up to 4), and wrap the wider field in `FieldRowItem span`. A narrow field before a wide one on a 4 column grid is `<FieldRow columns={4}>` with `<FieldRowItem span={3}>` on the wide one. |
| Checkbox with a long description | `Checkbox` with `description` and `fullWidth`. Without `fullWidth` the text wraps at about 340 px. |

## Figma to Beam

| Figma page / component set | Beam | Status | Notes |
| --- | --- | --- | --- |
| Buttons / `Buttons` (Primary, Secondary, Tertiary, Danger, Text Link, Dropdown, Ai) | `Button`, `ButtonMenu` for Dropdown | Partial | `Button` also has `secondaryBlack`, `tertiaryDanger`, `caution`, `quaternary`, `textSecondary` with no Figma type. |
| Button Group / `Button Group` | `ButtonGroup` | Mapped | |
| Icon Button / `Icon Buttons` | `IconButton` | Mapped | |
| Bulk Edit / `Bulk Action Button` | `BulkActionButton` | Mapped | |
| Text Field (+ Search) / `Text Field` (Default, Placeholder, Number, AI) | `TextField`, `NumberField`, `TextAreaField`, `DateField`, any field with `proposedValue` for AI | Mapped | One Figma component covers several Beam fields. Pick by data type. Codes and ids, such as a plan number, are `TextField`. Use `TextAreaField` for a tall box. `[WIP] Text Area` and `[WIP] Date Field` exist. A 40% value is `NumberField` with `type="percent"`, and the value is 40. |
| Select (Dropdown) / `Select` | `MenuSelectField` | Mapped | `SelectField` is deprecated. A select stays single even when its label is plural, such as "Market(s)", unless the frame shows chips or a count. |
| Select + Multiselect, MultiSelect Variants | `MenuMultiSelectField` | Partial | MultiSelect Variants is an exploration, not a published component. |
| Checkbox / `Checkbox` | `Checkbox`, `BoundCheckboxField` | Mapped | The Figma component is the box. A label with a description is `Checkbox` with `description`. Pass `fullWidth` when the frame shows the description running the full width. |
| Select Cards / `select card` (Icon, Radio, Image, Image + Tag, Radio + Tag) | `SelectCardGroup` | Partial | Use and flag for cards with a label. A row of small unlabeled image thumbnails, such as a variant photo picker, is `RadioGroupField layout="thumbnail"`: see Compose from parts. Beam image cards are at least 192 px wide with a visible label. |
| Tags / `Tags` (7 colors) | `Tag`, `TagGroup` | Mapped | Figma colors map to `type`: info, update, warning, error, success, neutral, ai. |
| Tags / `Context Tag` | `ContextTag` | Mapped | |
| Badge / `badges` | `CountBadge` | Mapped | |
| Pills / `Pill` (Default, Filter, multi) | `Pill`, `FilterPill`, `SelectedOptionPill`, `SelectionSummaryPill` | Partial | |
| Cards / `Card` (Product Offering, Material, Configuration) | `Card`, `BaseCard`, `LinkCard` | Partial | `Card` has `card` and `list` types. |
| Banners / `UPDATES BANNER` | `StatusBanner`, `PageBanner` | Partial | `Banner` has error, warning, success, info, alert with no Figma component. |
| In-Line Banners / `Inline feedback` | `InlineFeedbackBanner` | Mapped | |
| Ai Banners | `AiBanner`, `AiSlimBanner`, `AiLinkCardGroup` | Mapped | `AiSlimBanner` in a form goes in `initialFields` and is inset by the card padding. |
| Ai Loader | `AiLoader`, `AiLoadingPanel` | Mapped | |
| Ai Input Fields | `ProposedValue`, the `proposedValue` prop | Mapped | |
| Jump Links / `Jump Link` | `JumpLink` | Mapped | A rail of them is `withJumpLinks` on `FormSectionLayout`. See Page chrome. |
| Stepper Tabs / `stepper tab`, `stepper` | `StepperTabs`, `Stepper` | Mapped | |
| Tabs / `Tab`, `Tab Group` | `Tabs`, `TabsWithContent` | Mapped | |
| Form Sections / `Form Sections` | `FormSectionLayout` | Mapped | Section Types map to the title, a section, and a child section. |
| Headers & Footers / `Header_Desktop` | `PageHeaderLayout`, `PageHeader` | Mapped | `With Tag` and `tag` map to the `tag` prop (`Tag`, 16px after the title). |
| Headers & Footers / `Header_Stepper`, `Footer` | `StepperLayout`, `WorkflowActions` | Mapped | These are props, not components. See Page chrome above. The complete label is limited to `Create`, `Save`, `Publish`. Anything else needs `nonStandardCompleteLabel` and a flag for design. |
| Modals / `Modal` | `useModal`, `ModalHeader`, `ModalBody`, `ModalFooter` | Mapped | |
| Menus / `Menu Item` | `ButtonMenu` | Partial | |
| Navigation- Side, Mobile Nav | `SideNavLayout`, `SideNav`, `AppNav` | Mapped | |
| Navigation- Top / `Top Nav Bar` | `Navbar`, `NavbarLayout` | Mapped | |
| Progress Bar / `ProgressBar` | `ProgressBar` | Mapped | |
| Table Cells, Table Companion Rows, Table Header, Filters | `GridTable`, `GridTableLayout`, `Filters` | Partial | Cell types map to column definitions, not to separate components. **Use and flag.** See "Table page" in [`composition.md`](composition.md). Outlined code pills in cells are `Tag` in a `TagGroup`. |
| Table Summary | `TableSummary`, `StackBarGraph` | Mapped | |
| Logos, Icons, Illustrations | `BeamLogo`, `BlueprintAiLogo`, `Icon`, `illustrations/*` | Mapped | |
| Drag to Upload / `Drag and Drop` (Inline, Compact, Tile, Dropzone) | none | No code | Placeholder. `DocumentUploadIllustration` is an image only. |
| Brandon's Playground / `Proposal/Key Value` | none | No code | Proposal. Placeholder for label-left, value-right rows. `StaticField` stacks the label above the value, and its `labelStyle="left"` is deprecated. Use `StaticField` only when the frame stacks the label. |
| Brandon's Playground / `Proposal/Stat Card` | none | No code | Proposal. |
| Brandon's Playground / `Right Pane (RightPanePanel 448)` | `RightPaneLayout`, `RightPanePanel` | Partial | Proposal. |

## Compose from parts

A region with no component of its own is often built from ones that exist. Compose it, and list the composition in your report.

| Region in the frame | Compose from |
| --- | --- |
| Product row: photo, name, tag, description, price | `EntityLockup`, with `Tag` and the price in `right` |
| Compact list of changed products in a pane | `EntityLockup compact` rows under a group title |
| Row of small swatches under a product, one selected | `RadioGroupField layout="thumbnail"` with an `imgSrc` per option, inside a `Carousel`, even when the frame's row fits, because a narrow screen overflows it. Thumbnails are 32 px, and the frame may draw 28. `originalValue` captions the current and the new one. |
| Product photo and its swatches, picked as a choice | The two rows above, one under the other |

Add a row here when a composition proves out, so the next page starts from it.

## Beam without a `BEAM_27_LIBRARY` component

Each gets a `[WIP]` page in `BEAM_27_LIBRARY`, one component per page, with variants and examples.

| Beam | Figma today | WIP page |
| --- | --- | --- |
| `Accordion`, `AccordionList` | None. Screens use `Accordion Section` from the older Beam Component Library. | `[WIP] Accordion` |
| `Avatar`, `AvatarGroup` | Only `Table-Cells / Avatar` | `[WIP] Avatar`. `AvatarButton` is not drawn. A list row of avatar, name, and role is not a Beam component, so use a placeholder. `Avatar` with `showName` is semibold and gray where a frame may show a blue circle and regular text. |
| `Breadcrumbs` | Only frames inside Table Cells and Companion Rows | `[WIP] Breadcrumbs` |
| `TextAreaField` | None | `[WIP] Text Area` |
| `RichTextField` | None | `[WIP] Rich Text Field`. Toolbar icons are text stand-ins. |
| `DateField`, `DateRangeField` | None | `[WIP] Date Field`. The calendar icon is a placeholder. The picker popover and `ButtonDatePicker` are not drawn. |
| `Switch` | None | `[WIP] Switch`. `SwitchGroup` is not drawn. |
| `ToggleButton` | None | `[WIP] Toggle Button` |
| `RadioGroupField`, `StyledRadio` | `Radio Button` in the older Beam Component Library | `[WIP] Radio Group`. The thumbnail layout is not drawn. |
| `CheckboxGroup` | `Checkbox Group` in the older Beam Component Library | `[WIP] Checkbox Group` |
| `DeprecatedChip`, `DeprecatedChips`, `DeprecatedToggleChip`, `DeprecatedToggleChips` (formerly `Chip`, `Chips`, `ToggleChip`, `ToggleChips`) | `Chip` frames inside doc pages, no component | All are `@deprecated` — use `Tag` (typically `variant="secondary"` for the default chip) and `TagGroup` instead. Chips inside table cells are `Tag`s: see Table Cells. |
| `Tooltip` | Only tooltip variants inside Table Cells | `[WIP] Tooltip`. The arrow and shadow are not drawn. |
| `Toast`, `Snackbar` | `Toast` on the Grave page | `[WIP] Snackbar`. The expand link and mobile layout are not drawn. |
| `Pagination` | None | `[WIP] Pagination` |
| `Loader`, `LoadingSkeleton` | None | `[WIP] Loader` |
| `EntityLockup` | None | `[WIP] Entity Lockup`. An item row of image, name, tag, description, and price is `EntityLockup`, and `compact` is the list of small products in a pane. It needs an `imgSrc`, so use a plain solid-color image and flag it. |
| `EnvironmentBanner` | None | `[WIP] Environment Banner`. The inverted corners are not drawn. The impersonate icon is a placeholder. |
| `AutoSaveIndicator` | None | `[WIP] Auto Save Indicator`. The cloud icon is a placeholder. |
| `SuperDrawer`, `SuperDrawerContent` | Right pane proposal only | `[WIP] Super Drawer`. The Back button has no chevron. |
| `StaticField`, `FieldRow` | None. Playground has a static bill-details frame. | `[WIP] Static Field`. `FieldRowItem` spans and `FieldLayout` are not drawn. |
| `Carousel` | None | `[WIP] Carousel`. The right chevron is the left chevron rotated. |
| `AiProgressButton` | `Buttons` has an `Ai` type, which always shows the label | `[WIP] Ai Progress Button`. The star is a placeholder. |
| `AiPanel`, `AiCard` | The `AI Background` paint style | None. They are escape hatches. Use `Ai Banners`, `Ai Loader`, or the `AI Background` style. |

All of these pages are unpublished and not reviewed by design. Icons the library lacks and that pages stand in for: `user`, `calendar`, `chevronRight`, `checkCircle`, `bold`, `italic`, `strikethrough`, `link`, list icons, `cloudSave`, `impersonate`, `aiStarMono`.

## Variant and property to prop

How a `BEAM_27_LIBRARY` variant or property becomes a Beam prop. Hover, pressed, and focus are interaction states and map to nothing.

| Figma | Property | Beam prop |
| --- | --- | --- |
| `Buttons` | Type: Primary, Secondary, Tertiary, Danger, Text Link, Ai | `variant`: `primary`, `secondary`, `tertiary`, `danger`, `text`, `ai` |
| `Buttons` | Type: Dropdown | `ButtonMenu` |
| `Buttons` | State: Disabled | `disabled` (a string or node is the reason shown in a tooltip) |
| `Buttons` | Icon | `icon` (an `Icon` name) |
| `Buttons` | Size | `size`: `sm` 32, `md` 40, `lg` 48 |
| `Text Field`, `Select`, `Text Area`, `Date Field` | Label | `label` |
| same | Helper Text | `helperText` |
| same | State: Error | `errorMsg`. With a form state field the validation rule sets it. |
| same | State: Disabled | `disabled`. Read only is `readOnly`. |
| same | Type: Placeholder | `placeholder` |
| same | Type: AI | `proposedValue` |
| same | Icon | `startAdornment` |
| `Tags` | Color | `type`: `info`, `update`, `warning`, `error`, `success`, `neutral`, `ai` |
| `Checkbox` | Checked: Yes, No, Indeterminate | `selected`: `true`, `false`, `"indeterminate"` |
| `Icon Buttons` | Type: No Outline, Outline | `variant` of `IconButton`: `default`, `outline`. `circle` is a third variant with no Figma type. |

## Used in reviewed screens, not in `BEAM_27_LIBRARY`

The Guided Change Event Workflow and Material Catalog Cleanup files subscribe to five libraries, including the older ✨Beam Component Library and 2025 UX Standardization. Several instances come from those instead.

| Component | Source | Beam | Action |
| --- | --- | --- | --- |
| `Accordion Section` | ✨Beam Component Library | `AccordionList` | Swap once `[WIP] Accordion` is published |
| `Checkbox` | ✨Beam Component Library | `Checkbox` | Swap to the `BEAM_27_LIBRARY` `Checkbox` |
| `buttons / Secondary Button [ARCHIVE]` | ✨Beam Component Library | `Button` (`secondary`) | Swap to `Buttons` |
| `Left Nav Link_Individual` | ✨Beam Component Library | `SideNav` | Swap to `Nav links` |
| `Form Sections` (older key) | ✨Beam Component Library | `FormSectionLayout` | Swap to the current `Form Sections` |
| `PAGE HEADER [ARCHIVE]` | Archived | `PageHeaderLayout` | Swap to `Header_Desktop` |
| `Text Field [ARCHIVE]` | Archived | `TextField`, `TextAreaField` | Swap to `Text Field`. A tall box is `TextAreaField`. |
| `CircleButton` | ✨Beam Component Library | `IconButton` with `variant="circle"`, via `rightPaneTriggers` in a workflow | Seen as the comment button at the right of a workflow body. Confirm elsewhere. |
| `IconContainer` | ✨Beam Component Library | None confirmed | Ask design which Beam component it is |
| `AI TAG` | Local to the file | `Tag` (`ai`) | Swap to `Tags`, color Purple/Ai |
| `variant photo` | Local to the file | `RadioGroupField layout="thumbnail"` | Compose. See Compose from parts. |
| `scrollbar` | Unresolved | None | Browser chrome. Ignore. |

Parts of both screens are not instances at all: the Change Event summary rows, approvals list, and file upload, and the `[ARCHIVE]` layers and flattened PNG buttons in the Material file. Compose each from parts where a row of "Compose from parts" fits, and use a placeholder for the rest, as in [`composition-examples.md`](composition-examples.md).
