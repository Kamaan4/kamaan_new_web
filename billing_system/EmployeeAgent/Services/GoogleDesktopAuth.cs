using Google.Apis.Auth.OAuth2;

namespace EmployeeAgent.Services;

public static class GoogleDesktopAuth
{
    public static string? ResolveClientSecretsPath()
    {
        var env = (Environment.GetEnvironmentVariable("BILLING_AGENT_GOOGLE_CLIENT_JSON") ?? "").Trim();
        if (!string.IsNullOrEmpty(env) && File.Exists(env))
            return env;
        var baseDir = AppContext.BaseDirectory;
        var cand = Path.Combine(baseDir, "google_client_secret.json");
        return File.Exists(cand) ? cand : null;
    }

    public static async Task<string> ObtainGoogleIdTokenAsync(CancellationToken ct = default)
    {
        var path = ResolveClientSecretsPath();
        if (string.IsNullOrEmpty(path))
            throw new FileNotFoundException(
                "Google OAuth client JSON not found. Set BILLING_AGENT_GOOGLE_CLIENT_JSON or place google_client_secret.json next to the executable.");

        await using var stream = File.OpenRead(path);
        var secrets = await Task.Run(() => GoogleClientSecrets.FromStream(stream), ct).ConfigureAwait(false);
        var cred = await GoogleWebAuthorizationBroker.AuthorizeAsync(
                secrets.Secrets,
                new[]
                {
                    "openid",
                    "https://www.googleapis.com/auth/userinfo.email",
                    "https://www.googleapis.com/auth/userinfo.profile",
                },
                "user",
                ct)
            .ConfigureAwait(false);
        if (cred.Token.IsStale && !string.IsNullOrEmpty(cred.Token.RefreshToken))
            await cred.RefreshTokenAsync(ct).ConfigureAwait(false);
        var id = cred.Token.IdToken;
        if (string.IsNullOrEmpty(id))
            throw new InvalidOperationException("Google did not return an ID token (check OAuth scopes and Desktop client type).");
        return id;
    }
}
