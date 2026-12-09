# UIUX Toolbox

A Chrome side panel with practical tools for design-to-code work. The current build includes the Dev Toolbox, a Figma-friendly CSS Unit Converter, and the Pixel Inspector with a CSS Grabber.

## Requirements

- Node.js and npm
- Google Chrome for loading the extension
- Figma Desktop to run the optional local CSS importer plugin

## Install and build

```sh
npm install
npm run build
```

The production extension is written to `dist/`.

## Load in Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select this repository's `dist` directory. Choose **Reload** after later builds.
3. Open a normal webpage and click the UIUX Toolbox toolbar icon to open the side panel.

The extension requests access to the active tab only after the toolbar action. It does not declare persistent host access. Chrome pages, the Web Store, PDFs, local files, and some protected pages cannot be inspected.

## Pixel Inspector and CSS Grabber

Open **Dev Toolbox → Pixel Inspector**, then turn inspection on. Hover to preview measurements and click an element to pin it. The inspector prevents page click handlers and link navigation while pinned. Stop with the side-panel toggle or Escape. Switching tabs stops inspection.

The panel shows the element selector, width, height, viewport position, padding, border, margin, and useful computed visual styles. **Copy CSS** exports colors, typography, spacing, borders, radius, opacity, and shadows when present. It also includes measured width and height for CSS reference; the Figma importer ignores sizing and position so the selected layer keeps its dimensions and placement.

### Apply copied styles in Figma

Figma's native **Paste properties** workflow copies properties from another Figma layer; it does not import CSS text. Use the companion local plugin instead:

1. In Figma Desktop, open a design file and select the layer to update.
2. Choose **Plugins → Development → Import plugin from manifest…** and select [`figma-css-importer/manifest.json`](figma-css-importer/manifest.json).
3. Run **UIUX CSS Importer**, paste CSS copied from the extension, and choose **Apply to selection**.

The plugin applies supported visual properties such as fills, strokes, corner radius, opacity, shadows, and text styles. It preserves size and position. See [the importer guide](figma-css-importer/README.md) for supported properties and limitations.

## Development and checks

```sh
npm run dev
npm run build
npm run test:e2e
```

The Playwright suite covers converter behavior, the inspector's live hover and pin flow, blocked page actions, CSS copy feedback, Figma importer size preservation, and the narrow side-panel layout.
