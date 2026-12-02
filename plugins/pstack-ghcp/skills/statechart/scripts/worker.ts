import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { inspect } from "node:util";
import { checkView } from "./frontends/view.ts";
import { checkLeanView } from "./lean/frontends/view.ts";
import { compileLean } from "./lean/pipeline.ts";
import { extractFacts } from "./lean/run.ts";
import { compile } from "./pipeline.ts";
import { check, messageOf } from "./run.ts";

const [mode, stage, ...rest] = process.argv.slice(2);

try {
  const draft = path.join(stage, "draft");
  const [file, subject, ...flags] = rest;
  const viewFile = mode === "lean" ? flags[1] : flags[0];
  const viewModule = viewFile ? await import(pathToFileURL(path.resolve(viewFile)).href) : {};

  const compileProof = async () => {
    const view = checkLeanView(viewModule, inspect);
    const facts = await extractFacts({ file, theorem: subject });
    return compileLean(facts, { view, tactics: flags[0] === "1" });
  };
  const compileModel = async () => {
    const view = checkView(viewModule, inspect);
    return compile(await check(file, subject), view);
  };
  const { files, exit } = await (mode === "lean" ? compileProof() : compileModel());
  fs.mkdirSync(draft);
  for (const [name, content] of files) {
    const parts = typeof content === "string" ? [content] : content;
    const fd = fs.openSync(path.join(draft, name), "wx");
    try {
      for (const part of parts)
        fs.writeSync(fd, typeof part === "string" ? Buffer.from(part) : part);
      fs.writeSync(fd, "\n");
    } finally {
      fs.closeSync(fd);
    }
  }

  fs.renameSync(draft, path.join(stage, "done"));
  process.exit(exit);
} catch (error) {
  console.error(messageOf(error));
  process.exit(2);
}
