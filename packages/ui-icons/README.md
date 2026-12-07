# ui-icons

Icons are monocolor and take the text color. Logos are multicolor and keep their own colors. Each kind is compiled into its own SVG sprite, used through the `Icon` and `Logo` components.

An app must load the sprites itself. app-builder preloads them in `packages/app-builder/src/routes/__root.tsx`.

## Browsing the icons

The `developer2006.svg-gallery` VS Code extension shows every SVG in `svgs/icons` at once, which helps when looking for an existing icon.

## Adding an asset

1. Export the SVG.
   - Prefer [Material Symbols & Icons](https://fonts.google.com/icons?icon.set=Material+Symbols): Figma exports add needless groups and masks.
   - From Figma, select the icon and the slice with the right width and height:

   ![extract-svg-figma](./docs/extract-svg-figma.png)

2. Put icons in `svgs/icons` and logos in `svgs/logos`. Keep the source's file name so already-imported assets are easy to find.
3. Run `bun run -F ui-icons generate-icons` and commit the result. CI fails if the generated files are out of date.

## Troubleshooting

- **Icon not displayed:** in dev, open the app in a new tab (Chromium caches the sprite). Check the icon appears in the regenerated sprite with `git diff`.
- **Icon not colored:** use `Icon`, not `Logo`. If the sprite still lacks `currentColor`, set the SVG's fill to `#000000` (or a color used in other working icons) and regenerate.
- **Icon squashed:** add `shrink-0` to the `Icon`.
