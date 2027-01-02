# Easter Company / e-server

Buildless product site, served from site/. No dependency installation required.
Serve locally with `python3 -m http.server --directory site 8080`.

The page introduces e-server,
compares the plans and covers engineering, entertainment, partners, education and
the company. The signed-out introduction contains the supplied hero loop
(site/assets/hero-loop.html) as its full-width background; the owner photos are preserved.
Signed-in visitors see a Learn More and Posts discovery carousel instead.

The hero loop is COPIED, not authored here: e-server owns the animation and its theme
contract (e-server/infra/web-app/hero-loop.html, whose header documents it), and this
repository publishes the same bytes. site/account-corporate.mjs hands it the account's
saved Theme setting through that contract, and e-server's tests/test_hero_theme.py is the
`cmp` gate that fails when the two copies drift. The interactive agent-harness preview that
used to sit under the hero was removed on 2026-10-27 (docs/agent-product-preview.md).

Beta requests are email-based. The form validates company, work email and use case,
shows a text-only review and creates an encoded mailto link to the company's
published contact@easter.company address. The visitor must open their email app
and send the request. There is no backend submission or automatic provisioning.
A direct email link and no-JavaScript fallback are included.

Plan cards, storage prices and agent rates are GENERATED from e-cloud's
`contracts/billing.json` and `inference/catalog.json` into the `<!-- generated:… -->`
blocks of `site/index.html` and `site/pricing/index.html`. Never type one by hand: run
`python ops/site_pricing.py --write` in e-cloud. Its billing check fails when they differ.

Validation: python3 scripts/validate.py; node --check site/site.js.
Browser checks cover desktop, 320px/390px layouts, keyboard tab navigation,
review/edit and correct encoding of ampersands and line breaks in the email draft.
No emails were sent during testing.

Published to GitHub Pages from `main` by `.github/workflows/pages.yml`. Since
commit 21ff17d a push to `main` publishes on its own; the workflow also keeps
`workflow_dispatch`. A "live" claim still needs the run's success and the
production URL measured (the served HTML plus the asset status codes), not a
green push alone.

The production origin is **https://easter.company/**; `http://`, `www.` and
`http://www.` all answer a single 301 to it. The homepage is indexable, carries
`rel=canonical`; `site/sitemap.xml` lists it and the agent rates page, `/pricing/`. The account page and
the custom 404 page are deliberately `noindex,nofollow`, and `robots.txt` keeps
crawlers out of `/account/` and `/login/`. The old Google Search Console
"Excluded by noindex" and `/lander` 404 reports are the review-era state: the
homepage noindex was removed on 2026-11-17, `/lander` is a dead parking URL and
now gets the custom noindex 404, and `/login` redirects to `/account/`.

No fabricated benchmarks, price comparisons or blanket security guarantees appear
on the page. Product specification and offer-term checks remain in docs.

The palette is the household's, not this page's. `site/theme.css` is EASTER
HOUSEHOLD THEME v1.1, VENDORED BYTE FOR BYTE from launcher.easter.company's
`site/theme.css` (commit 9c0cc23) and linked FIRST in every page's head: dark is
the launcher's maritime teal ground with a gold accent, light is paper with this
site's own violet-indigo `#6d4fd8`. `site/page-theme.css` is the ADAPTER - it
binds this page's older names (`--bg`, `--eyebrow`, `--button`, `--veil-90`...) to
`--ec-*` tokens and carries the page's own veil, scrim and artwork-caption
decisions, and it may never hold a colour of its own. `site/account/account-corporate.css`
teaches the borrowed account card the same light mood, because that sheet's own
tokens are dark literals. Never edit `site/theme.css` in this repository: re-vendor
it. `tests/test_household_theme.py` gates the bytes (a sha256 pin plus a byte
comparison against the launcher checkout when it is present), the link order, the
absence of the retired `#c9b1ff` lilac family, and the accent's measured contrast
in both moods (>= 4.5:1 for text, >= 3:1 for an edge).

## Company-wide legal policies

The shared Privacy Policy and Terms of Service live at `/legal/privacy/` and
`/legal/terms/` on **https://easter.company**. They cover Company accounts and all
products. Edit the sources in `site/legal/`; see `docs/legal-pages.md` for owner
facts, notice requirements and validation. The launcher site forwards its old URLs
here and links directly to the corporate documents. Do not create duplicate policy
copies for individual products.

## Agent stories

