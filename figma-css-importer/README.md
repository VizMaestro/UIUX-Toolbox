# UIUX CSS Importer for Figma

The Chrome extension copies a focused CSS rule for the currently inspected webpage element. Figma's native **Paste properties** feature copies properties from another Figma layer; it does not translate arbitrary CSS text from the clipboard. The importer is the companion workflow for applying supported CSS to selected Figma layers.

## Install as a local development plugin

1. Build and reload UIUX Toolbox in Chrome, then inspect an element and choose **Copy CSS**.
2. In Figma, open a design file and select the layer to update.
3. Open **Plugins → Development → Import plugin from manifest…**.
4. Select this folder's `manifest.json`.
5. Run **UIUX CSS Importer**, paste the copied CSS into the field (or choose **Paste clipboard**), then choose **Apply to selection**.

## Supported imports

The copied CSS intentionally contains no width, height, or position declarations. The importer applies visual styling only: background color or text color; border color and width as a Figma stroke; border radius where supported; opacity; drop shadow; and text size, weight, line height, and letter spacing where supported by the selected text layer. It also ignores size and position declarations if they are manually added to the CSS, preserving the selected Figma layer's existing size and placement. It reports properties or font styles it cannot apply. CSS layout rules, browser-specific behavior, gradients, pseudo-elements, and unsupported font families are not recreated. The selected Figma layer may need manual adjustment after import.

The importer has no network access. Its plugin source is plain JavaScript and HTML so it can be imported directly without a separate build step.
