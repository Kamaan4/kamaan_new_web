using System.Security.Cryptography;
using System.Text;

namespace EmployeeAgent.Services;

/// <summary>DPAPI-protected token file (user scope), analogous to Python keyring storage.</summary>
public static class AgentTokenStore
{
    private static readonly byte[] Entropy = "billing_system_employee_agent_v1"u8.ToArray();

    public static void SaveAgentToken(string token)
    {
        var plain = Encoding.UTF8.GetBytes(token);
        var protectedBytes = ProtectedData.Protect(plain, Entropy, DataProtectionScope.CurrentUser);
        File.WriteAllBytes(AgentPaths.TokenFilePath(), protectedBytes);
    }

    public static string? LoadAgentToken()
    {
        var path = AgentPaths.TokenFilePath();
        if (!File.Exists(path))
            return null;
        try
        {
            var blob = File.ReadAllBytes(path);
            var plain = ProtectedData.Unprotect(blob, Entropy, DataProtectionScope.CurrentUser);
            return Encoding.UTF8.GetString(plain);
        }
        catch
        {
            return null;
        }
    }

    public static void DeleteAgentToken()
    {
        try
        {
            if (File.Exists(AgentPaths.TokenFilePath()))
                File.Delete(AgentPaths.TokenFilePath());
        }
        catch
        {
            /* ignore */
        }
    }
}