The public header’s Learn More menu is shown to signed-out visitors only. It links to `/learn/dexter/`, `/learn/delta/`,
`/learn/darwin/`, `/learn/diana/`, `/learn/dakota/` and `/learn/everyone/`.
The first five are cinematic biographies grounded in the agents’ current profiles;
Everyone is a standalone explanation of team roles, handoffs and access boundaries.
The pages use the household theme, CSS artwork and reduced-motion support.
`site/learn.css` provides the biography artwork and reading layouts. The shared
header template supplies the Learn More links across home, pricing, legal and biography pages. `scripts/validate.py` checks
the biography links, assets, canonical URLs and sitemap entries.

## Reusable public navigation

`templates/header.html` and `templates/header.json` own the public header. Edit the
content in JSON, then run `python3 scripts/render_headers.py` to update all public pages.
`python3 scripts/render_headers.py --check` detects drift and runs in site validation.
HTML is rendered ahead of time so the links remain available without JavaScript.

`site/ui/navigation.css` adapts the launcher website’s header, wordmark, controls
and platform menu styles into a reusable component. Its original geometry and
font choices come from launcher `site/styles.css`, account geometry from
`site/web.css`, and light treatment from `site/launcher-light.css`. The launcher
checkout remains unchanged. The component uses the existing household theme and
scopes its styles to `.ec-header` and `.ec-nav-menu`; a different product can
supply different header content without changing these assets. The few dark
artwork-surface colours are the launcher’s original values.

`site/ui/navigation.js` handles positioning, expanded state and keyboard movement
for native popovers. Both Learn More and the existing download adapter use it.
Account authentication, menus and dialogs still come from the launcher’s shared
`account-control.mjs`; no corporate account implementation is introduced.

Browser verification: `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs
 scripts/browser_gate.sh node scripts/navigation_browser.mjs`. The suite compares
header typography and geometry to the launcher source, then exercises both themes,
mobile sizing, keyboard navigation, dismissal and the installer flow.

The product stories at `/learn/e-app/`, `/learn/e-server/`, `/learn/e-cloud/` and
`/learn/everything/` cover desktop and Android clients, the instance workspace,
the shared service layer and their relationship. Everything explains the products;
Everyone explains the agent team. Both validation and menu browser checks take
the page inventory from `templates/header.json`.

Learn More has two categories: **AI for Everyone** and **Software for Everything**.
The groups and entry artwork are configured in `templates/header.json`; agent
portraits live in `site/assets/agents/`, including Dakota’s existing e-server portrait.
The team, device, server, cloud and connected-system SVG shapes live in
`templates/navigation-icons.json` and are rendered inline with the household accent.
Artwork is decorative: the text label remains each link’s accessible name. Desktop
uses two columns; phones use a stacked, scrollable menu with both summary links.

## Posts

The gallery at `/posts/` and its articles are available by direct link and through
homepage discovery. The shared navigation omits Posts. The pages are static
HTML, readable without JavaScript. Content lives in `site/posts/posts.json` (title,
category, publication date, summary, introduction, sections, artwork and optional estimated target).
Run `python3 scripts/render_posts.py` after editing content or the shared header.
It uses `templates/posts/page.html`, `scripts/render_headers.py` and the household
theme; `site/posts/posts.css` supplies the editorial layouts. Add new article URLs
to `site/sitemap.xml`. Validation runs both renderers in `--check` mode and checks
post assets, links and canonical URLs. The browser suite covers the gallery,
article and back links at desktop and phone sizes in both themes and without JS.

The first post is the Company’s mission statement on datacenters and their
political impact. The capacity, building size and 2035 date describe an ambition,
not a measured deployment or a published engineering capacity study.

“Families & Education” is the second mission statement, also with an estimated
2035 target. Gallery artwork is configured per post: an illustration key, heading
lines and caption. Posts sort by date, retaining their source order on the same day.

“Morals & Ethics” stays at the bottom of the gallery through `placement: "last"`,
after the date-sorted posts. Its target block displays ∞ with “An ongoing commitment”, reflecting ongoing
principles. Numeric targets keep the “Estimated to achieve by” label. Only posts
with an explicit `estimated_target` render that block.

## Post link previews

Direct post URLs carry article-specific Open Graph and large-image card metadata
in their initial HTML, plus Article JSON-LD. `/posts/` has page-specific website metadata and the shared Company preview.
Preview PNGs are public, 1200×630 and use the post title, summary and existing
vector illustration rather than a screenshot of the site navigation. No sign-in
or JavaScript is needed for a crawler to fetch them.

