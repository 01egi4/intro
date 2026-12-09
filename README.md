# Appvion

Appvion is Olegs Celinskis's independent software consultancy. This static site describes .NET modernisation, Azure migrations, production troubleshooting and AI integration.

The site uses plain HTML and CSS. The current CSS lives in the document head so new HTML cannot be rendered with a cached stylesheet from an older deployment. The legacy styles.css file is kept for previously cached HTML. Project enquiries use the existing public email address or LinkedIn; there is no form backend, tracker, checkout or JavaScript dependency.

## Preview

Run `python3 -m http.server 8000` from the repository root, then open `http://localhost:8000`. Check the navigation, project links and contact links on desktop and at a narrow viewport.

## Deployment

The existing GitHub Pages custom domain is [appvion.xyz](https://appvion.xyz/). Keep the root `CNAME` file when updating the website. Do not copy contact or preview settings into it.
