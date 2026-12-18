import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve } from "node:path";

const distDir = resolve(process.cwd(), "dist");
const manifestPath = resolve(distDir, ".vite", "manifest.json");

if (!existsSync(manifestPath)) {
  console.error("Bundle budget check failed: Vite manifest is missing. Ensure build.manifest is enabled.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const entryKey =
  (manifest["index.html"] && "index.html") ||
  Object.keys(manifest).find((key) => manifest[key]?.isEntry && manifest[key]?.src === "src/main.jsx");

if (!entryKey) {
  console.error("Bundle budget check failed: could not locate the application entry in the Vite manifest.");
  process.exit(1);
}

const visited = new Set();
const jsFiles = new Set();

function visit(key) {
  if (visited.has(key)) return;
  const item = manifest[key];
  if (!item) {
    throw new Error(`Missing Vite manifest entry: ${key}`);
  }
  visited.add(key);

  if (typeof item.file === "string" && item.file.endsWith(".js")) {
    jsFiles.add(item.file);
  }
  for (const dependency of item.imports || []) {
    visit(dependency);
  }
}

try {
  visit(entryKey);
} catch (error) {
  console.error("Bundle budget check failed:", error.message);
  process.exit(1);
}

let rawBytes = 0;
let gzipBytes = 0;
const report = [];

for (const file of jsFiles) {
  const fullPath = resolve(distDir, file);
  if (!existsSync(fullPath)) {
    console.error(`Bundle budget check failed: missing built asset ${file}`);
    process.exit(1);
  }
  const bytes = readFileSync(fullPath);
  const raw = bytes.byteLength;
  const gzip = gzipSync(bytes).byteLength;
  rawBytes += raw;
  gzipBytes += gzip;
  report.push({ file, raw, gzip });
}

const rawKiB = rawBytes / 1024;
const gzipKiB = gzipBytes / 1024;
const maxRawKiB = 2450;
const maxGzipKiB = 700;

console.log(`Initial JavaScript: ${rawKiB.toFixed(1)} KiB raw / ${gzipKiB.toFixed(1)} KiB gzip`);
console.log(`Static JS files in initial route: ${jsFiles.size}`);
for (const item of report.sort((a, b) => b.raw - a.raw).slice(0, 8)) {
  console.log(`  ${item.file}: ${(item.raw / 1024).toFixed(1)} KiB raw / ${(item.gzip / 1024).toFixed(1)} KiB gzip`);
}

const quran3dKey = Object.keys(manifest).find((key) => key.includes("QuranBook3DPage"));
if (!quran3dKey) {
  console.error("Bundle budget check failed: QuranBook3DPage is not present as a separately built module.");
  process.exit(1);
}
if (visited.has(quran3dKey)) {
  console.error("Bundle budget check failed: QuranBook3DPage is part of the initial static import graph.");
  process.exit(1);
}

if (rawKiB > maxRawKiB || gzipKiB > maxGzipKiB) {
  console.error(
    `Initial bundle exceeds budget: maximum ${maxRawKiB} KiB raw / ${maxGzipKiB} KiB gzip.`
  );
  process.exit(1);
}

console.log("Initial JavaScript performance budget: PASS");
