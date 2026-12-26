# Portfolio v2 spec

## Attractor figure

- One animated figure on About, at the top of the text column in place of the profile image. It is as wide as the column, 16:9, transparent and unframed.
- No caption, button or on-page credit, at the owner's request. The credit comment stays in `attractor-shaders.js`.
- The canvas is 125% of the frame, centred and cropped. Ink only reaches the middle 80% of the canvas, so this enlarges the drawing without clipping it.
- Code is in `static/attractor/`. `figure.js` connects the supplied `createAttractor` to the page; the supplied files are unmodified. The `head` field in `site.mjs` loads it on About only.
- Uses the `colour` mode with its default settings. The animation starts at 3.5 s because the frame at 0 s is nearly empty, which matters for the reduced-motion still.
- Reduced motion shows a still image. Without WebGL or JavaScript the figure is hidden.
- `?debug` exposes `window.attractor`.
- Every page change is a full load, so `destroy()` is not called.

## Experience figure

- The active field from https://www.shadertoy.com/view/cdj3zz, with the same placement, markup, styles, reduced-motion, no-WebGL and `?debug` behaviour as About.
- Code is in `static/orbit/`: `field.js` is the maths, `orbit.js` the renderer, `figure.js` the page wiring.
- Keeps the sketch's field, 500 points per step, dot size, 0.997 fade and black on white. The framing is slightly tighter and recentred so the drawing fills the column.
- Dots are drawn as GL points instead of testing every point at every pixel. On load the trails build up from blank over 3 seconds. After a resize, or with reduced motion, they are filled in at once.
