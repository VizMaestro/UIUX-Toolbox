# Privacy Policy

**UIUX Toolbox** is a Chrome extension that provides a Pixel Inspector, Font Finder, Stack Detector, CSS Grabber, and CSS unit converter. This policy describes the data handled by the current implementation. The repository also contains a separate, optional companion plugin for Figma, described below.

## Information handled

### Pixel Inspector

The Pixel Inspector accesses a webpage only after you open UIUX Toolbox for that tab and turn on **Start inspecting this tab**. While inspection is active, it observes pointer movement to identify the element under the pointer. It reads that element's:

- Tag name, ID, and class names, when present.
- Width, height, and viewport position.
- Padding, border, and margin measurements.
- A defined set of computed visual styles, such as colors, typography, opacity, border radius, and shadow.
- Whether the element contains non-whitespace text. The extension checks for text presence only; it does not send or save the element's actual text.

The active tab's Chrome tab ID and origin are used to associate inspection with the tab opened from the extension toolbar. While the picker is active, the extension also uses pointer clicks to pin the hovered element and prevent the page's click actions, and handles Escape to stop inspection. Pointer, click, and key events are used for this temporary inspection behavior; event contents are not recorded as a history.

### Font Finder

Font Finder scans the active page only after you choose **Scan this page**. It reads computed CSS font-family stacks, font sizes, weights, and styles for visible text-bearing elements in the current viewport. Results are grouped by the first declared family so a family used in several different fallback stacks appears once; the distinct CSS stacks remain available in that family's details. It counts the elements in each group. It checks whether an element has directly contained non-whitespace text so it can count text-bearing elements, but it does not collect or transmit the text itself. A rescan reads the current page again only after you request it. Selecting a result shows a preview made from sample text supplied by the extension, not text from the webpage. The selected font stack and typography values are copied to your clipboard only when you choose **Copy CSS**.

### Stack Detector

Stack Detector scans the active page only after you choose **Scan this page**. It checks selected JavaScript globals in the page's main world, framework runtime and DOM markers, generator metadata, and script, stylesheet, module-preload, and already-loaded resource URLs to identify supported technologies. It does not fetch page resources. It keeps the resulting technology names and short evidence descriptions in the extension UI for the current view. It does not collect page text or send page data or detections outside the extension.

### CSS Grabber and CSS unit converter

The CSS Grabber creates a CSS snippet from the selected element's measured styles. It writes that snippet to your clipboard only when you choose **Copy CSS**. The CSS unit converter processes the values and units you enter to calculate a conversion.

### Optional Figma CSS Importer

The repository includes a separate Figma plugin that you can install and run from Figma. It receives CSS you paste into its UI and applies supported styling properties to the Figma layer or layers you have selected. Its **Paste clipboard** button reads clipboard text only after you click it. The plugin does not access webpage data or connect to a network.

## How information is used

Inspection measurements and computed styles are used to show the hovered or selected element in the extension panel and to prepare the CSS snippet when you request it. Font Finder uses computed typography and element counts to list font families found in the current viewport and to render the sample preview and CSS snippet you request. Stack Detector uses public page signals to show evidence for recognizable technologies. The active tab ID and origin keep inspection associated with the tab you opened the panel from and allow the extension to stop inspection if you switch tabs. The Figma importer uses pasted CSS only to apply supported properties to your current Figma selection.

## Storage and retention

The active tab ID and origin, along with temporary inspection state, are held in `chrome.storage.session`. This is session-scoped Chrome extension storage, not a remote account or server. The active inspection state is removed when inspection ends or the active tab changes; session storage is cleared by Chrome when the browser session ends. Measurements and computed styles are held temporarily in the extension UI while they are displayed. Font Finder and Stack Detector results exist in the extension UI only for the current view and are not written to extension storage. The extension does not save a history of inspected elements, scan results, or webpage text. CSS is placed on the clipboard only after you choose **Copy CSS** and remains subject to your browser and operating system clipboard behavior.

The Figma importer handles pasted CSS in its plugin UI to apply it to the current selection; it does not transmit or retain it beyond that plugin operation.

## Sharing

UIUX Toolbox does not send inspection data, Font Finder or Stack Detector results, clipboard contents, or conversion values to the developer, a server, analytics services, or other third parties. The extension code contains no analytics or telemetry integration. The Figma importer declares no network access and operates on the CSS you provide and the Figma selection you choose.

Chrome itself may process extension data according to Google's own services and privacy terms. Clipboard contents are also subject to the behavior of Chrome, your operating system, and any other application you use.

## Chrome Web Store Limited Use

UIUX Toolbox's use of information received from Chrome APIs is limited to providing the user-facing features you request: inspecting the active tab after you turn inspection on, scanning the active page for computed typography or supported technology signals after you choose **Scan this page**, displaying the resulting measurements, styles, font families, or technology evidence, and stopping inspection when requested or when you switch tabs. That information is not used for advertising, sold, or transferred to third parties, except as necessary to provide these features or comply with law. It is not used to determine creditworthiness or for lending purposes.

## Contact

For privacy questions, contact **Praveen P Jose** at [praveenpjose465@gmail.com](mailto:praveenpjose465@gmail.com).
