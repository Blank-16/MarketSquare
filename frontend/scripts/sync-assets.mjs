import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "..", "assets", "frontend_assets");
const target = resolve(root, "public", "assets", "frontend_assets");
const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif", ".svg"]);

if (!existsSync(source)) {
  const message = existsSync(target)
    ? "assets/frontend_assets not found beside the frontend; using the existing public/assets copy."
    : "assets/frontend_assets not found and public/assets is empty. Category and product images will 404.";
  console.warn(`sync-assets: ${message}`);
  process.exit(0);
}

// Only images are published. Data files such as assets.js stay out of the public web root.
function copyImages(from, to) {
  mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(from)) {
    const sourcePath = join(from, entry);
    if (statSync(sourcePath).isDirectory()) {
      copied += copyImages(sourcePath, join(to, entry));
    } else if (imageExtensions.has(extname(entry).toLowerCase())) {
      cpSync(sourcePath, join(to, entry));
      copied += 1;
    }
  }
  return copied;
}

console.log(`sync-assets: copied ${copyImages(source, target)} images to public/assets/frontend_assets`);
