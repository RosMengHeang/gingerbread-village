# Gingerbread Village

A snowy 3D gingerbread village you can walk around. Made with Vite, TypeScript and Three.js for the Factory Guildmas "Gingerbread Village" stop.

Follow the candy cane lamps out of the forest into a plaza of 7 gingerbread houses around a giant tree. Walk into any door to go inside: each house has a fireplace, candy jar shelves, a little tree and 5 candy hidden around the room. Collect all 5 to light that house. Light all 7 and the string lights come on from roof to roof.

Controls: WASD or arrow keys to walk, drag (or Q / E) to look around. On a phone, drag the left side of the screen as a joystick and the right side to look. Esc pauses.

All models, textures and sounds are generated in code. No asset files.

## Gingerbread Workshop (`builder.html`)

Decorate your own house. Drag any of the 14 decorations (gumdrops, candy buttons, icing, peppermints, stars, wreaths, chocolate, lollipops, candy canes, presents, snowmen, trees, gingerbread kids, candy lamps) onto the house. Flat candy sticks to walls and roofs; standing pieces land on the cookie plate.

Click a decoration to move it, recolor it, resize it, turn it, duplicate it or delete it. You can also pick the roof color, wall shade, roof snow and window lights. Undo/redo, "Surprise me" and "Save picture" are in the top bar. Your design autosaves in the browser.

Shortcuts: Ctrl+Z / Ctrl+Y undo and redo, R turn, [ ] size, Ctrl+D duplicate, Del remove, Esc deselect.

```sh
npm install
npm run dev       # local dev server
npm run build     # type check + production build to dist/
npm run preview   # serve the production build
```

`dist/` is a static site, so it can be deployed to GitHub Pages, Netlify or Vercel as is.
