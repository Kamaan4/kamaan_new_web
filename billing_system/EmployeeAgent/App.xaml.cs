using System.Windows;
using EmployeeAgent.Services;

namespace EmployeeAgent;

public partial class App : System.Windows.Application
{
    private InputHooks? _hooks;
    private ForegroundPoller? _foreground;
    private ProcessPoller? _processes;
    private AgentApiClient? _api;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        _api = new AgentApiClient();
        AgentRuntime.Api = _api;
        AgentRuntime.Outbox = new OutboxService(AgentPaths.OutboxDbPath());
        AgentRuntime.Shift = new ShiftScheduler();
        AgentRuntime.Screenshots = new ScreenshotService();
        AgentRuntime.Sync = new SyncWorker(AgentRuntime.Stats, AgentRuntime.Outbox, AgentRuntime.Shift, _api, AgentRuntime.Screenshots);
        AgentRuntime.Sync.Start();

        _foreground = new ForegroundPoller(AgentRuntime.Stats);
        _foreground.Start();
        _processes = new ProcessPoller(AgentRuntime.Stats);
        _processes.Start();
    }

    internal void InstallInputHooks()
    {
        if (_hooks != null) return;
        _hooks = new InputHooks(AgentRuntime.Stats);
        _hooks.Install();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _hooks?.Dispose();
        _foreground?.Dispose();
        _processes?.Dispose();
        AgentRuntime.Sync?.Dispose();
        _api?.Dispose();
        base.OnExit(e);
    }
}

internal static class AgentRuntime
{
    public static StatsStore Stats { get; } = new();
    public static OutboxService Outbox { get; set; } = null!;
    public static ShiftScheduler Shift { get; set; } = null!;
    public static ScreenshotService Screenshots { get; set; } = null!;
    public static SyncWorker Sync { get; set; } = null!;
    public static AgentApiClient Api { get; set; } = null!;
}
