# Sarki Customs — sarkicustoms.com

The website for Sarki Customs, a small team supplying finished electronics hardware and software. Plain HTML, CSS and a little JavaScript: no framework, no build step, nothing to install.

![The Sarki Customs home page](docs/screenshot.jpg)

## Quick start

```bash
git clone https://github.com/sarkicustoms/sarkicustoms-site.git
cd sarkicustoms-site
python3 -m http.server 8000
```

Open <http://localhost:8000>. Edit a file, save, refresh. (Double-clicking `index.html` also works, but `404.html` needs the local server to look right.)

## What's in here

| File | What it is |
| --- | --- |
| `index.html` | The whole site: hero, About, What's coming, Shop (hidden), Contact, footer |
| `styles.css` | All styling. Colors, fonts and sizes are variables at the top |
| `hologram.js` | Draws the spinning hologram (hero background and header logo) with WebGL |
| `main.js` | Small extras: disables placeholder social links, highlights the current nav item |
| `404.html` | "Page not found" page |
| `favicon.png`, `apple-touch-icon.png` | Browser tab icon and iPhone home-screen icon |
| `images/` | Still hologram images, product placeholders, social preview image (`og-image.jpg`) |
| `_headers` | Security headers for Cloudflare Pages (not served as a page) |
| `robots.txt` | Lets search engines index the site |
| `fonts/` | The font drawn on the hologram, and its license |

## Editing the site

**Text and placeholders.** Everything visible is in `index.html`. Placeholders are marked with HTML comments; search the file for `PLACEHOLDER`, `LOGO`, `SOCIAL LINKS` and `SHOP`.

**Colors.** Change the variables at the top of `styles.css` (`--accent` is the teal). The accent also appears in a few files that can't read CSS variables: `hologram.js`, `images/kit-0*.svg`, the icons and hologram pictures and `<meta name="theme-color">` in the HTML files.

**Hologram.** `hologram.js` is the browser version of [sarkicustoms-hologram](https://github.com/sarkicustoms/sarkicustoms-hologram). It draws into any element with `data-hologram="full"` (code panel and ring) or `data-hologram="ring"` (just the ring, used as the header logo). The code on the panel, the order on its back and the spin speed are constants at the top of the file. It pauses off screen and holds still for visitors who ask for reduced motion.

The still images come from that repo's `hologram --png` output: `images/hologram.webp` and `images/logo-ring.webp` (shown until the live version starts, or if WebGL 2 isn't available), `favicon.png`, `apple-touch-icon.png` and `images/og-image.jpg`. Re-export them if the hologram changes.

**Social links.** Replace each `href="#"` in the Contact section with your profile URL. Until you do, the link shows "Soon" and can't be clicked, so launching before every account exists is fine.

**Product cards.** Swap `images/kit-01.svg` … `kit-03.svg` for real photos (4:3, around 1200×900, JPG or WebP) and update the `src` and `alt` text.

## How deploys work (Cloudflare Pages)

Cloudflare Pages is connected to this GitHub repo. Every push to `main` deploys the live site at sarkicustoms.com within a minute or so. Pushes to other branches get their own preview URL, so you can try changes before merging.

There's no build step: Cloudflare serves the files exactly as they are in the repo.

**First-time setup**

1. The repo lives at <https://github.com/sarkicustoms/sarkicustoms-site>.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git**, then pick this repo. When GitHub asks which accounts the Cloudflare app can access, include the **sarkicustoms** organization, or the repo won't show up in the list.
3. Build settings:
   - Framework preset: **None**
   - Build command: `exit 0`
   - Build output directory: `/` (the repo root)
4. Deploy, then go to **Custom domains** and add `sarkicustoms.com` (and `www.sarkicustoms.com` if you want it). If the domain's DNS is already on Cloudflare, the records are created for you.

**Files Cloudflare treats specially**

- `_headers` sets security headers on every response, including a Content Security Policy that only allows files from this site, so no third-party scripts or trackers can load. If you embed something external later (a YouTube player, for example), add its domain there.
- `404.html` is served for any URL that doesn't exist. Without it, Cloudflare would serve the home page for every bad URL.

## Adding the shop later

The Shop section and its nav link are already in `index.html` with the `hidden` attribute. The plan is Stripe Checkout plus a Cloudflare Pages Function (a Worker that runs next to the site), with no Shopify:

1. Create the products in Stripe and copy each **Price ID** (`price_…`) into the product's `data-price-id` in the Shop section.
2. Add `functions/api/checkout.js`. It receives a price ID, checks it against a list of your real prices, creates a Checkout Session with the Stripe API, and returns the session URL.
3. Add your Stripe secret key in **Pages → Settings → Variables and Secrets** as an encrypted variable (e.g. `STRIPE_SECRET_KEY`). Never commit it.
4. In `main.js`, where the `SHOP` comment is, send a request to `/api/checkout` when a **Buy now** button is clicked, then redirect the browser to the returned URL.
5. Add a thank-you page for Stripe's success URL, and a webhook function (`functions/api/stripe-webhook.js`) to confirm paid orders.
6. Remove `hidden` from the Shop `<section>` and the Shop nav link.

The current security headers already allow this flow: the request goes to your own `/api`, and the redirect to Stripe is a normal page navigation.

## License

The code (HTML, CSS, JavaScript) is MIT licensed, © sarkikarl: <https://github.com/sarkikarl>. The Sarki Customs name, logo and photos are not covered by the license; all rights reserved. The hologram font (DejaVu Sans Mono) has [its own license](fonts/DejaVu-LICENSE.txt). See [LICENSE](LICENSE).
