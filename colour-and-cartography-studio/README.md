# Colour and Cartography Studio

Open index.html in a modern browser with the accompanying files in the same directory. No build or API key is needed.

- Choose a palette or pick colours from a local photo. Clear the extracted colours to sample individual pixels. Use palette transfers the selection to the qualitative editor.
- Open Map studio with your current palette. Choose a local WGS84 GeoJSON, simple KML, GPX or CSV with latitude and longitude columns. Use one file at a time. Files are limited to 25 MB and 30,000 features. The terrain example is synthetic.
- Select a field, classification and style. Click a feature to inspect it. Drag to pan. Export the view as PNG or SVG with a key, or download GeoJSON with colour properties. Exports include your data.
- The map uses a local rectangular projection scaled at the middle latitude. Use regional data away from the antimeridian. Labels are approximate. Categories reuse colours when the palette is short. The key shows up to 40 categories.
- Palette projects and favourites use browser storage. Back them up using JSON. Photos and imported map files are processed locally and must be reopened after refresh.
- Native ArcGIS Pro style creation uses sql.js, distributed with its MIT licence. See CREDITS.md for colour sources and methods.

## Make map art

Choose Make map art in the top toolbar. Drag the preview or use arrows to move. Zoom with the wheel or +/- and select Fit to reset the view. These actions reframe loaded data. Load a new location or a wider extent for more coverage. A new map type resets the example location.

- Streets and ridges include offline examples. Select a town, paste decimal coordinates or choose a shortcut. Set a width and load the location. Requests go to OpenFreeMap or AWS Terrain Tiles. Small-scale tile coverage varies. For an overlay, import a layer in Map Studio, then choose Centre on my layer under Map settings in City streets. The overlay uses feature colours, not every map effect.
- Rivers uses Natural Earth linework. For watershed colours choose a matching region and level, then Load watersheds. Local file users should download the standard HydroBASINS ZIP from the provided link and select it in the file picker. Watersheds are simplified and clipped against country outlines. A transcontinental country may require different regions. The lines are cartographic approximations, not a routing model.
- Population starts with city estimates. Load WorldPop density requests a sampled 2020 grid for the country bounds, then clips it and averages samples per display cell. Values are people per square kilometre, not totals. Detail changes the aggregation. Tower heights and lighting are artistic. Use the same controls to compare individual views cautiously.
- Lettering supports a second line and a local-language title. Glyphs depend on installed fonts. Page & colours offers A4/A3 sizes at 300 pixels per inch, social formats and custom dimensions. Print / PDF opens the browser print dialog. Check paper orientation, margins and scale there. PNG uses the displayed pixel dimensions.

Online services receive the requested tile coordinates, regional dataset or bounding box. Uploaded files are processed locally. See CREDITS.md for sources. Preserve attribution when sharing posters.

## Saved palettes in Map Art

Open Palette & layers and choose a palette from My palettes. Select a layer name and click a swatch, or choose a custom colour with the chip beside its HEX value. Reset colours clears the layer overrides. Poster assignments last for the session and leave the saved palette intact. Use in Colour Studio opens the selected palette in the editor without transferring the layer overrides.

Saved palettes live in browser storage for that site. To move between browsers or local and hosted copies, export a project as JSON, import it and save it again. Amatic SC and Bonheur Royale are available under Lettering.

## Fold Styles and colour ordering

Choose Manage Fold Styles in the palette library. Copy one saved palette with + Fold Style or use Add all. You can also select Also add as a Fold Style when saving. Styles are independent snapshots in this browser. Use Export styles and Import styles to transfer your collection between devices, or between the GitHub Pages and offline copies. Exported backups contain palette data. The Colour Studio library filters by palette type, while Map Art searches across types.

In Make map art, open Palette & layers. Search by name or collection, then choose the palette in the list. Use in Colour Studio loads the original palette type.

Import palette accepts pasted colours and JSON files. The preview shows the order that will be applied. Name each colour, drag the coloured handles or use the arrow buttons. Replacing the pasted source rebuilds the preview. Choose Qualitative to retain exact colours. Under Pick from photo, choose a file or paste a screenshot with Ctrl+V. Name and arrange swatches before using the palette. Extract starts a fresh selection.

## Publish selected Fold Styles

Under Manage Fold Styles, tick Publish beside each private style you want to share, then select Review for GitHub. Check the names, colours and settings in the preview. Open GitHub draft sends only that batch to GitHub. Sign in with repository write access, confirm the JSON is present and commit the new file to main under _data/fold_styles. For larger batches, or if the editor is empty, download the selection and use Upload on GitHub instead. Keep the generated unique filename.

GitHub Pages builds published-styles.json from these batches. Refresh the public collection after deployment. The standalone app can use Refresh from GitHub Pages when online. A private deletion never removes a published copy. Change or delete the corresponding batch in the repository to update the collection. Previous versions remain in Git history.

