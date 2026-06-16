namespace EmployeeAgent.Services;

/// <summary>Thread-safe counters matching Python stats_store.py shape.</summary>
public sealed class StatsStore
{
    private readonly object _lock = new();
    /// <summary>UTC unix seconds at start of the current upload window (reset after each flush).</summary>
    private double _windowStartedAtUnix = UnixNow();

    public int MouseClicksTotal { get; private set; }
    public int KeystrokesTotal { get; private set; }
    public Dictionary<string, int> MouseClicksByButton { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, int> ProcessLaunches { get; } = new(StringComparer.Ordinal);
    public Dictionary<string, double> FocusTimeSeconds { get; } = new(StringComparer.Ordinal);

    private Dictionary<string, object?>? _currentFocus;

    private int _baseMouse;
    private int _baseKeys;
    private readonly Dictionary<string, double> _baseFocus = new(StringComparer.Ordinal);
    private readonly Dictionary<string, int> _baseClicksByBtn = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, int> _baseProc = new(StringComparer.Ordinal);

    private static double UnixNow() => DateTimeOffset.UtcNow.ToUnixTimeSeconds();

    public void AddClick(string buttonName)
    {
        lock (_lock)
        {
            MouseClicksTotal++;
            MouseClicksByButton.TryGetValue(buttonName, out var n);
            MouseClicksByButton[buttonName] = n + 1;
        }
    }

    public void AddKeystroke()
    {
        lock (_lock)
        {
            KeystrokesTotal++;
        }
    }

    public void AddProcessLaunch(string displayName)
    {
        lock (_lock)
        {
            ProcessLaunches.TryGetValue(displayName, out var n);
            ProcessLaunches[displayName] = n + 1;
        }
    }

    public void AddFocusTime(string appKey, double seconds)
    {
        if (seconds <= 0) return;
        lock (_lock)
        {
            FocusTimeSeconds.TryGetValue(appKey, out var v);
            FocusTimeSeconds[appKey] = v + seconds;
        }
    }

    public void SetCurrentFocus(Dictionary<string, object?> meta)
    {
        lock (_lock)
        {
            _currentFocus = meta;
        }
    }

    /// <summary>Delta payload for stats_window or null if nothing changed.</summary>
    public StatsWindowPayload? TakeStatsWindowPayload()
    {
        lock (_lock)
        {
            var dm = MouseClicksTotal - _baseMouse;
            var dk = KeystrokesTotal - _baseKeys;

            var focusDelta = new Dictionary<string, double>();
            foreach (var kv in FocusTimeSeconds)
            {
                _baseFocus.TryGetValue(kv.Key, out var b);
                if (kv.Value > b)
                    focusDelta[kv.Key] = Math.Round(kv.Value - b, 3);
            }

            var btnDelta = new Dictionary<string, int>();
            foreach (var kv in MouseClicksByButton)
            {
                _baseClicksByBtn.TryGetValue(kv.Key, out var b);
                var d = kv.Value - b;
                if (d != 0)
                    btnDelta[kv.Key] = d;
            }

            var procDelta = new Dictionary<string, int>();
            foreach (var kv in ProcessLaunches)
            {
                _baseProc.TryGetValue(kv.Key, out var b);
                var d = kv.Value - b;
                if (d != 0)
                    procDelta[kv.Key] = d;
            }

            if (dm == 0 && dk == 0 && focusDelta.Count == 0 && btnDelta.Count == 0 && procDelta.Count == 0)
                return null;

            var started = _windowStartedAtUnix;
            var ended = UnixNow();
            _windowStartedAtUnix = ended;

            _baseMouse = MouseClicksTotal;
            _baseKeys = KeystrokesTotal;
            _baseFocus.Clear();
            foreach (var kv in FocusTimeSeconds)
                _baseFocus[kv.Key] = kv.Value;
            _baseClicksByBtn.Clear();
            foreach (var kv in MouseClicksByButton)
                _baseClicksByBtn[kv.Key] = kv.Value;
            _baseProc.Clear();
            foreach (var kv in ProcessLaunches)
                _baseProc[kv.Key] = kv.Value;

            return new StatsWindowPayload
            {
                MouseClicks = dm,
                Keystrokes = dk,
                MouseClicksByButton = btnDelta,
                FocusTimeSeconds = focusDelta,
                ProcessLaunches = procDelta,
                SessionStartedAtUnix = started,
                WindowEndedAtUnix = ended,
            };
        }
    }
}

public sealed class StatsWindowPayload
{
    public int MouseClicks { get; init; }
    public int Keystrokes { get; init; }
    public Dictionary<string, int> MouseClicksByButton { get; init; } = new();
    public Dictionary<string, double> FocusTimeSeconds { get; init; } = new();
    public Dictionary<string, int> ProcessLaunches { get; init; } = new();
    public double SessionStartedAtUnix { get; init; }
    public double WindowEndedAtUnix { get; init; }
}
