// Adds components to the local sai-ui-comps library and publishes it to npm.
// Shared by the admin "Publish to npm" button and the `npm run sync-lib` script.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

// repo-root/sai-ui-comps (resolved from this file, so it works from any working directory)
export const LIB_PATH = fileURLToPath(new URL("../../sai-ui-comps", import.meta.url));

// Component names become folder/file names and an export in the npm package,
// so they must be PascalCase identifiers (also blocks path traversal like "../x")
export const isValidComponentName = (name) =>
  typeof name === "string" && /^[A-Z][A-Za-z0-9]{0,49}$/.test(name);

// The code must export the component under that exact name, or the library build breaks
export const exportsComponent = (name, code) =>
  typeof code === "string" &&
  new RegExp(`export\\s+(const|function)\\s+${name}\\b`).test(code);

export const isPublishable = (component) =>
  isValidComponentName(component.name) && exportsComponent(component.name, component.code);

/**
 * Writes each component into sai-ui-comps, builds, bumps the patch version and runs npm publish.
 * Throws if anything fails; if the build fails the new files are rolled back so one bad
 * component can't break every future build.
 */
export const publishToLibrary = (components) => {
  const indexFile = path.join(LIB_PATH, "src/index.js");
  const originalIndex = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : null;
  const createdDirs = [];

  // write component folders + export lines
  for (const component of components) {
    const componentDir = path.join(LIB_PATH, "src/components", component.name);
    if (!fs.existsSync(componentDir)) {
      fs.mkdirSync(componentDir, { recursive: true });
      createdDirs.push(componentDir);
    }
    fs.writeFileSync(path.join(componentDir, `${component.name}.jsx`), component.code);

    const exportLine = `export { ${component.name} } from "./components/${component.name}/${component.name}.jsx";`;
    const indexContent = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : "";
    // prevent duplicate export
    if (!indexContent.includes(exportLine)) {
      fs.appendFileSync(indexFile, `\n${exportLine}\n`);
    }
  }

  // -----------------------------
  // CLEAN OLD BUILD
  // -----------------------------
  console.log("Cleaning old build...");
  fs.rmSync(path.join(LIB_PATH, "dist"), { recursive: true, force: true });

  // -----------------------------
  // BUILD LIBRARY
  // -----------------------------
  console.log("Building library...");
  try {
    execSync("npm run build", { cwd: LIB_PATH, stdio: "inherit" });
  } catch (buildError) {
    for (const dir of createdDirs) fs.rmSync(dir, { recursive: true, force: true });
    if (originalIndex !== null) fs.writeFileSync(indexFile, originalIndex);
    else fs.rmSync(indexFile, { force: true });
    throw buildError;
  }

  // -----------------------------
  // UPDATE VERSION
  // -----------------------------
  console.log("Updating version...");
  execSync("npm version patch --no-git-tag-version", { cwd: LIB_PATH, stdio: "inherit" });

  // -----------------------------
  // PUBLISH TO NPM
  // -----------------------------
  console.log("Publishing to npm...");
  execSync("npm publish --access public", { cwd: LIB_PATH, stdio: "inherit" });

  return JSON.parse(fs.readFileSync(path.join(LIB_PATH, "package.json"), "utf8")).version;
};
