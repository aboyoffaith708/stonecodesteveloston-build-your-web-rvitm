---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["styleguide.html"]
---

# Lobby (index.html) and styleguide

Mode: Experience (lobby: the visitor picks a cabinet and plays). Styleguide is Read.

## Direction contract

THESIS: The lobby is a row of five arcade machines in a dark room, not a grid of product cards. Refuses the category default of a centred hero and a feature-card grid.

OWN-WORLD: Ink room, panel-coloured cabinets with a coloured marquee band per sensor (pink, cyan, amber), Silkscreen marquee lettering, lime coin-slot buttons with hard 4px shadow, pill status lights. Behind it, a Three.js floor of square pixels that slowly breathes in the three sensor colours.

STORY: Visitor sees five machines, reads which sense each uses, sees in plain words that nothing is saved, picks one, plays. Watchers see tonight's scores on a board that empties on reload.

FIRST VIEWPORT: At 1280: top strip with SENSOR RUSH wordmark (64px Silkscreen) left and the privacy meter ("Stored on this device: 0 bytes") right. Middle: five cabinets in one row filling the width, each with marquee, screen, sensor lights, hint and a PLAY coin button. Bottom: tonight's scoreboard strip. At 400 the cabinets stack.

FORM: arcade cabinet row, brief-pinned world, first on own list. seed: none (unavailable)

Signature interaction: hovering or focusing a cabinet lights its marquee and swells that sensor colour in the 3D floor.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
