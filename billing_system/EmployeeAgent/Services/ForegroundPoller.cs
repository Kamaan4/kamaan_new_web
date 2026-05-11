using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Text;

namespace EmployeeAgent.Services;

public sealed record ForegroundSnapshot(int Pid, string Name, string Exe, string Title);

[SupportedOSPlatform("windows")]
public sealed class ForegroundPoller : IDisposable
{
    private readonly StatsStore _store;
    private readonly CancellationTokenSource _cts = new();
    private Task? _task;

    public ForegroundPoller(StatsStore store) => _store = store;

    public void Start()
    {
        var token = _cts.Token;
        _task = Task.Run(() => RunAsync(token), token);
    }

    private async Task RunAsync(CancellationToken ct)
    {
        string? lastKey = null;
        var lastMono = Monotonic.Now;
        try
        {
            while (!ct.IsCancellationRequested)
            {
                await Task.Delay(TimeSpan.FromSeconds(AgentSettings.FocusPollSeconds), ct).ConfigureAwait(false);
                var now = Monotonic.Now;
                var snap = ForegroundWin32.TryGetSnapshot();
                if (snap == null)
                    continue;
                var currentKey = AppKey(snap);

                if (lastKey != null)
                    _store.AddFocusTime(lastKey, now - lastMono);

                _store.SetCurrentFocus(new Dictionary<string, object?>
                {
                    ["pid"] = snap.Pid,
                    ["name"] = snap.Name,
                    ["exe"] = snap.Exe,
                    ["title"] = snap.Title,
                });
                lastKey = currentKey;
                lastMono = now;
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            /* shutdown */
        }
        finally
        {
            if (lastKey != null)
                _store.AddFocusTime(lastKey, Monotonic.Now - lastMono);
        }
    }

    private static string AppKey(ForegroundSnapshot m)
    {
        var exe = (m.Exe ?? "").Trim();
        return !string.IsNullOrEmpty(exe) ? exe : m.Name ?? "unknown";
    }

    public void Dispose()
    {
        try { _cts.Cancel(); } catch { /* */ }
        try { _task?.Wait(TimeSpan.FromSeconds(3)); } catch { /* */ }
        _cts.Dispose();
    }
}

internal static class ForegroundWin32
{
    public static ForegroundSnapshot? TryGetSnapshot()
    {
        var hwnd = GetForegroundWindow();
        if (hwnd == nint.Zero)
            return null;
        _ = GetWindowThreadProcessId(hwnd, out var pid);
        if (pid == 0) return null;

        var titleLen = GetWindowTextLength(hwnd);
        string title = "";
        if (titleLen > 0)
        {
            var sb = new StringBuilder(titleLen + 1);
            _ = GetWindowText(hwnd, sb, sb.Capacity);
            title = sb.ToString();
        }

        try
        {
            using var p = Process.GetProcessById((int)pid);
            var name = p.ProcessName;
            string exe = "";
            try { exe = p.MainModule?.FileName ?? ""; } catch { /* */ }
            return new ForegroundSnapshot((int)pid, name, exe, title);
        }
        catch
        {
            return new ForegroundSnapshot((int)pid, $"pid:{pid}", "", title);
        }
    }

    [DllImport("user32.dll")]
    private static extern nint GetForegroundWindow();

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint GetWindowThreadProcessId(nint hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLength(nint hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(nint hWnd, StringBuilder lpString, int nMaxCount);
}
