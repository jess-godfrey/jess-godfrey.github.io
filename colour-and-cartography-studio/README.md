# Colour and Cartography Studio

Open index.html in a modern browser with the accompanying files in the same directory. No build or API key is needed.

- Choose a palette or pick colours from a local photo. Clear the extracted colours to sample individual pixels. Use palette transfers the selection to the qualitative editor.
- Open Map studio with your current palette. Choose a local WGS84 GeoJSON, simple KML, GPX or CSV with latitude and longitude columns. Use one file at a time. Files are limited to 25 MB and 30,000 features. The terrain example is synthetic.
- Select a field, classification and style. Click a feature to inspect it. Drag to pan. Export the view as PNG or SVG with a key, or download GeoJSON with colour properties. Exports include your data.
- The map uses a local rectangular projection scaled at the middle latitude. Use regional data away from the antimeridian. Labels are approximate. Categories reuse colours when the palette is short. The key shows up to 40 categories.
- Palette projects and favourites use browser storage. Back them up using JSON. Photos and imported map files are processed locally and must be reopened after refresh.
- Native ArcGIS Pro style creation uses sql.js, distributed with its MIT licence. See CREDITS.md for colour sources and methods.

## Make map art

Open Make map art in Field Tools. Pick a layout, palette and paper. The current palette comes from the editor, including imported and photo colours. Midnight paper lightens swatches for contrast. Portrait exports are 2000 × 2640 pixels, square 2200 × 2200 and landscape 2880 × 1920.

- City streets and Ridgelines include offline examples. For other locations, select a town from the search results or clear the search and enter coordinates. Set the area and press Load location. This sends tile requests for that area to the provider. Tile coverage varies.
- Rivers clips Natural Earth linework by country and shades it by river rank. These are not hydrological basin boundaries. Small islands, streams and remote territories may be omitted.
- 3D population uses an oblique projection of city estimates, with square-root height scaled to the largest city in each view. It is not a census grid. Rotate with Viewing angle and tap a tower to see its value.
- Use Esri & John Nelson to open official ArcGIS Pro items. The separate effects in Map Studio use SVG filters or outlines on your own features. They are independent of the original style packages.

These are artistic views. Boundaries and estimates are approximate. See CREDITS.md for data sources.
