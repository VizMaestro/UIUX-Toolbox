# UIUX Toolbox

A Chrome side panel with practical tools for design-to-code work. The current build includes a CSS Unit Converter, Pixel Inspector with CSS Grabber, Font Finder, and Stack Detector. The repository also contains an optional local Figma CSS importer plugin.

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

## Stack Detector

Open **Dev Toolbox → Stack Detector** and choose **Scan this page**. The scan runs only after that click and checks publicly observable page signals locally: JavaScript globals in the page's main world, framework runtime markers on mounted elements, recognizable DOM markers, generator metadata, and script, stylesheet, module-preload, and already-loaded resource URLs. The detector does not fetch those resources. Results are grouped into frameworks, libraries, analytics, CMS, and infrastructure, with the signal shown as evidence for each result. Choose **Rescan this page** to check the current page again.

Stack detection uses the existing `activeTab` and `scripting` permissions. It does not request more permissions, send page data to a server, contact a detection service, or load remote resources. Detection results are temporary in the side panel. Clipboard History is not part of the extension.

This is evidence-based detection, not a complete inventory. Minification, bundled code, hidden globals, or removed metadata can prevent detection; sites using custom code may expose no supported framework at all. A detected script or asset URL shows that a resource is referenced or has been loaded by the page; it does not prove every feature of that technology is actively used. The empty state means no supported signal was visible, not that the site has no framework. Chrome-restricted pages cannot be scanned.

## Font Finder

Open **Dev Toolbox → Font Finder** and choose **Scan this page**. It groups visible text by preferred computed CSS font family and shows the sizes, weights, styles, and counts found. A family may have multiple fallback lists; the browser tries those choices in order, and the exact rendered font can depend on the device and available glyphs. The extension does not download or look up fonts externally.

## Pixel Inspector and CSS Grabber

Open **Dev Toolbox → Pixel Inspector**, then turn inspection on. Hover to preview measurements and click an element to pin it. The inspector prevents page click handlers and link navigation while pinned. Stop with the side-panel toggle or Escape. Switching tabs stops inspection.

The panel shows the element selector, width, height, viewport position, padding, border, margin, and useful computed visual styles. **Copy CSS** exports colors, typography, spacing, borders, radius, opacity, and shadows when present. Width, height, and position are intentionally excluded from copied CSS and ignored by the Figma importer so the selected layer keeps its size and placement.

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

The Playwright suite covers converter behavior, the inspector's live hover and pin flow, blocked page actions, CSS copy feedback, Figma importer size preservation, Font Finder, Stack Detector, and the narrow side-panel layout.
