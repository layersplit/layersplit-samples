# LayerSplit samples: real image-to-layers results

Twelve real splits produced by [LayerSplit](https://layersplit.com), an [image to layers](https://layersplit.com) tool, saved as returned by the pipeline: the flat input image, the filled-in background, every layer as a transparent WebP, and a JSON manifest with each layer's name, kind, stacking order, and pixel bounding box.
They correspond to the live demo examples on LayerSplit, published under CC BY 4.0 for anyone evaluating image layer decomposition, Live2D character part prep, PSD/canvas tooling, or multi-pass occlusion completion.

| Sample | Image | Layers | Mode | Live example |
|---|---|---|---|---|
| `vtuber` | Fox-girl VTuber character (832x1248) | 17 | all layers | [layersplit.com/examples/vtuber](https://layersplit.com/examples/vtuber) |
| `thumb-barista` | Barista secrets video thumbnail (1280x719) | 6 | all layers | [layersplit.com/examples/thumb-barista](https://layersplit.com/examples/thumb-barista) |
| `character` | Neon Pulse character poster (1248x832) | 10 | all layers | [layersplit.com/examples/character](https://layersplit.com/examples/character) |
| `photo` | Studio group portrait (1280x960) | 3 | all layers | [layersplit.com/examples/photo](https://layersplit.com/examples/photo) |
| `logo` | Northpeak outdoor brand logo (1280x960) | 6 | all layers | [layersplit.com/examples/logo](https://layersplit.com/examples/logo) |
| `sneaker` | Sneaker sale banner (1280x720) | 7 | all layers | [layersplit.com/examples/sneaker](https://layersplit.com/examples/sneaker) |
| `headphones` | Wireless headphones product banner (1280x960) | 7 | all layers | [layersplit.com/examples/headphones](https://layersplit.com/examples/headphones) |
| `jazz` | Midnight jazz festival poster (960x1280) | 12 | all layers | [layersplit.com/examples/jazz](https://layersplit.com/examples/jazz) |
| `burger` | Burger week promotional poster (960x1280) | 11 | all layers | [layersplit.com/examples/burger](https://layersplit.com/examples/burger) |
| `resplit-before` | Desk flat-lay before Split again (1280x1280) | 5 | split again | [layersplit.com/examples/resplit-before](https://layersplit.com/examples/resplit-before) |
| `resplit` | Desk flat-lay after Split again (1280x1280) | 8 | split again | [layersplit.com/examples/resplit](https://layersplit.com/examples/resplit) |
| `one` | Retro tangerine radio (One element) (1280x960) | 1 | one element | [layersplit.com/examples/one](https://layersplit.com/examples/one) |

Layer counts exclude the filled background.
[`index.json`](index.json) holds this same table in machine-readable JSON.

<details>
<summary>Preview: Sneaker sale banner (original vs. filled background vs. completed back sneaker layer)</summary>

| Original (`samples/sneaker/original.jpg`) | Filled background (`samples/sneaker/background.jpg`) | Restored back sneaker (`samples/sneaker/l05.webp`) |
|---|---|---|
| ![Sneaker original](samples/sneaker/original.jpg) | ![Sneaker background](samples/sneaker/background.jpg) | ![Restored back sneaker](samples/sneaker/l05.webp) |

</details>

## Layout of a sample

```text
samples/<id>/
  sample.json      title, mode, dimensions, passes, runtime, and stacking-ordered layers
  original.jpg     the flat input image (scaled to 1280 px on the long side)
  background.jpg   the background with every extracted layer painted out
  l00.webp ...     one transparent WebP per layer, named by layer id
```

Each `sample.json` describes the canvas and layers in stacking order (`zIndex` from `1` = bottom above the background to `N` = top):

```json
{
  "id": "sneaker",
  "title": "Sneaker sale banner",
  "group": "Product",
  "mode": "all layers",
  "width": 1280,
  "height": 720,
  "sourceWidth": 2560,
  "sourceHeight": 1440,
  "passes": 2,
  "seconds": 283,
  "original": "original.jpg",
  "background": "background.jpg",
  "url": "https://layersplit.com/examples/sneaker",
  "credit": "Fictional image made for this demo",
  "layers": [
    {
      "id": 5,
      "zIndex": 1,
      "file": "l05.webp",
      "name": "Background Sneaker",
      "kind": "object",
      "pass": 1,
      "box": [807, 286, 1241, 548],
      "hiddenBehind": ["Foreground Sneaker"]
    }
  ]
}
```

### How to rebuild an image

1. Create a canvas of `width` x `height` pixels and draw `background.jpg` at `(0, 0)`.
2. Iterate `layers` in ascending `zIndex` order (the array in `sample.json` is already sorted bottom-to-top).
3. Draw each `file` at `(box[0], box[1])`.
   Every layer WebP matches its `[x1, y1, x2, y2]` box dimensions (`x2 - x1` by `y2 - y1`) in the `width` x `height` coordinate space.

## What to look at

- **Multi-pass character & Live2D part separation.** `vtuber` (`passes: 5`, 17 layers) splits a full-body anime illustration into separated hair strands, bangs, ears, face, torso/vest, knit cardigan, pleated skirt, legs, tail, and accessories with occluded hair, forehead, and vest regions restored behind overlapping layers. See the [character to layers](https://layersplit.com/character-to-layers) workflow for details.
- **Completed hidden parts.** In `sneaker` (`passes: 2`), `Foreground Sneaker` covers the heel of `Background Sneaker`.
  The foreground shoe is lifted in `pass: 0`, and `Background Sneaker` is extracted in `pass: 1` with `hiddenBehind: ["Foreground Sneaker"]` and its covered heel restored.
- **Filled backgrounds.** Every `background.jpg` reconstructs what lies behind the removed elements instead of leaving transparent holes.
- **One element mode.** `one` shows targeted extraction: a single requested subject (`The tangerine-orange retro radio`) is lifted onto one layer while the oak tabletop background is reconstructed behind it.
- **Split again (before and after).** `resplit-before` keeps four enamel pins grouped on one layer (`Enamel Pins (set of 4)`).
  `resplit` splits that single layer in place into four separate pin layers (`Cactus in Pot Pin`, `Blue Cloud Pin`, `Red Heart Pin`, `Yellow Lightning Bolt Pin`) without re-running the rest of the desk flat-lay.

## Honest limits

- Layers and filled backgrounds are redrawn by AI from the flat image, so fine details in faces, textures, or small text can differ slightly from `original.jpg`.
- Text layers in these manifests are raster WebP images; LayerSplit's [poster to layers](https://layersplit.com/poster-to-layers) workflow also offers a beta editable-text PSD export for readable type, while logos, curved lettering, and outlined text remain pixel layers.
- Strong cast shadows, glowing outlines, and busy real-world scenes with heavy overlap split less cleanly than evenly lit designs; character splits (like `character`) separate visual parts rather than producing Live2D or Spine rigging meshes.
- Every sample here was split once and saved without manual touch-ups.

## Refreshing the dataset

`scripts/build.mjs` regenerates `index.json` and `samples/<id>/` directly from a local checkout of the source app using built-in Node.js APIs (no external dependencies, and no image re-encoding):

```bash
node scripts/build.mjs --source /path/to/ZShip/apps/layersplit
```

## Licence and credits

All 12 sample images are fictional images created specifically for this demo; no private user uploads are included.
The split results (filled backgrounds, transparent layer WebPs, and JSON manifests) and demo images are licensed under [CC BY 4.0](LICENSE), attribution `"LayerSplit, https://layersplit.com"`.

Explore the interactive workbench to [separate an image into layers](https://layersplit.com) and export layered PSDs or PNG ZIPs, inspect local PSD files in the browser with [PSD layer extractor](https://layersplit.com/psd-layer-extractor), or try workflows like [character to layers](https://layersplit.com/character-to-layers), [photo to PSD](https://layersplit.com/photo-to-psd), and [background splitter](https://layersplit.com/background-splitter).
