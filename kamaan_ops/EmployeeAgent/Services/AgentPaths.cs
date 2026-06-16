using System.IO;

namespace EmployeeAgent.Services;

public static class AgentPaths
{
    public static string DataDir()
    {
        var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrEmpty(baseDir))
            baseDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        var dir = Path.Combine(baseDir, "BillingSystemAgent");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public static string DeviceIdFile() => Path.Combine(DataDir(), "device_id.txt");

    public static string OutboxDbPath() => Path.Combine(DataDir(), "outbox.sqlite3");

    public static string TokenFilePath() => Path.Combine(DataDir(), "agent_token.dpapi");

    public static string GetOrCreateDeviceId()
    {
        var path = DeviceIdFile();
        if (File.Exists(path))
        {
            var existing = File.ReadAllText(path).Trim();
            if (!string.IsNullOrEmpty(existing))
                return existing;
        }
        var id = Guid.NewGuid().ToString();
        File.WriteAllText(path, id);
        return id;
    }
}