After changing post content or the preview templates:

```sh
python3 scripts/render_posts.py
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs scripts/browser_gate.sh node scripts/render_post_previews.mjs
python3 scripts/validate.py
```

`templates/posts/preview.html` and `preview.css` define the cards. Rendering uses
the bundled Inter font and logo and writes PNGs under `site/posts/previews/`.
The generated manifest ties each page to a distinct, fingerprinted image URL so
changed content does not reuse the previous image URL. Commit the generated PNGs
and manifest alongside the HTML. CI checks metadata consistency, image existence,
PNG dimensions, size and Article data. Platforms may retain previews they already
cached; their final layout and refresh timing remain platform-controlled.

## Homepage discovery and layout

`site/home.css` scopes the calmer homepage layout without changing the shared
navigation or other pages. The product and agent overview precedes pricing;
collaborations and company history are expandable. Billing-generated blocks
remain byte-for-byte copies of e-cloud’s output. The vendored hero artwork is
unchanged and is shown in a contained preview for signed-out visitors.

`site/account-corporate.mjs` subscribes to the same account seam used by the
launcher’s account control. Its account state switches between the visitor hero
and member discovery carousel, including sign-out, expiry and cross-tab updates.
This is presentation only; it makes no authorization decision. `site/home-server.mjs`
adds the first card: the e-server this person opened last (`openedAt` from
the accounts service, or the newest when none was opened), or the Nano plan when they have none.
`site/home-carousel.js` supplies explicit Previous/Next, arrow-key navigation and
touch swipes, with no autoplay. Download links use the visible header control
when the visitor hero is hidden.

Run `python3 scripts/render_home.py` after editing Learn More or Posts (render
Posts first). It generates the carousel, product/agent overview and journal links
from the existing public content. Site validation checks the generated blocks.
`PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs scripts/browser_gate.sh node scripts/home_browser.mjs`
checks both audiences and themes, 1440/800/390/320px layouts, carousel controls,
sign-out, cross-tab changes, session expiry, downloads, enquiry review and no-JS fallback.

Carousel backgrounds reuse each destination’s `.story-opening` artwork and body
classes from its Learn More page. Their orbits, motion and colour remain owned by
`site/learn.css`. A destination without that hero (currently the Posts) uses one
shared, lazy-loaded homepage-loop frame with the original hero positioning and veil.
These scenes fill the entire member hero behind the heading, carousel and controls.
Only the foreground uses the constrained content width. Each slide selects its scene
through data-background and posts share the same fallback scene.
The existing account-theme subscription updates both home-loop frames, including
a fallback loaded only after navigating to a post. Dexter is the first of the generated cards.

## Account · /account/servers/

The registered Microsoft callback stays at /account/. The shared account control signs
the visitor in and out. The portal extends the authenticated account client in memory
on the servers page. My e-servers reads owner and member cards only. An owner can
confirm cancellation when the service explicitly reports pinConfigured=false. The
cancel-unpinned route verifies this again before it touches billing. Buy now reads
the current catalogue, submits a website order and sends the customer to Stripe.
The return page reads subscription state from the service. The return fragment
cannot authorise fulfilment. Run scripts/home_browser.mjs through the browser gate
for the mocked account and checkout journeys.

## Customer pages · /families/ and /small-business/

One page per kind of customer, for people who search for the thing they need rather than for "everything".
They are hand-written, share learn.css, and are linked from the homepage hero and footer, not the Learn More
menu. Claims must be true of the product today (no backups; the iPhone app is coming, not here), and
no price is typed there: the plans on the homepage are generated.

## Shared page metadata

Run `python3 scripts/render_metadata.py` after editing page titles or descriptions,
and before validation. It normalizes metadata on all 23 visitor pages (including
account, redirect, payment-return and 404 pages), with the supplied fingerprinted
1200×630 JPEG first and 1200×1200 JPEG as an Open Graph alternative. Twitter
large-image cards use the wide image. Titles and descriptions remain specific to
each page; agent summaries and functional-page descriptions live in the renderer.
Existing noindex rules and redirect destinations are preserved. Embedded artwork
under `site/assets/` is not a visitor page and remains owned by its source project.

Individual post articles keep their own generated previews and Article data. The
Posts gallery uses the shared preview through the same normalizer inside
`render_posts.py`, so regenerating posts preserves this policy. The preview manifest
now contains only articles. Site validation checks renderer drift, required fields,
image order and dimensions, canonical/social URL agreement and indexing policy.
