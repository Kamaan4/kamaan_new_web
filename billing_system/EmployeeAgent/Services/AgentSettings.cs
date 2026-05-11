namespace EmployeeAgent.Services;

/// <summary>Parity with Python application/config.py defaults.</summary>
public static class AgentSettings
{
    public const string AppVersion = "1.0.0-net";

    public static string ApiBaseUrl
    {
        get
        {
            var env = (Environment.GetEnvironmentVariable("BILLING_AGENT_API_BASE_URL") ?? "").Trim();
            if (!string.IsNullOrEmpty(env))
                return env.TrimEnd('/');
            return "http://127.0.0.1:4000/api";
        }
    }

    public static bool AllowInsecureHttp
    {
        get
        {
            var f = (Environment.GetEnvironmentVariable("BILLING_AGENT_ALLOW_HTTP") ?? "").Trim().ToLowerInvariant();
            return f is not ("0" or "false" or "no" or "off");
        }
    }

    public static bool EcoMode =>
        (Environment.GetEnvironmentVariable("BILLING_AGENT_ECO") ?? "").Trim() is "1" or "true" or "yes";

    public static double HeartbeatSeconds => EcoMode ? 180.0 : 120.0;

    /// <summary>How often we upload one aggregated stats_window (per PC). Hourly avoids 2‑minute log spam.</summary>
    public static double StatsFlushSeconds => EcoMode ? 5400.0 : 3600.0;

    public static double FocusPollSeconds => EcoMode ? 1.0 : 0.5;

    public static double ProcessPollSeconds => EcoMode ? 3.0 : 2.0;
}
