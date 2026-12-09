using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;

namespace NuGetReleaseDoctor;

internal static class Program
{
    private const string Usage = """
        NuGet Release Doctor
        Usage: nuget-release-doctor <file.nupkg> [--feed <v3-service-index|flat-container>] [--project <file.csproj>] [--json]
        Exit codes: 0 = success, 2 = invalid input/package, 3 = feed lookup failed.
        Optional private feed credential: set NUGET_DOCTOR_TOKEN (Basic PAT authentication).
        No packages are modified or uploaded. Feeds are queried with GET requests only.
        """;
    private const long MaxNuspecBytes = 2 * 1024 * 1024;
    private const int MaxFeedBytes = 4 * 1024 * 1024;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    public static async Task<int> Main(string[] args)
    {
        if (args.Length == 0 || args.Any(x => x is "--help" or "-h")) { Console.WriteLine(Usage); return 0; }
        PackageInfo pkg;
        Options opts;
        try
        {
            opts = ParseArgs(args);
            pkg = ReadPackage(opts.Package);
        }
        catch (Exception e) when (e is ArgumentException or IOException or InvalidDataException or XmlException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Package error: {e.Message}");
            return 2;
        }

        FeedInfo? feed = null;
        IReadOnlyList<string> installed = [];
        var failed = false;
        if (opts.Feed is not null)
        {
            try
            {
                installed = await ReadFeedVersions(opts.Feed, pkg.Id);
                feed = new(opts.Feed.GetLeftPart(UriPartial.Path), installed.Contains(pkg.Version.Normalized, StringComparer.OrdinalIgnoreCase) ? "present" : "not-listed",
                    "A version not listed by this feed is not guaranteed publishable. Deleted, reserved or otherwise hidden versions may still be blocked.");
            }
            catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidDataException or TaskCanceledException or UriFormatException or IOException)
            {
                failed = true;
                feed = new(opts.Feed.GetLeftPart(UriPartial.Path), "unknown", ex is TaskCanceledException ? "Feed request timed out." : ex.Message);
            }
        }

        string? next = pkg.Version.NextPatch();
        var blocked = new HashSet<string>(installed, StringComparer.OrdinalIgnoreCase);
        while (next is not null && blocked.Contains(next)) next = NuVersion.Parse(next).NextPatch();
        var project = opts.Project;
        var packArgs = next is null ? null : new[] { "dotnet", "pack", project, "-c", "Release", $"-p:PackageVersion={next}" };

