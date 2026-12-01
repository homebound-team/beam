# Consumer AI setup

Set up an app to build Beam pages from Figma frames with an AI coding agent. This works with Cursor and Claude Code. The procedure itself is in [`composition.md`](composition.md) and ships with `@homebound/beam`. This page covers how to connect an app to it.

## Prerequisites

- `@homebound/beam` is installed in the app. The docs and the skill come with it.
- The Figma MCP server is connected to your agent. Step 1 of the procedure reads the frame with `get_design_context` and `get_screenshot`.
- If your agent has the Figma plugin, its `figma-design-to-code` skill is available. `get_design_context` needs it.

## 1. Point AGENTS.md at the procedure

Add this to the app's `AGENTS.md` (or `CLAUDE.md`):

> Building pages from a Figma frame: read `node_modules/@homebound/beam/docs/composition.md` first. Use Beam's layouts and components, and the `beam-scaffold` skill when it is installed.

## 2. Install the skill

The skill is in the package at `node_modules/@homebound/beam/skills/beam-scaffold`. Copy it into your agent's skills folder and commit it, so the team gets it.

Cursor, for the project:

```sh
mkdir -p .cursor/skills && cp -R node_modules/@homebound/beam/skills/beam-scaffold .cursor/skills/
```

Claude Code, for the project:

```sh
mkdir -p .claude/skills && cp -R node_modules/@homebound/beam/skills/beam-scaffold .claude/skills/
```

If your app keeps skills in a shared `.agents/skills` folder (Cursor reads it, and `.claude/skills` can be a symlink to it), copy it there once instead:

```sh
mkdir -p .agents/skills && cp -R node_modules/@homebound/beam/skills/beam-scaffold .agents/skills/
```

For a personal install, use `~/.cursor/skills/`, `~/.claude/skills/`, or `~/.agents/skills/` instead.

After you upgrade `@homebound/beam`, run the copy again. It overwrites the skill files with the new version.

## 3. Use it

Run the skill by name, with the Figma frame URL. The skill only loads when you invoke it, so type the slash command:

> /beam-scaffold https://www.figma.com/design/...

The agent follows the procedure: it reads the frame, asks one batch of questions, builds the page, checks it, and reports.

## What the agent asks and what it leaves to you

- **Asks:** whether the page is form-backed, the mutation input type (it checks your app's generated types first), and where the initial values come from.
- **Builds:** Beam components and form state, wired to your existing routes and data hooks.
- **Does not write:** server, mutation, validation, or permission code. Its report lists what the server still needs.

## Verify

The report ends with where the page is wired and how to reach it. Check the page in your app. The Beam Storybook shows the components, not your app's pages.

## Links

- [`composition.md`](composition.md): the procedure
- [`layouts.md`](layouts.md): page shells and nesting
- [`figma-mapping.md`](figma-mapping.md): Figma to Beam lookup
- [`composition-examples.md`](composition-examples.md): finished examples
