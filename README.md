# MoneyTols

MoneyTols is a collection of five free browser-based finance calculators. The site's existing visual design and calculator functionality remain in `index.html`. Five **focused HTML calculator pages** are generated from that source. The homepage introduces all five tools with its own primary heading.

## Pages

- `/`: the existing site homepage, all calculator links, company/privacy/terms content, five sponsored-offer sections, and its sole 728×90 banner
- `/debt-consolidation-loan-calculator/`
- `/mortgage-refinance-calculator/`
- `/business-loan-calculator/`
- `/home-equity-loan-calculator/`
- `/life-insurance-cost-calculator/`

Each calculator URL has its own title, description, canonical, social metadata, FAQ structured data and one focused calculator. Each generated page retains only its corresponding sponsored-offer section, not another ad unit. Informational pages remain available from the homepage via `/#about`, `/#contact`, `/#privacy`, and `/#terms`.

## One shared HTML source

**Edit `index.html`, not the generated calculator files directly.** Run:

```sh
node scripts/build-pages.mjs
node scripts/build-pages.mjs --check
node tests/verify-site.mjs
node --test tests/calculators.test.mjs
```

The build script regenerates five static HTML documents from the homepage and keeps the common styles and calculator scripts in sync. Focused pages link to the shared assets `/assets/moneytols-site.css` and `/assets/moneytols-calculators.js` for better caching and smaller HTML files. The homepage remains the single editable HTML source. This is an intentionally simple no-dependency workflow; a later refactor could extract shared CSS and JavaScript assets to reduce file size.

## Advertising

The homepage keeps exactly one 728×90 display ad placement and all five sponsored-offer sections. The dedicated calculator pages include their individual sponsored-offer sections, **but no banner**. Popunder and Social Bar integrations remain removed. Ad delivery and impressions remain subject to publisher-network settings.

## Finance and privacy improvements

The homepage heading now introduces all five finance calculators, while dedicated calculator pages retain a single topic-specific H1. Business-loan fee-adjusted returns are labeled **effective annual rate**, not lender-disclosed APR. Insurance shortfall is floored at zero and any surplus is explicitly identified. Automated tests cover these examples.

The privacy text describes site-local calculator input handling and known ad integration without claiming that all analytics data is anonymous. Actual cookie/consent requirements depend on production services and relevant visitor locations; review them with qualified counsel before deployment. This code change does **not** provide a consent-management platform.

## Validation and deployment

The repository contains code-level smoke checks and tests that exercise the site's financial formulas using a mock DOM. GitHub Actions runs these checks for PRs and pushes to main. This does **not** replace production browser testing, accessibility review, real ad-delivery checks, or independent verification of financial assumptions.

After deployment, verify real HTTP 200 responses for each URL, page navigation and calculation updates in desktop/mobile browsers, the sitemap, and Google Search Console indexing. The site does not guarantee loan offers, insurance rates or underwriting outcomes.

## Maintenance

The five calculator HTML files are generated outputs. Any new marketing text, SEO metadata, calculator logic or style changes belong in `index.html` and `scripts/build-pages.mjs`; then regenerate pages. Preserve the site's static assets in `images/`, `favicon.ico` and `robots.txt`.