        if (opts.Json)
        {
            Console.WriteLine(JsonSerializer.Serialize(new
            {
                package = new { pkg.Id, version = pkg.Version.Original, normalizedVersion = pkg.Version.Normalized, pkg.Description, pkg.Dependencies },
                feed,
                suggestion = next is null ? null : new { version = next, versionCheckedAgainstFeed = feed is { Status: not "unknown" }, packArgs }
            }, JsonOptions));
        }
        else
        {
            Console.WriteLine($"Package: {pkg.Id} {pkg.Version.Original}");
            if (pkg.Version.Original != pkg.Version.Normalized) Console.WriteLine($"Normalised version: {pkg.Version.Normalized}");
            Console.WriteLine("Dependencies:");
            if (pkg.Dependencies.Count == 0) Console.WriteLine("  (none declared)");
            foreach (var dep in pkg.Dependencies) Console.WriteLine($"  [{Display(dep.TargetFramework)}] {Display(dep.Id)}  {Display(dep.VersionRange)}");
            if (feed is not null)
            {
                Console.WriteLine($"Feed check: {feed.Status} ({feed.Host})");
                Console.WriteLine($"  {feed.Note}");
            }
            Console.WriteLine(next is null ? "No patch suggestion: version is at the supported numeric limit." : $"Suggested next patch: {next}");
            if (packArgs is not null)
            {
                Console.WriteLine("Pack from source (PowerShell or POSIX shell; replace the sample project path as needed):");
                Console.WriteLine($"  dotnet pack '{project}' -c Release -p:PackageVersion={next}");
                Console.WriteLine("A source project and its dependencies are required. No package was changed or uploaded.");
            }
        }
        return failed ? 3 : 0;
    }

    private static string Display(string text) => new(text.Where(c => !char.IsControl(c)).ToArray());

    private static Options ParseArgs(string[] args)
    {
        string? file = null;
        string project = "path/to/project.csproj";
        Uri? feed = null;
        var json = false;
        for (var i = 0; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--json": json = true; break;
                case "--project":
                    if (++i >= args.Length || string.IsNullOrWhiteSpace(args[i]) || args[i].StartsWith('-') ||
                        args[i].Any(c => char.IsControl(c) || c == '\''))
                        throw new ArgumentException("--project expects a project path without control characters or apostrophes.");
                    project = args[i]; break;
                case "--feed":
                    if (++i >= args.Length || !Uri.TryCreate(args[i], UriKind.Absolute, out feed) || !IsSafeUri(feed))
                        throw new ArgumentException("--feed expects an HTTPS URL without embedded credentials, query, or fragment (HTTP is allowed for localhost tests).");
                    break;
                default:
                    if (args[i].StartsWith('-') || file is not null) throw new ArgumentException($"Unexpected argument: {Display(args[i])}");
                    file = args[i]; break;
            }
        }
        if (string.IsNullOrEmpty(file) || !string.Equals(Path.GetExtension(file), ".nupkg", StringComparison.OrdinalIgnoreCase)) throw new ArgumentException("Supply a local .nupkg file.");
        return new(file, feed, project, json);
    }

    private static bool IsSafeUri(Uri uri) => uri.IsAbsoluteUri && (uri.Scheme == "https" || (uri.Scheme == "http" && uri.IsLoopback)) &&
        string.IsNullOrEmpty(uri.UserInfo) && string.IsNullOrEmpty(uri.Query) && string.IsNullOrEmpty(uri.Fragment);

    private static PackageInfo ReadPackage(string path)
    {
        using var archive = ZipFile.OpenRead(path);
        var manifests = archive.Entries.Where(x => !x.FullName.Contains('/') && !x.FullName.Contains('\\') &&
            x.Name.EndsWith(".nuspec", StringComparison.OrdinalIgnoreCase)).Take(2).ToArray();
        if (manifests.Length != 1 || manifests[0].Length > MaxNuspecBytes) throw new InvalidDataException("Expected one root .nuspec file (at most 2 MiB).");
        using var stream = manifests[0].Open();
        using var reader = XmlReader.Create(stream, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = MaxNuspecBytes });
        var root = XDocument.Load(reader).Root;
        if (root?.Name.LocalName != "package" || root.Elements().FirstOrDefault(n => n.Name.LocalName == "metadata") is not XElement metadata)
            throw new InvalidDataException("The .nuspec does not contain package metadata.");
        var ns = metadata.Name.Namespace;
        var id = metadata.Element(ns + "id")?.Value.Trim() ?? "";
        if (!Regex.IsMatch(id, @"^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}\z")) throw new InvalidDataException("The package ID is missing or invalid.");
        var version = NuVersion.Parse(metadata.Element(ns + "version")?.Value.Trim() ?? "");
        var dependencies = new List<Dependency>();
        if (metadata.Element(ns + "dependencies") is { } deps)
        {
            AddDependencies(deps, "any");
            foreach (var group in deps.Elements(ns + "group")) AddDependencies(group, (string?)group.Attribute("targetFramework") ?? "any");
        }
        return new(id, version, metadata.Element(ns + "description")?.Value.Trim(), dependencies);

        void AddDependencies(XElement parent, string framework)
        {
            foreach (var child in parent.Elements(ns + "dependency"))
                dependencies.Add(new((string?)child.Attribute("id") ?? "(missing ID)", (string?)child.Attribute("version") ?? "(no constraint)", framework));
        }
    }

    private static async Task<IReadOnlyList<string>> ReadFeedVersions(Uri feed, string id)
    {
        using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(15) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("NuGetReleaseDoctor/0.1");
        Uri flatUrl;
        if (feed.AbsolutePath.EndsWith("/index.json", StringComparison.OrdinalIgnoreCase))
        {
            using var index = await GetJson(client, feed, feed, false);
            if (index is null || index.RootElement.ValueKind != JsonValueKind.Object || !index.RootElement.TryGetProperty("resources", out var resources) || resources.ValueKind != JsonValueKind.Array)
                throw new InvalidDataException("The service index did not return a resources array.");
            string? found = null;
            foreach (var resource in resources.EnumerateArray())
            {
                if (resource.ValueKind != JsonValueKind.Object || !resource.TryGetProperty("@type", out var type) ||
                    !resource.TryGetProperty("@id", out var location) || location.ValueKind != JsonValueKind.String) continue;
                if (IsPackageBaseAddress(type)) { found = location.GetString(); break; }
            }
            if (found is null || !Uri.TryCreate(feed, found, out var address) || !IsSafeUri(address))
                throw new InvalidDataException("The NuGet service index did not advertise a valid PackageBaseAddress resource.");
            flatUrl = address;
        }
        else flatUrl = feed;
        var versionEndpoint = new Uri(flatUrl.GetLeftPart(UriPartial.Path).TrimEnd('/') + "/" + Uri.EscapeDataString(id.ToLowerInvariant()) + "/index.json");
        using var versionList = await GetJson(client, versionEndpoint, feed, true);
        if (versionList is null) return [];
        if (versionList.RootElement.ValueKind != JsonValueKind.Object || !versionList.RootElement.TryGetProperty("versions", out var versions) || versions.ValueKind != JsonValueKind.Array)
            throw new InvalidDataException("The feed response does not contain a versions array.");
        return versions.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!).ToArray();
    }

    private static bool IsPackageBaseAddress(JsonElement value) =>
        value.ValueKind == JsonValueKind.String && value.GetString()!.StartsWith("PackageBaseAddress/", StringComparison.Ordinal)
        || value.ValueKind == JsonValueKind.Array && value.EnumerateArray().Any(IsPackageBaseAddress);

    private static async Task<JsonDocument?> GetJson(HttpClient client, Uri uri, Uri trustedAuthority, bool allowNotFound)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, uri);
        var token = Environment.GetEnvironmentVariable("NUGET_DOCTOR_TOKEN");
        if (!string.IsNullOrEmpty(token) && uri.Scheme == "https" &&
            string.Equals(uri.GetLeftPart(UriPartial.Authority), trustedAuthority.GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase))
            request.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(":" + token)));
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, deadline.Token);
        if (allowNotFound && response.StatusCode == HttpStatusCode.NotFound) return null;
        if (!response.IsSuccessStatusCode) throw new HttpRequestException($"Feed returned HTTP {(int)response.StatusCode}.");
        if (response.Content.Headers.ContentLength > MaxFeedBytes) throw new InvalidDataException("Feed response exceeded 4 MiB.");
        using var stream = await response.Content.ReadAsStreamAsync(deadline.Token);
        using var memory = new MemoryStream();
        var buffer = new byte[8192];
        int read;
        while ((read = await stream.ReadAsync(buffer, deadline.Token)) > 0)
        {
            if (memory.Length + read > MaxFeedBytes) throw new InvalidDataException("Feed response exceeded 4 MiB.");
            await memory.WriteAsync(buffer.AsMemory(0, read), deadline.Token);
        }
        memory.Position = 0;
        return await JsonDocument.ParseAsync(memory, cancellationToken: deadline.Token);
    }

    private sealed record Options(string Package, Uri? Feed, string Project, bool Json);
    private sealed record PackageInfo(string Id, NuVersion Version, string? Description, IReadOnlyList<Dependency> Dependencies);
    private sealed record Dependency(string Id, string VersionRange, string TargetFramework);
    private sealed record FeedInfo(string Host, string Status, string Note);

    private sealed record NuVersion(string Original, string Normalized, int Major, int Minor, int Patch)
    {
        public static NuVersion Parse(string value)
        {
            var m = Regex.Match(value, @"^(?<core>[0-9]+(?:\.[0-9]+){0,3})(?<pre>-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?\z");
            if (!m.Success || value.Length > 250) throw new InvalidDataException("The package version is missing or invalid.");
            var core = new int[4];
            var parts = m.Groups["core"].Value.Split('.');
            for (var i = 0; i < parts.Length; i++)
                if (!int.TryParse(parts[i], NumberStyles.None, CultureInfo.InvariantCulture, out core[i]))
                    throw new InvalidDataException("The package version has an unsupported numeric component.");
            var normal = $"{core[0]}.{core[1]}.{core[2]}";
            if (core[3] != 0) normal += $".{core[3]}";
            normal += m.Groups["pre"].Value.ToLowerInvariant();
            return new(value, normal, core[0], core[1], core[2]);
        }
        public string? NextPatch() => Patch == int.MaxValue ? null : $"{Major}.{Minor}.{Patch + 1}";
    }
}

