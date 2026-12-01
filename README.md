[![npm](https://img.shields.io/npm/v/@homebound/beam)](https://www.npmjs.com/package/@homebound/beam)

# 🪵 Beam Design System

Homebound's React component design system.

_To see the latest designs, check out the [Figma](https://www.figma.com/design/62R8KiDklvgBBSH0mQGWHo/BEAM_27_LIBRARY?node-id=0-1&p=f&m=draw) file._

## Page layout shells

Standard **app shell** composition (global nav + body, sidebar + content, page header + body) is implemented as **`NavbarLayout`**, **`SideNavLayout`**, and **`PageHeaderLayout`** from this package. Source lives in **`src/layouts/`** (sibling of `src/components/`). Full setup and composition rules: [`docs/layouts.md`](docs/layouts.md) — also published in the npm package at `node_modules/@homebound/beam/docs/layouts.md`. How to fill a page with Beam components: [`docs/composition.md`](docs/composition.md) — also at `node_modules/@homebound/beam/docs/composition.md`. To set up a consuming app for AI-assisted page building, see [`docs/consumer-ai-setup.md`](docs/consumer-ai-setup.md).

Component file structure (imports, props types, implementation, module helpers): [`docs/components.md`](docs/components.md).

## Getting Started

```bash
# Only when running for the first time to install dependencies for Beam & Truss
> yarn
> cd ./truss && npm i # Note that this will change director to /truss

# Easiest way to start. This runs Storybook.
> yarn start

# Re-build src/Css.ts after changing truss/ config files
> yarn build:truss

# Automatically re-build src/Css.ts after changing truss/ config files
> yarn watch:truss
```

## Beam's API Design Approach

tldr: **Consistency & Brevity** over **Power & Flexibility**.

Beam is "_Homebound's_ Design System". Given this extremely narrow purpose, we can lean into the simplicity of:

- We don't need to support everything for everyone
- We can prefer API/UX consistency & simplicity over configuration & complexity

The most concrete manifestation of this is that we want to _provide as few props as possible_.

Fewer props generally means:

1. More consistent UX for users (the component cannot behave in N different ways, depending on the page the user sees it on)
2. Easier usage for client applications (fewer props to know and understand "...should I set this or not?")
3. Simpler implementation for Beam components and maintainers
4. More flexibility to change the internal implementations of Beam components and roll out them relatively easily.

All of these points are generally in stark contrast to traditional, "big" UI toolkits like Material UI, Carbon from IBM, Spectrum from Adobe, etc., where they have to be "everything for everyone", and have the large API surface areas and complexity that comes with it.

For them, a MUI application in Company A shouldn't have to look & behave exactly like a MUI application in Company B. Which makes sense.

But for Beam at Homebound, we specifically _want_ a component that behaves in our App A to look & behave the same as it does in our App B.

## Adding Props Checklist

When designers have new Figmas, or give UX feedback, that would require adding new stylistic props to Beam components (i.e. props to change color, size, layout, etc), we should:

- Let them know their change doesn't match the existing Beam style, and confirm they really meant for this to be a non-standard change (discouraged).

- Ask them if they want this change to be rolled out app-wide, which would be fine & means we can avoid adding the per-page props (preferred).

- If they insist this is both a necessary change, but not app-wide, can we describe this ask as a "variant" or "style" or other "high-level knob", that is not making pages pick individual, low-level pixels and color values (fine now & then).

## Beam and Open Source

As we open source Beam, this vision of "as few props as possible", "components must look _the same_ in every app" doesn't seem like something that other companies/projects would adopt (i.e. surely they want different colors, slightly different behavior to suit their user base, etc.).

Our proposal for solving this tension is to adopt a radically different model than "pull in the Beam npm library into your app and just use it as-is" (although you're free to do that too): it's forking.

"Adopters" of Beam should of course contribute back bug fixes and feature improvements; but they should also feel free (and encouraged) to run their own company-specific forks, and "customize by changing the source".

In this way, Beam should be seen as a place to "copy & paste" start from, rather than a project that will have 1,000s of npm downloads, and 100s of companies all collaborating on getting this _one_ `TextField` implementation to behave in the 101 different ways that they each want.

## Alpha release

Beam follows [semantic releases](https://semantic-release.gitbook.io/semantic-release/recipes/release-workflow/pre-releases).

If you want to make an alpha release, just create/push to the `alpha` branch.

You don't need to create a PR for the `alpha` branch.
