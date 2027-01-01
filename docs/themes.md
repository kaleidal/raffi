# Themes

On desktop, Settings → Appearance → Custom themes opens Raffi's themes folder. Every `.css` file in it loads on top of Raffi's styles, in alphabetical order, and changes show up as soon as you save.

Raffi draws its colors from a handful of variables, so most themes only need to set those:

```css
:root {
  --raffi-canvas: #0d0f14;   /* page background */
  --raffi-surface: #161a22;  /* cards and menus */
  --raffi-raised: #232936;   /* panels and dialogs */
  --raffi-ink: #eef1f7;      /* text and icons */
  --raffi-accent: #9cc3ff;   /* main buttons, switches, progress */
  --raffi-on-accent: #0b1220;
  --raffi-danger: #ff7a7a;
  --raffi-success: #5bd6a0;
  --raffi-warning: #f5c56b;
}
```

The player, trailers and the big artwork at the top of pages always use the dark set. To restyle those too, set the same variables on `.scheme-dark`. Light mode sets `data-theme="light"` on the page, so `:root[data-theme="light"]` targets it.
