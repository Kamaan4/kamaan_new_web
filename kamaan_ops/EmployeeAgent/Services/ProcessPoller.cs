using System.Diagnostics;

namespace EmployeeAgent.Services;

public sealed class ProcessPoller : IDisposable
{
    private readonly StatsStore _store;
    private readonly CancellationTokenSource _cts = new();
    private Task? _task;

    public ProcessPoller(StatsStore store) => _store = store;

    public void Start()
    {
        var token = _cts.Token;
        _task = Task.Run(() => RunAsync(token), token);
    }

    private async Task RunAsync(CancellationToken ct)
    {
        HashSet<int> previous = new();
        try
        {
            previous = new HashSet<int>(Process.GetProcesses().Select(p => p.Id));
        }
        catch { /* */ }

        while (!ct.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(TimeSpan.FromSeconds(AgentSettings.ProcessPollSeconds), ct).ConfigureAwait(false);
                var current = new HashSet<int>(Process.GetProcesses().Select(p => p.Id));
                foreach (var pid in current)
                {
                    if (previous.Contains(pid)) continue;
                    try
                    {
                        using var proc = Process.GetProcessById(pid);
                        var name = proc.ProcessName;
                        string label;
                        try
                        {
                            var exe = proc.MainModule?.FileName;
                            label = !string.IsNullOrEmpty(exe) ? $"{name} ({exe})" : name;
                        }
                        catch
                        {
                            label = name;
                        }
                        _store.AddProcessLaunch(label);
                    }
                    catch
                    {
                        /* gone */
                    }
                }
                previous = current;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                break;
            }
            catch
            {
                /* */
            }
        }
    }

    public void Dispose()
    {
        try { _cts.Cancel(); } catch { /* */ }
        try { _task?.Wait(TimeSpan.FromSeconds(2)); } catch { /* */ }
        _cts.Dispose();
    }
}
