# UIUX Toolbox

A lightweight Chrome extension foundation for a unified toolkit for UI/UX designers and web developers.

## Technology

- React and TypeScript for the side panel
- Vite for development and production builds
- Tailwind CSS for styling
- Chrome Extension Manifest V3 and the Side Panel API

## Install dependencies

```sh
npm install
```

## Develop

```sh
npm run dev
```

The development server previews the side panel UI. Extension APIs are available when the production build is loaded in Chrome.

## Production build

```sh
npm run build
```

The Chrome-loadable unpacked extension is written to `dist/`.

## End-to-end tests

Install Playwright's Chromium browser once, then run the UI checks:

```sh
npx playwright install chromium
npm run test:e2e
```

The Playwright config starts the local Vite app and checks the converter at a narrow side-panel width.

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the `dist` directory.
4. Click the UIUX Toolbox extension icon to open its side panel.
