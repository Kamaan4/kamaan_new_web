using System.Text.Json;

namespace EmployeeAgent.Services;

/// <summary>Background loop matching Python sync_service.py.</summary>
public sealed class SyncWorker : IDisposable
{
    private readonly StatsStore _store;
    private readonly OutboxService _outbox;
    private readonly ShiftScheduler _shift;
    private readonly AgentApiClient _api;
    private readonly ScreenshotService _screenshots;
    private CancellationTokenSource? _cts;
    private Task? _task;
    private JsonDocument? _lastConfig;
    private double _lastScreenshotMono;
    private double _lastUploadDuration;

    public SyncWorker(StatsStore store, OutboxService outbox, ShiftScheduler shift, AgentApiClient api, ScreenshotService screenshots)
    {
        _store = store;
        _outbox = outbox;
        _shift = shift;
        _api = api;
        _screenshots = screenshots;
        _lastScreenshotMono = Monotonic.Now;
    }

    public void Start()
    {
        _cts = new CancellationTokenSource();
        var token = _cts.Token;
        _task = Task.Run(() => RunLoopAsync(token), token);
    }

    public void Stop()
    {
        try
        {
            _cts?.Cancel();
        }
        catch { /* */ }
        try
        {
            _task?.Wait(TimeSpan.FromSeconds(5));
        }
        catch { /* */ }
    }

    private static string IsoZNow() => DateTimeOffset.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

    private static string IsoZFromUnix(double unix) =>
        DateTimeOffset.FromUnixTimeSeconds((long)unix).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss") + "Z";

    private async Task RunLoopAsync(CancellationToken outerCt)
    {
        var nextHb = 0.0;
        var nextFlush = 0.0;
        var nextCfg = 0.0;
        while (!outerCt.IsCancellationRequested)
        {
            try
            {
                var agentToken = AgentTokenStore.LoadAgentToken();
                var now = Monotonic.Now;
                if (!string.IsNullOrEmpty(agentToken))
                {
                    if (now >= nextHb)
                    {
                        await _api.PostHeartbeatAsync(
                            agentToken,
                            Environment.MachineName,
                            Environment.OSVersion.Platform.ToString(),
                            AgentSettings.AppVersion,
                            outerCt).ConfigureAwait(false);
                        nextHb = now + AgentSettings.HeartbeatSeconds;
                    }

                    if (now >= nextFlush)
                    {
                        var payload = _store.TakeStatsWindowPayload();
                        if (payload != null)
                        {
                            var started = IsoZFromUnix(payload.SessionStartedAtUnix);
                            var ended = IsoZFromUnix(payload.WindowEndedAtUnix);
                            var ok = await _api.PostStatsWindowAsync(agentToken, payload, started, ended, outerCt).ConfigureAwait(false);
                            if (!ok)
                            {
                                var envelope = new Dictionary<string, object?>
                                {
                                    ["type"] = "stats_window",
                                    ["payload"] = new Dictionary<string, object?>
                                    {
                                        ["mouse_clicks"] = payload.MouseClicks,
                                        ["keystrokes"] = payload.Keystrokes,
                                        ["mouse_clicks_by_button"] = payload.MouseClicksByButton.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
                                        ["focus_time_seconds"] = payload.FocusTimeSeconds.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
                                        ["process_launches"] = payload.ProcessLaunches.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
                                    },
                                    ["startedAt"] = started,
                                    ["endedAt"] = ended,
                                };
                                _outbox.Enqueue("activity", envelope);
                            }
                        }
                        nextFlush = now + AgentSettings.StatsFlushSeconds;
                    }

                    if (now >= nextCfg)
                    {
                        var cfg = await _api.GetAgentConfigAsync(agentToken, outerCt).ConfigureAwait(false);
                        if (cfg != null)
                        {
                            _lastConfig?.Dispose();
                            _lastConfig = cfg;
                            _shift.UpdateFromConfig(cfg, (t, p) =>
                            {
                                var iso = IsoZNow();
                                _outbox.Enqueue("activity", new Dictionary<string, object?>
                                {
                                    ["type"] = t,
                                    ["payload"] = p,
                                    ["startedAt"] = iso,
                                    ["endedAt"] = iso,
                                });
                            });
                        }
                        nextCfg = now + 300.0;
                    }

                    await MaybeScreenshotAsync(agentToken, now, outerCt).ConfigureAwait(false);
                    await FlushOutboxAsync(agentToken, outerCt).ConfigureAwait(false);
                }
            }
            catch (OperationCanceledException) when (outerCt.IsCancellationRequested)
            {
                break;
            }
            catch
            {
                /* one lap failed */
            }

            try
            {
                await Task.Delay(1000, outerCt).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    private async Task MaybeScreenshotAsync(string token, double now, CancellationToken ct)
    {
        var intervalMin = 10.0;
        if (_lastConfig != null && _lastConfig.RootElement.TryGetProperty("screenshotIntervalMinutes", out var el) &&
            el.ValueKind == JsonValueKind.Number && el.TryGetDouble(out var v))
            intervalMin = v;

        if (AgentSettings.EcoMode)
            intervalMin *= 1.5;
        if (_lastUploadDuration > 45)
            intervalMin *= 1.25;

        var intervalS = Math.Max(60.0, intervalMin * 60.0);
        if (now - _lastScreenshotMono < intervalS)
            return;
        if (!_shift.InShift)
            return;

        try
        {
            var t0 = Monotonic.Now;
            var (jpeg, w, h) = _screenshots.CapturePrimaryJpeg();
            var cap = IsoZNow();
            var ok = await _api.PostScreenshotAsync(token, jpeg, cap, w, h, ct).ConfigureAwait(false);
            _lastUploadDuration = Monotonic.Now - t0;
            if (ok)
                _lastScreenshotMono = now;
        }
        catch
        {
            /* skip cycle */
        }
    }

    private async Task FlushOutboxAsync(string token, CancellationToken ct)
    {
        foreach (var (id, kind, body) in _outbox.PeekBatch(25))
        {
            try
            {
                if (kind == "activity")
                {
                    var ok = await _api.PostActivityRawJsonAsync(token, body, ct).ConfigureAwait(false);
                    if (ok)
                        _outbox.Delete(id);
                    else
                        _outbox.MarkFail(id, "post_activity failed");
                }
                else
                {
                    _outbox.Delete(id);
                }
            }
            catch (Exception ex)
            {
                _outbox.MarkFail(id, ex.Message);
            }
        }
    }

    public void Dispose()
    {
        Stop();
        _lastConfig?.Dispose();
        _cts?.Dispose();
    }
}

internal static class Monotonic
{
    private static readonly long Start = System.Diagnostics.Stopwatch.GetTimestamp();
    private static readonly double Freq = System.Diagnostics.Stopwatch.Frequency;
    public static double Now => (System.Diagnostics.Stopwatch.GetTimestamp() - Start) / Freq;
}
