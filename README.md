# Appvion

Software development and integration services: [appvion.xyz](https://appvion.xyz/).

## Open-source projects

- [NuGet Release Doctor](projects/nuget-release-doctor/README.md): read-only .NET 8 CLI for package inspection and release checks. [Download v0.1.0](https://01egi4.github.io/intro/projects/nuget-release-doctor/downloads/Appvion.NuGetReleaseDoctor.0.1.0.nupkg).
- [Repair Ledger](projects/repair-ledger/README.md): local-first renovation tracker. [Open the app](https://01egi4.github.io/intro/projects/repair-ledger/).
- [Label Notebook](projects/label-notebook/README.md): local-first product notebook and browser OCR. [Open the app](https://01egi4.github.io/intro/projects/label-notebook/).
- [RunaAI Desktop](https://github.com/01egi4/RunaAI-desktop/releases/latest): offline Windows transcription, in its own repository.

Each project has its own instructions, licence and tests. The browser apps keep records in this browser; export a backup before clearing site data or changing devices. Neither app requires an account.

## Run the website locally

From the repository root, run `python3 -m http.server 8000` and open `http://localhost:8000/`. The business website and both web apps are static, with no build step. The tools are published separately from the Appvion domain. Label Notebook downloads OCR libraries and models on demand; photos are processed in the browser. The .NET CLI has separate build and install instructions.

## Deployment

Cloudflare Workers Static Assets is connected to `main` for appvion.xyz and excludes `/projects/`. GitHub Pages serves the tools under its default repository domain. Do not assign the Appvion domain to GitHub Pages.
