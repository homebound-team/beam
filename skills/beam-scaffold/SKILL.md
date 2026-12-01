---
name: beam-scaffold
description: Builds a Beam page from a Figma frame by following the Beam composition procedure in the installed @homebound/beam package. Use when the user asks to build, scaffold, or compose a page from a Figma frame or URL with Beam components, or names beam-scaffold.
disable-model-invocation: true
---

# Beam scaffold

Builds a Beam page from a Figma frame. The procedure is read from the installed `@homebound/beam` package, so it matches the version this app uses.

## Before you start

1. Check that `node_modules/@homebound/beam/docs/composition.md` exists. If it does not, stop and tell the user to install `@homebound/beam` and follow `node_modules/@homebound/beam/docs/consumer-ai-setup.md`.
2. If the user did not give a Figma frame URL, ask for one.

## Procedure

Follow `node_modules/@homebound/beam/docs/composition.md`, steps 1 to 9, in order. Read the docs it links to (`layouts.md`, `figma-mapping.md`, `composition-examples.md`) when a step points to them.

## Server inputs

In step 4, before you ask for the mutation input type, check this app first: generated GraphQL types, an API client, or the request and response types for the endpoint. If the type is there, use it as the source for the form config and do not ask for it. If the app has no such type, ask as step 4 says.

Use the app's own server APIs for data and mutations. Do not invent endpoints or fields the app does not have.

## Scope

Build the Beam page only: components, form state, and wiring to the app's existing routes and data hooks. Do not write server, GraphQL schema, mutation, validation, or permission code. List what the server still needs in the report, as the procedure says.
