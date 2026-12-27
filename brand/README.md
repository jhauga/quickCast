# quickCast brand

| File | Use |
| --- | --- |
| `icon.svg` | The icon at 24 px and larger |
| `icon-16.svg` | The icon at 16 px, drawn on whole pixels so it stays sharp |
| `logo.svg` | Icon and name, for the README and the website |
| `icon.ico` | Windows icon with 16, 24, 32, 48, 64, 128 and 256 px images |
| `png/` | PNG exports of the icon and logo |

Run `npm run brand` after changing an SVG. It rewrites `icon.ico` and `png/`, and copies the website's copies to `docs/assets/brand/`.

The logo's name is live text in the `Segoe UI` font, with common fonts as fallbacks, so it can look slightly different on computers without that font.

## Colors

| Role | Color | Where |
| --- | --- | --- |
| Page | `#F4F8FC` | Website and app backgrounds |
| Surface | `#FFFFFF` | Cards and tiles |
| Soft blue | `#E6EEF8` | Header, table headings, code blocks |
| Brand blue | `#1450A3` | Icon, links, highlighted tile. 7:1 contrast on the page color |
| Text | `#1F2328` | All body text |
| Muted text | `#4D5560` | Captions and notes |
| Accent orange | `#E8590C` | Small marks only, such as the icon's stand. Never for text |
| Border | `#C9D6E6` | Lines between areas |

Brand blue is about 60% of the icon, white about 30% and orange about 10%.
