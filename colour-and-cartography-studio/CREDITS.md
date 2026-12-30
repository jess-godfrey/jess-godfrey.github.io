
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

