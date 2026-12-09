# Label Notebook

A local-first shopping notebook. Photograph a food label, read its ingredients on-device, check the text, and save it under your shop. Use search and review marks to find it again.

## Use it

- Start a static server: `python3 -m http.server 8080`, then open `http://localhost:8080`. Opening `index.html` as a local file does not run the JavaScript modules in most browsers.
- Add a product name and optional shop, image, ingredients, serving context and note. Tap **Read label** to recognise English, Latvian or Russian text, or enter it by hand. Compare any recognised text with the original package before saving.
- Use **Label checked** only as a personal reminder that you compared the label. It is not a Low FODMAP, allergen or dietary suitability verdict. Label Notebook never classifies foods automatically.
- Use **Export JSON** to back up all records and photos. **Import JSON** adds new records and keeps the newer copy of a matching ID. It does not synchronise data or remove items absent from the backup. Keep the backup private if it contains personal notes.

## Data

Records and recompressed JPEG label photos live in IndexedDB in your browser. The app has no API, account or telemetry. The optional OCR uses Tesseract.js 6.0.1 with a WebAssembly core and language files; the browser downloads those assets from jsDelivr and Project Naptha when needed, but the OCR engine processes the photo locally rather than sending it to a recognition service. The manual editor and notebook do not require OCR. Clearing site data, changing URL origins or using another device will not carry records across; export before moving.

## Development

No bundling or application package installation is required. Serve the repository as static files. All application paths are relative so the files also work under a subpath. Run `npm test` with Node.js 20+ for format, merge, validation and filter tests.

### Manual smoke test

1. Save a manually entered label and reload to check persistence.
2. Upload a clear JPEG of a sample ingredient list, run **Read label**, and compare its output with the sample (network required for a first OCR run).
3. Edit its shop, verify the filter, export, delete the local item and import the backup to restore it.

MIT-licensed application code. Tesseract.js and its data dependencies are distributed under their own licences.
