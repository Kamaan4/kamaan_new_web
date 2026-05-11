using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace EmployeeAgent.Services;

public sealed class AgentApiClient : IDisposable
{
    private static readonly JsonSerializerOptions JsonWrite = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly HttpClient _http;

    public AgentApiClient()
    {
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(120) };
    }

    private string Base()
    {
        var raw = AgentSettings.ApiBaseUrl.Trim().TrimEnd('/');
        if (string.IsNullOrEmpty(raw))
            throw new InvalidOperationException("API base URL is not set.");
        if (!AgentSettings.AllowInsecureHttp && !raw.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("API must use https unless BILLING_AGENT_ALLOW_HTTP allows dev.");
        return raw;
    }

    public async Task<string> PostPairLegacyAsync(
        string code,
        string deviceId,
        string? machineName,
        string? platformName,
        string? appVersion,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["code"] = code.Trim().ToUpperInvariant(),
            ["deviceId"] = deviceId,
            ["machineName"] = machineName,
            ["platform"] = platformName,
            ["appVersion"] = appVersion,
        };
        var r = await PostJsonAsync($"{Base()}/agent/pair", body, null, ct).ConfigureAwait(false);
        r.EnsureSuccessStatusCode();
        await using var stream = await r.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct).ConfigureAwait(false);
        return doc.RootElement.GetProperty("token").GetString()
               ?? throw new InvalidOperationException("Missing token in response.");
    }

    public async Task<string> PostRegisterPasswordAsync(
        string email,
        string password,
        string code,
        string deviceId,
        string? machineName,
        string? platformName,
        string? appVersion,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["email"] = email.Trim(),
            ["password"] = password,
            ["code"] = code.Trim().ToUpperInvariant(),
            ["deviceId"] = deviceId,
            ["machineName"] = machineName,
            ["platform"] = platformName,
            ["appVersion"] = appVersion,
        };
        var r = await PostJsonAsync($"{Base()}/agent/register-password", body, null, ct).ConfigureAwait(false);
        r.EnsureSuccessStatusCode();
        await using var stream = await r.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct).ConfigureAwait(false);
        return doc.RootElement.GetProperty("token").GetString()
               ?? throw new InvalidOperationException("Missing token in response.");
    }

    public async Task<string> PostRegisterGoogleAsync(
        string idToken,
        string code,
        string deviceId,
        string? machineName,
        string? platformName,
        string? appVersion,
        CancellationToken ct = default)
    {
        var body = new Dictionary<string, object?>
        {
            ["idToken"] = idToken,
            ["code"] = code.Trim().ToUpperInvariant(),
            ["deviceId"] = deviceId,
            ["machineName"] = machineName,
            ["platform"] = platformName,
            ["appVersion"] = appVersion,
        };
        var r = await PostJsonAsync($"{Base()}/agent/register", body, null, ct).ConfigureAwait(false);
        r.EnsureSuccessStatusCode();
        await using var stream = await r.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct).ConfigureAwait(false);
        return doc.RootElement.GetProperty("token").GetString()
               ?? throw new InvalidOperationException("Missing token in response.");
    }

    public async Task<bool> PostHeartbeatAsync(string token, string? machineName, string? platformName, string? appVersion, CancellationToken ct = default)
    {
        try
        {
            var body = new Dictionary<string, object?>
            {
                ["machineName"] = machineName,
                ["platform"] = platformName,
                ["appVersion"] = appVersion,
            };
            var r = await PostJsonAsync($"{Base()}/agent/heartbeat", body, token, ct).ConfigureAwait(false);
            r.EnsureSuccessStatusCode();
            return true;
        }
        catch
        {
            return false;
        }
    }

    public async Task<bool> PostActivityAsync(string token, string activityType, Dictionary<string, object?>? payload, string? startedAt, string? endedAt, CancellationToken ct = default)
    {
        try
        {
            var body = new Dictionary<string, object?> { ["type"] = activityType };
            if (payload != null) body["payload"] = payload;
            if (!string.IsNullOrEmpty(startedAt)) body["startedAt"] = startedAt;
            if (!string.IsNullOrEmpty(endedAt)) body["endedAt"] = endedAt;
            var r = await PostJsonAsync($"{Base()}/agent/activity", body, token, ct).ConfigureAwait(false);
            r.EnsureSuccessStatusCode();
            return true;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Posts manual/auto shift_state and returns server message on rejection (e.g. holiday block).</summary>
    public async Task<(bool Ok, string? Message)> PostShiftStateAsync(
        string token,
        bool inShift,
        string checkedAtIso,
        string source = "manual_attendance_button",
        CancellationToken ct = default)
    {
        try
        {
            var payload = new Dictionary<string, object?>
            {
                ["in_shift"] = inShift,
                ["checked_at"] = checkedAtIso,
                ["source"] = source,
            };
            var body = new Dictionary<string, object?>
            {
                ["type"] = "shift_state",
                ["payload"] = payload,
                ["startedAt"] = checkedAtIso,
                ["endedAt"] = checkedAtIso,
            };
            var r = await PostJsonAsync($"{Base()}/agent/activity", body, token, ct).ConfigureAwait(false);
            if (r.IsSuccessStatusCode) return (true, null);

            var msg = await TryReadErrorMessageAsync(r, ct).ConfigureAwait(false);
            return (false, msg ?? "Attendance update failed. Please try again.");
        }
        catch
        {
            return (false, "Attendance update failed. Please try again.");
        }
    }

    public async Task<bool> PostStatsWindowAsync(string token, StatsWindowPayload p, string startedIso, string endedIso, CancellationToken ct = default)
    {
        var payloadObj = new Dictionary<string, object?>
        {
            ["mouse_clicks"] = p.MouseClicks,
            ["keystrokes"] = p.Keystrokes,
            ["mouse_clicks_by_button"] = p.MouseClicksByButton.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
            ["focus_time_seconds"] = p.FocusTimeSeconds.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
            ["process_launches"] = p.ProcessLaunches.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
        };
        return await PostActivityAsync(token, "stats_window", payloadObj, startedIso, endedIso, ct).ConfigureAwait(false);
    }

    /// <summary>Replay outbox row body (already full JSON for POST /agent/activity).</summary>
    public async Task<bool> PostActivityRawJsonAsync(string token, string jsonBody, CancellationToken ct = default)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, $"{Base()}/agent/activity")
            {
                Content = new StringContent(jsonBody, Encoding.UTF8, "application/json"),
            };
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var r = await _http.SendAsync(req, ct).ConfigureAwait(false);
            r.EnsureSuccessStatusCode();
            return true;
        }
        catch
        {
            return false;
        }
    }

    public async Task<JsonDocument?> GetAgentConfigAsync(string token, CancellationToken ct = default)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{Base()}/agent/config");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var r = await _http.SendAsync(req, ct).ConfigureAwait(false);
            r.EnsureSuccessStatusCode();
            await using var stream = await r.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
            return await JsonDocument.ParseAsync(stream, cancellationToken: ct).ConfigureAwait(false);
        }
        catch
        {
            return null;
        }
    }

    public async Task<bool> PostScreenshotAsync(string token, byte[] jpeg, string capturedAtIso, int width, int height, CancellationToken ct = default)
    {
        try
        {
            using var content = new MultipartFormDataContent();
            content.Add(new ByteArrayContent(jpeg), "file", "shot.jpg");
            content.Add(new StringContent(capturedAtIso), "capturedAt");
            content.Add(new StringContent(width.ToString()), "width");
            content.Add(new StringContent(height.ToString()), "height");
            using var req = new HttpRequestMessage(HttpMethod.Post, $"{Base()}/agent/screenshot") { Content = content };
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var r = await _http.SendAsync(req, ct).ConfigureAwait(false);
            r.EnsureSuccessStatusCode();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private async Task<HttpResponseMessage> PostJsonAsync(string url, Dictionary<string, object?> body, string? bearer, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(body, JsonWrite);
        using var req = new HttpRequestMessage(HttpMethod.Post, url)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
        if (!string.IsNullOrEmpty(bearer))
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        return await _http.SendAsync(req, ct).ConfigureAwait(false);
    }

    private static async Task<string?> TryReadErrorMessageAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            var text = await response.Content.ReadAsStringAsync(ct).ConfigureAwait(false);
            if (string.IsNullOrWhiteSpace(text)) return null;
            using var doc = JsonDocument.Parse(text);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty("message", out var msgEl))
            {
                var msg = msgEl.GetString();
                return string.IsNullOrWhiteSpace(msg) ? null : msg.Trim();
            }
            return null;
        }
        catch
        {
            return null;
        }
    }

    public void Dispose() => _http.Dispose();
}
