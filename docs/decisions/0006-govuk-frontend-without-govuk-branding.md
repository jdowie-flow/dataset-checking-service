# 6. GOV.UK Frontend without GOV.UK branding

Date: 2026-12-14

## Context

The brief asks for a web interface built with GOV.UK Frontend that follows GOV.UK patterns. But this is a candidate's exercise, not a service on GOV.UK. The Service Manual keeps the crown, the GOV.UK logotype and the GDS Transport typeface for services on GOV.UK, and a page must not present itself as GOV.UK when it is not. The Design System has guidance for exactly this case, and GOV.UK Frontend 6.3 added a Generic header for it.

## Decision

Use GOV.UK Frontend's components, page template and patterns, and follow its "Using GOV.UK Frontend without GOV.UK branding" guidance:

- the Generic header, with the service name as text, in place of the GOV.UK header
- the font stack the guidance gives ("Helvetica Neue", Helvetica, Arial), set through the Sass API, so GDS Transport is neither used nor served
- a brand colour that is not GOV.UK blue, in the Sass settings and the `theme-color`
- our own favicon, and none of the GOV.UK image assets served
- a footer written by hand with the footer's CSS classes, because the footer component always draws the crown
- a phase banner on every page: "This is a candidate's technical exercise. It is not a government service."

## Consequences

- The pages behave like a GOV.UK service (components, error handling, accessibility) without claiming to be one.
- The compiled CSS still contains rules for components that are not used, including one that points at the crest image. That image is never served or requested. Importing components one by one would remove it, at the cost of a longer Sass file.
- One piece of markup, the footer, is not from a macro. It is the only one.
- If this became a real service on GOV.UK, the change back is small: the header, the footer block and three Sass settings.
