# Colour and Cartography Studio

Open index.html in a modern browser with the accompanying files in the same directory. No build or API key is needed.

- Choose a palette or pick colours from a local photo. Clear the extracted colours to sample individual pixels. Use palette transfers the selection to the qualitative editor.
- Open Map studio with your current palette. Choose a local WGS84 GeoJSON, simple KML, GPX or CSV with latitude and longitude columns. Use one file at a time. Files are limited to 25 MB and 30,000 features. The terrain example is synthetic.
- Select a field, classification and style. Click a feature to inspect it. Drag to pan. Export the view as PNG or SVG with a key, or download GeoJSON with colour properties. Exports include your data.
- The map uses a local rectangular projection scaled at the middle latitude. Use regional data away from the antimeridian. Labels are approximate. Categories reuse colours when the palette is short. The key shows up to 40 categories.
- Palette projects and favourites use browser storage. Back them up using JSON. Photos and imported map files are processed locally and must be reopened after refresh.
- Native ArcGIS Pro style creation uses sql.js, distributed with its MIT licence. See CREDITS.md for colour sources and methods.
