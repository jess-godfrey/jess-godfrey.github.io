
## Colour methods

- [Björn Ottosson — A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/). Oklab conversion coefficients are published as public domain / optional MIT. The implementation uses the public-domain option.
- [Machado, Oliveira and Fernandes (2009) — A Physiologically-based Model for Simulation of Color Vision Deficiency](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html). Severity-1 simulation matrices are applied in linear sRGB. Simulations approximate colour vision differences; they are not a certification.
- CIELAB uses D65 white, consistent with the app’s sRGB input; source colours are never treated as print CMYK values.
- Out-of-gamut Oklab colours reduce chroma at fixed target lightness and hue. Eight-bit HEX rounding can introduce small lightness deviations.
- ΔEOK is Euclidean Oklab distance ×100. No universal accessibility pass/fail threshold is claimed.

## Palette families

| Collection | Attribution / upstream reference |
| --- | --- |
| ColorBrewer | Cynthia Brewer, Mark Harrower and The Pennsylvania State University; https://colorbrewer2.org/ |
| Matplotlib | Matplotlib contributors; https://matplotlib.org/stable/users/explain/colors/colormaps.html |
| Tableau | Tableau categorical palettes as represented by the reference tool |
| Google | Turbo; https://research.google/blog/turbo-an-improved-rainbow-colormap-for-visualization/ |
| Cubehelix | Dave Green; https://www.mrao.cam.ac.uk/~dag/CUBEHELIX/ |
| cmocean | Kristen Thyng and contributors; https://matplotlib.org/cmocean/ |
| GMT | Generic Mapping Tools contributors; https://docs.generic-mapping-tools.org/latest/reference/cpts.html |


## Map art sources

- City streets use [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL. The bundled Brisbane sample contains four original vector tiles at z13, x7577–7578 and y4746–4747. Retain attribution on printed or shared work.
- [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) by Mapzen. The Everest example uses Terrarium tile 9/379/214. See the [full attribution by geographic area](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), including NASA SRTM and USGS. Observed relief depends on resolution.
- [Natural Earth](https://www.naturalearthdata.com/) public domain, 1:10m Admin 0 Countries, Rivers and Lake Centerlines, Populated Places Simple. Simplified polygons and rivers, POP_MAX estimates and place names are bundled for offline use. No single reference year is implied.

## Online map art options

- [WorldPop 2020](https://doi.org/10.5258/SOTON/WP00674), University of Southampton, University of Louisville, Université de Namur and CIESIN, Columbia University. Global High Resolution Population Denominators Project. [Esri density service](https://worldpop.arcgis.com/arcgis/rest/services/WorldPop_Population_Density_1km/ImageServer). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Grid samples are clipped, averaged and transformed into artistic towers.
- [HydroBASINS](https://www.hydrosheds.org/products/hydrobasins), © WWF. Lehner, B. and Grill, G. (2013), Global river hydrography and network routing, Hydrological Processes 27, 2171–2186. The dataset is loaded on demand or provided by the user. Review the provider's terms and retain attribution in derived artwork.
- Lerc JS 3.0.0, © Esri, Apache License 2.0, distributed unmodified. See LICENSE-Lerc.txt.
- Workflow inspiration from [Cartography Studio](https://cartography-studio.netlify.app/) and [MapToPoster](https://github.com/originalankur/maptoposter).

## Poster typefaces

Amatic SC Bold and Bonheur Royale Regular are bundled unmodified from Google Fonts under the SIL Open Font License 1.1. See amaticsc-OFL.txt and bonheurroyale-OFL.txt for attribution and terms.

## Australian place search

Australian populated place names and coordinates are adapted from the [GeoNames Australia extract](https://download.geonames.org/export/dump/AU.zip), [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Selected populated places, state abbreviations, rounded coordinates and search aliases are used for lookup. This supplement does not change population estimates.

## Poster lettering

The additional typefaces come from [Google Fonts](https://github.com/google/fonts) under the SIL Open Font License. Each family has a licence file in the fonts folder.

Albert Sans, Bricolage Grotesque, DM Sans, Epilogue, Figtree, Fraunces, Gabarito, Hanken Grotesk, Inclusive Sans, Instrument Sans, Inter, Lexend, Manrope, Onest, Open Sans, Outfit, Plus Jakarta Sans, Poppins, Roboto, Roboto Mono, Schibsted Grotesk, Sora, Space Grotesk, Urbanist, Work Sans.

The selection draws on [Creative Boom](https://www.creativeboom.com/news/15-typefaces-designers-cant-stop-using-or-admiring-in-2026/) and [Henu](https://henu.at/trending-google-fonts).

## Area templates

The additional street examples use [OpenFreeMap](https://openfreemap.org/) vector tiles, © OpenMapTiles and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Mount Fuji, Grand Canyon and Reggio di Calabria use [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) from Mapzen / AWS, including NASA SRTM, USGS and contributors. The seven ridgeline styles were created by Jess Godfrey.
