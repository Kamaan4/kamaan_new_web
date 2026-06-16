using System.Windows;
using EmployeeAgent.Services;

namespace EmployeeAgent;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
        Loaded += (_, _) =>
        {
            if (System.Windows.Application.Current is App app)
                app.InstallInputHooks();
            RefreshStatus();
        };
    }

    private void RefreshStatus()
    {
        ApiUrlText.Text = AgentSettings.ApiBaseUrl;
        var tok = AgentTokenStore.LoadAgentToken();
        var registered = !string.IsNullOrEmpty(tok);
        TokenStatus.Text = string.IsNullOrEmpty(tok)
            ? "Status: not registered (no agent token)"
            : "Status: registered — syncing in background";
        AttendancePanel.Visibility = registered ? Visibility.Visible : Visibility.Collapsed;
        RegistrationFieldsPanel.Visibility = registered ? Visibility.Collapsed : Visibility.Visible;
        RegistrationButtonsPanel.Visibility = registered ? Visibility.Collapsed : Visibility.Visible;
        Message.Text = "";
    }

    private async void RegisterPassword_Click(object sender, RoutedEventArgs e)
    {
        Message.Text = "";
        var code = PairingCode.Text.Trim();
        var email = Email.Text.Trim();
        var password = Password.Password;
        if (code.Length < 4)
        {
            Message.Text = "Enter the pairing code from your admin.";
            return;
        }
        if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
        {
            Message.Text = "Enter email and password for your company user.";
            return;
        }
        try
        {
            var dev = AgentPaths.GetOrCreateDeviceId();
            var token = await AgentRuntime.Api.PostRegisterPasswordAsync(
                email,
                password,
                code,
                dev,
                Environment.MachineName,
                Environment.OSVersion.Platform.ToString(),
                AgentSettings.AppVersion).ConfigureAwait(true);
            AgentTokenStore.SaveAgentToken(token);
            Message.Text = "Connected. Activity will sync to EMS.";
            RefreshStatus();
        }
        catch (Exception ex)
        {
            Message.Text = ex.Message;
        }
    }

    private async void RegisterGoogle_Click(object sender, RoutedEventArgs e)
    {
        Message.Text = "";
        var code = PairingCode.Text.Trim();
        if (code.Length < 4)
        {
            Message.Text = "Enter a valid pairing code.";
            return;
        }
        try
        {
            Message.Text = "Opening browser for Google sign-in…";
            var idTok = await GoogleDesktopAuth.ObtainGoogleIdTokenAsync().ConfigureAwait(true);
            var dev = AgentPaths.GetOrCreateDeviceId();
            var token = await AgentRuntime.Api.PostRegisterGoogleAsync(
                idTok,
                code,
                dev,
                Environment.MachineName,
                Environment.OSVersion.Platform.ToString(),
                AgentSettings.AppVersion).ConfigureAwait(true);
            AgentTokenStore.SaveAgentToken(token);
            Message.Text = "Registered with Google.";
            RefreshStatus();
        }
        catch (Exception ex)
        {
            Message.Text = ex.Message;
        }
    }

    private async void RegisterLegacy_Click(object sender, RoutedEventArgs e)
    {
        Message.Text = "";
        var code = PairingCode.Text.Trim();
        if (code.Length < 4)
        {
            Message.Text = "Enter a valid pairing code.";
            return;
        }
        try
        {
            var dev = AgentPaths.GetOrCreateDeviceId();
            var token = await AgentRuntime.Api.PostPairLegacyAsync(
                code,
                dev,
                Environment.MachineName,
                Environment.OSVersion.Platform.ToString(),
                AgentSettings.AppVersion).ConfigureAwait(true);
            AgentTokenStore.SaveAgentToken(token);
            Message.Text = "Paired (legacy).";
            RefreshStatus();
        }
        catch (Exception ex)
        {
            Message.Text = ex.Message;
        }
    }

    private void ClearToken_Click(object sender, RoutedEventArgs e)
    {
        AgentTokenStore.DeleteAgentToken();
        Message.Text = "Token removed.";
        RefreshStatus();
    }

    private async Task SendAttendanceAsync(bool inShift)
    {
        Message.Text = "";
        var token = AgentTokenStore.LoadAgentToken();
        if (string.IsNullOrEmpty(token))
        {
            Message.Text = "Register the device first.";
            RefreshStatus();
            return;
        }

        var nowIso = DateTimeOffset.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        try
        {
            var res = await AgentRuntime.Api.PostShiftStateAsync(token, inShift, nowIso).ConfigureAwait(true);
            Message.Text = res.Ok
                ? (inShift ? "Checked in successfully." : "Checked out successfully.")
                : (res.Message ?? "Attendance update failed. Please try again.");
        }
        catch (Exception ex)
        {
            Message.Text = ex.Message;
        }
    }

    private async void CheckIn_Click(object sender, RoutedEventArgs e)
    {
        await SendAttendanceAsync(true);
    }

    private async void CheckOut_Click(object sender, RoutedEventArgs e)
    {
        await SendAttendanceAsync(false);
    }
}
