using System.Text.Json;

namespace EmployeeAgent.Services;

/// <summary>Matches Python shift_scheduler.py — compares UTC now to config shift windows.</summary>
public sealed class ShiftScheduler
{
    private readonly object _lock = new();
    private bool _inShift;

    public bool InShift
    {
        get
        {
            lock (_lock) return _inShift;
        }
    }

    public void UpdateFromConfig(JsonDocument? cfgDoc, Action<string, Dictionary<string, object?>> onTransition)
    {
        var root = cfgDoc?.RootElement ?? default;
        var shifts = root.ValueKind == JsonValueKind.Object &&
                     root.TryGetProperty("shifts", out var s) &&
                     s.ValueKind == JsonValueKind.Array
            ? s
            : default;

        var now = DateTimeOffset.UtcNow;
        var inShift = false;

        if (shifts.ValueKind == JsonValueKind.Array && shifts.GetArrayLength() > 0)
        {
            foreach (var el in shifts.EnumerateArray())
            {
                if (el.ValueKind != JsonValueKind.Object) continue;
                if (!el.TryGetProperty("startsAt", out var startsEl) || !el.TryGetProperty("endsAt", out var endsEl))
                    continue;
                var startsStr = startsEl.GetString();
                var endsStr = endsEl.GetString();
                if (string.IsNullOrEmpty(startsStr) || string.IsNullOrEmpty(endsStr)) continue;
                try
                {
                    var start = DateTimeOffset.Parse(startsStr.Replace("Z", "+00:00"));
                    var end = DateTimeOffset.Parse(endsStr.Replace("Z", "+00:00"));
                    if (start <= now && now <= end)
                    {
                        inShift = true;
                        break;
                    }
                }
                catch
                {
                    /* skip bad row */
                }
            }
        }

        bool prev;
        lock (_lock)
        {
            prev = _inShift;
            _inShift = inShift;
        }

        if (prev == inShift) return;

        var payload = new Dictionary<string, object?>
        {
            ["in_shift"] = inShift,
            ["checked_at"] = now.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
        };
        try
        {
            onTransition("shift_state", payload);
        }
        catch
        {
            /* ignore */
        }
    }
}
