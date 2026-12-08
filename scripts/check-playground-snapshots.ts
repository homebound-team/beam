// Fails when a story under a `Playground/` title is not excluded from Chromatic snapshots.
// Usage: tsx scripts/check-playground-snapshots.ts [rootDir]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] ?? join(import.meta.dirname, "..", "src");
const playgroundTitle = /title:\s*["'`]Playground\//;
const playgroundMetaTitle = /title=["']Playground\//;
const exportRe = /^export (const|function) ([A-Z]\w*)\b/;

type Violation = { file: string; message: string };

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function checkStoriesFile(file: string, src: string): Violation[] {
  if (!playgroundTitle.test(src)) return [];
  const lines = src.split("\n");
  const exports = lines
    .map((line, i) => ({ line: i, name: line.match(exportRe)?.[2] }))
    .filter((e): e is { line: number; name: string } => e.name !== undefined);
  if (exports.length === 0) return [];

  // A meta-level flag covers every story in the file.
  const metaText = lines.slice(0, exports[0].line).join("\n");
  if (metaText.includes("disableSnapshot")) return [];

  const disabled = new Set<string>();
  lines.forEach((line, i) => {
    if (!line.includes("disableSnapshot")) return;
    const assign = line.match(/^(\w+)\.parameters\s*=/);
    if (assign) return disabled.add(assign[1]);
    const owner = exports.filter((e) => e.line <= i).at(-1);
    if (owner) disabled.add(owner.name);
  });

  return exports
    .filter((e) => !disabled.has(e.name))
    .map((e) => ({ file, message: `story "${e.name}" is under Playground/ but does not set disableSnapshot` }));
}

function checkMdxFile(file: string, src: string): Violation[] {
  if (!playgroundMetaTitle.test(src)) return [];
  const meta = src.split("\n").find((line) => line.startsWith("<Meta")) ?? "";
  if (meta.includes("disableSnapshot")) return [];
  return [{ file, message: "Playground/ docs page does not set disableSnapshot on its <Meta>" }];
}

const violations = walk(root).flatMap((file) => {
  if (file.endsWith(".stories.tsx")) return checkStoriesFile(file, readFileSync(file, "utf8"));
  if (file.endsWith(".mdx")) return checkMdxFile(file, readFileSync(file, "utf8"));
  return [];
});

if (violations.length > 0) {
  for (const v of violations) console.error(`${relative(process.cwd(), v.file)}: ${v.message}`);
  console.error(`\n${violations.length} Playground stories would be snapshotted by Chromatic.`);
  process.exit(1);
}
console.log("All Playground/ stories are excluded from Chromatic snapshots.");
