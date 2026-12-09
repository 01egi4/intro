# NuGet Release Doctor

A read-only .NET CLI for the moment before you publish a NuGet package. Inspect the package you actually built, see dependency groups, and optionally look up its normalised version in a NuGet v3 feed. When the version is already taken, get a next-patch suggestion and a `dotnet pack` command for rebuilding from source.

## Install the v0.1.0 package

Download [Appvion.NuGetReleaseDoctor.0.1.0.nupkg](https://01egi4.github.io/intro/projects/nuget-release-doctor/downloads/Appvion.NuGetReleaseDoctor.0.1.0.nupkg) into an empty folder and run this from that folder with the .NET 8 SDK:

```sh
dotnet tool install Appvion.NuGetReleaseDoctor --add-source . --tool-path ./.tools --version 0.1.0
```

SHA-256: `ea6decd976c66ec5951cbf45bd84f10fe81e78768f7709f0549f5125c48189c2`.

## Quick start from source

Requires the .NET 8 SDK. There are no third-party package dependencies.

```sh
dotnet build -c Release
dotnet run -c Release --no-build -- ./example.1.2.3.nupkg
dotnet run -c Release --no-build -- ./example.1.2.3.nupkg --feed https://api.nuget.org/v3/index.json --project ./src/Example/Example.csproj
dotnet run -c Release --no-build -- ./example.1.2.3.nupkg --json
```

You can also build a local .NET tool package and install it without publishing it:

```sh
dotnet pack -c Release -o artifacts
dotnet tool install Appvion.NuGetReleaseDoctor --add-source ./artifacts --tool-path ./.tools --version 0.1.0
```

Then run `./.tools/nuget-release-doctor <package.nupkg>` (on Windows, use `.\.tools\nuget-release-doctor.exe`). The output distinguishes a listed version, one the feed did not list, and a check that failed. JSON mode emits a structured `packArgs` array suitable for automation.

## Feed notes

- The argument accepts either the NuGet v3 service index (ending in `/index.json`) or the base URL for the NuGet v3 PackageBaseAddress resource. The tool does not read or change `NuGet.Config`.
- For a compatible private feed (such as an Azure Artifacts feed that accepts a PAT), set `NUGET_DOCTOR_TOKEN` locally. Use a read-only packaging credential. The CLI uses it for Basic authentication to the supplied HTTPS authority only and never follows redirects. If the feed needs a different login mechanism, run without the feed check. Do not pass credentials in the URL or commit them.
- **Not listed is not a guarantee of publishability.** A feed may hide unlisted, deleted, reserved, inaccessible or otherwise blocked versions. The next patch is a suggestion, not a reservation or a publish operation. It is skipped if the normalised version is present in the returned list.
- The CLI does not extract the archive, rewrite a package, change a project or publish anything. The printed command needs an original source project; an unpacked package by itself is not that project.

Exit codes: `0` means the inspection and optional check worked (the version may be present), `2` means invalid arguments/package, `3` means the package was inspected but the optional feed check failed.

## Tests

```sh
python3 tests/test_cli.py
```

Requires Python 3 and the .NET 8 SDK. Tests build the CLI, generate package fixtures, start a loopback-only fake feed, and assert metadata, version collision and failure behaviour. They do not use the Internet or private packages.

MIT licensed.

