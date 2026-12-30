#!/usr/bin/env node
/**
 * Builds `index.json` and `samples/<id>/*` from a local checkout of ZShip's
 * `apps/layersplit` directory without re-encoding any images.
 *
 * Usage:
 *   node scripts/build.mjs [--source /path/to/ZShip/apps/layersplit]
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..");
const DEFAULT_SOURCE = path.resolve(REPO_ROOT, "..", "..", "yantao006", "ZShip", "apps", "layersplit");

function parseSourceArg(argv) {
  const idx = argv.indexOf("--source");
  if (idx !== -1 && argv[idx + 1]) return path.resolve(argv[idx + 1]);
  if (process.env.LAYERSPLIT_SOURCE) return path.resolve(process.env.LAYERSPLIT_SOURCE);
  return DEFAULT_SOURCE;
}

/** Reads width and height from a RIFF WebP buffer (VP8X, VP8L, or VP8). */
function readWebpSize(buf, filePath) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error(`Not a valid WebP file: ${filePath}`);
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === "VP8L") {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 ") {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  throw new Error(`Unsupported WebP chunk "${chunk}" in ${filePath}`);
}

/** Maps a sample key to its mode and optional mode note from sample-groups.ts. */
function resolveMode(sampleKey, groups) {
  const group = groups.find((g) => g.samples.includes(sampleKey));
  if (!group) {
    if (sampleKey === "vtuber") {
      return { mode: "all layers", modeNote: undefined, group: "Character" };
    }
    throw new Error(`Sample "${sampleKey}" is not in HOME_SAMPLE_GROUPS`);
  }

  if (group.id === "one-element") {
    return { mode: "one element", modeNote: group.note, group: group.label };
  }
  if (group.id === "split-again") {
    const modeNote =
      sampleKey === "resplit-before"
        ? 'Before Split again: 4 enamel pins grouped on layer "Enamel Pins (set of 4)"'
        : group.note;
    return { mode: "split again", modeNote, group: group.label };
  }
  return { mode: "all layers", modeNote: undefined, group: group.label };
}

async function main() {
  const sourceDir = parseSourceArg(process.argv.slice(2));
  const groupsMod = await import(pathToFileURL(path.join(sourceDir, "src/content/sample-groups.ts")).href);
  const samplesMod = await import(pathToFileURL(path.join(sourceDir, "src/content/samples.ts")).href);

  const { HOME_SAMPLE_GROUPS } = groupsMod;
  const { SAMPLES, stackOrder, backgroundFile, originalFile } = samplesMod;

  const liveKeys = [
    "vtuber",
    ...HOME_SAMPLE_GROUPS.flatMap((g) =>
      g.id === "split-again" ? ["resplit-before", "resplit"] : g.samples,
    ),
  ];
  const outSamplesDir = path.join(REPO_ROOT, "samples");
  await fs.rm(outSamplesDir, { recursive: true, force: true });
  await fs.mkdir(outSamplesDir, { recursive: true });

  const indexEntries = [];

  for (const key of liveKeys) {
    const sample = SAMPLES.find((s) => s.key === key);
    if (!sample) throw new Error(`Sample "${key}" missing from SAMPLES`);

    const srcSampleDir = path.join(sourceDir, "public/samples", key);
    const dstSampleDir = path.join(outSamplesDir, key);
    await fs.mkdir(dstSampleDir, { recursive: true });

    const origFile = originalFile(sample);
    const bgFile = backgroundFile(sample);
    await fs.copyFile(path.join(srcSampleDir, origFile), path.join(dstSampleDir, origFile));
    await fs.copyFile(path.join(srcSampleDir, bgFile), path.join(dstSampleDir, bgFile));

    const orderedLayers = stackOrder(sample);
    const manifestLayers = [];

    for (let i = 0; i < orderedLayers.length; i++) {
      const layer = orderedLayers[i];
      const srcLayerPath = path.join(srcSampleDir, layer.file);
      const dstLayerPath = path.join(dstSampleDir, layer.file);
      await fs.copyFile(srcLayerPath, dstLayerPath);

      const buf = await fs.readFile(dstLayerPath);
      const { width: layerW, height: layerH } = readWebpSize(buf, dstLayerPath);
      const x1 = Math.round((layer.x / 100) * sample.w);
      const y1 = Math.round((layer.y / 100) * sample.h);
      const x2 = x1 + layerW;
      const y2 = y1 + layerH;

      const entry = {
        id: layer.id,
        zIndex: i + 1,
        file: layer.file,
        name: layer.name,
        kind: layer.kind,
        pass: layer.pass,
        box: [x1, y1, x2, y2],
      };
      if (layer.hiddenBehind && layer.hiddenBehind.length > 0) {
        entry.hiddenBehind = layer.hiddenBehind;
      }
      manifestLayers.push(entry);
    }

    const { mode, modeNote, group } = resolveMode(key, HOME_SAMPLE_GROUPS);
    const exampleUrl = `https://layersplit.com/examples/${key}`;
    const credit = "Fictional image made for this demo";

    const sampleManifest = {
      id: key,
      title: sample.title,
      group,
      mode,
      ...(modeNote ? { modeNote } : {}),
      width: sample.w,
      height: sample.h,
      sourceWidth: sample.sourceW,
      sourceHeight: sample.sourceH,
      passes: sample.passes,
      seconds: sample.seconds,
      original: origFile,
      background: bgFile,
      url: exampleUrl,
      credit,
      layers: manifestLayers,
    };

    await fs.writeFile(
      path.join(dstSampleDir, "sample.json"),
      JSON.stringify(sampleManifest, null, 2) + "\n",
      "utf8",
    );

    indexEntries.push({
      id: key,
      title: sample.title,
      group,
      mode,
      ...(modeNote ? { modeNote } : {}),
      width: sample.w,
      height: sample.h,
      sourceWidth: sample.sourceW,
      sourceHeight: sample.sourceH,
      layers: manifestLayers.length,
      passes: sample.passes,
      seconds: sample.seconds,
      url: exampleUrl,
      credit,
    });
  }

  await fs.writeFile(
    path.join(REPO_ROOT, "index.json"),
    JSON.stringify(indexEntries, null, 2) + "\n",
    "utf8",
  );

  console.log(`Built ${indexEntries.length} samples into samples/ and index.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