Map Studio and Map Art share published styles, private styles, saved palettes and presets. In Map Art, Page & paper includes a full-page map with an adjustable fade behind the title. 3D population preset buttons request WorldPop density for the selected area. Dubai and Lagos use circular views. Europe uses a regional window. Other shortcuts use country outlines.

## Reuse a map style

In Make map art, expand My map styles. Enter a name and save. Load another location, select the style and choose Apply. A saved style keeps its own palette, assigned layer colours, typeface, title layout, page dimensions, fades and map-specific rendering settings. By default, applying a design keeps the current place, view, text and imported data. When applying across map types, only shared design settings transfer. Saving under an existing name asks before replacing it.

Styles are stored in this browser. Export a style as JSON for backup or import it into the offline or hosted app. Map styles are separate from public Fold palettes.

Location search accepts Australian towns and suburbs with state names or abbreviations, including Fremantle WA, and accepts latitude, longitude. The Australian search list works offline. New street and terrain tiles still need a connection.

## Publish selected map styles

In Make map art, open My map styles and choose Publish styles to GitHub. Tick the saved designs you want to share, then choose Review selection. Check names and colours before sharing. Open GitHub draft and commit the file, or download the selection and use the upload link for larger batches. The file and its history will be public. After GitHub Pages rebuilds, choose Refresh public styles. Published styles are read-only. Save a copy to customise one privately.

Choose typefaces separately for the title, second line, coordinates, other language and credits. Save the style to reuse the lettering with another location.

## Create a palette

Choose Create palette. Pick a swatch from any library palette, enter HEX or RGB, or use the colour picker. In browsers that support screen sampling, Eyedropper also lets you pick a pixel outside the app. Add 2–40 colours, name them and drag or use the arrows to reorder. Choose Use palette to open the exact colours in the qualitative workbench. Choose Save palette to keep a copy in this browser.

## Area templates and coordinates

Choose City streets or Ridgelines in Make map art. Under Area templates, choose a poster and Apply to open both its design and geography. The seven ridgeline designs use suggested map centres and widths because the original style files contained no locations. All ten built-in templates work offline. Use Location to keep your design and fetch another area online.

Under Lettering, choose signed decimal degrees, decimal degrees with hemisphere letters, degrees and decimal minutes, or degrees, minutes and seconds. Decimal degrees display six places. The coordinates describe the loaded location, independent of poster framing. Extra digits do not improve the accuracy of the original place data.

## Save and publish an area template

In City streets or Ridgelines, load your location and width, frame the poster and edit the lettering. Open My map styles and tick Save location, zoom, position and poster text. Check the current poster summary, enter a name and choose Save template. Only the loaded location is saved. The checkbox resets after saving.

Find saved posters under Area templates for their map type or select one in My map styles. Apply restores the poster. Apply design to current location keeps your existing view and text. Custom online locations reload tiles when opened, so they need a connection and may change over time. Templates do not include imported map layers.

Choose Publish styles to GitHub and tick only the items to share. Review the coordinates, lettering and exact JSON before opening the draft or uploading. These details will be public in the repository history. After committing and waiting for GitHub Pages to rebuild, use Refresh public styles. Shared templates appear under Published templates in Area templates.

## Transparency and reversal

In Create palette, set Transparency before adding a colour or adjust the slider under any existing swatch. Zero means opaque and 100% means invisible. Apply to all copies the current transparency across the draft. Reverse palette flips the order and keeps each name and transparency with its colour.

Transparent colours use #RRGGBBAA. The last byte represents opacity from 00 to FF. Use project JSON for a lossless backup. RGB-only CLR and CPT exports omit transparency. In Map Studio the layer opacity also affects the final appearance.

## Fold Island

Open Map studio to explore a fictional island offline. The Map view menu switches between the full island, highland contours, river valley, harbour city and lake district. Use Palette to try the current workbench colours, a saved palette, or any collection. The Fold Island preset starts with a separate colour for each feature type.

Select a feature type and then a swatch to recolour it. Click a particular lake, forest, park or settlement on the map to override it individually. Remove override returns it to its group. Pan and zoom to compare layers. Highland contours use the palette in sequence for elevation bands. Changing palettes or resetting colours clears overrides. Edits last for this session.

Export a PNG or SVG with the key. The illustration has no real geographical coordinates. Styled GeoJSON remains available for imported maps and the original terrain sample.

## Illustrated towns

Choose Map studio and Harbour city to explore Port Lumen and Eastbank. Illustrated towns adds roof ridges, quays, boats, trees and market squares. Use Buildings for roofs and boats, Roads for lanes and piers, and Forest for tree crowns. Select a particular town's rooftops or a wharf to override it. Turn Illustrated towns off to compare the same assignments without the decorative highlights or shadows. Both views export to PNG and SVG.
