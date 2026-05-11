using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;

namespace EmployeeAgent.Services;

[SupportedOSPlatform("windows")]
public sealed class InputHooks : IDisposable
{
    private const int WhMouseLl = 14;
    private const int WhKeyboardLl = 13;
    private const int WmLbuttondown = 0x0201;
    private const int WmRbuttondown = 0x0204;
    private const int WmMbuttondown = 0x0207;
    private const int WmXbuttondown = 0x020B;
    private const int WmKeydown = 0x0100;
    private const int WmSyskeydown = 0x0104;

    private readonly StatsStore _store;
    private nint _mouseHook;
    private nint _kbHook;
    private HookProc? _mouseProc;
    private HookProc? _kbProc;

    public InputHooks(StatsStore store) => _store = store;

    public void Install()
    {
        _mouseProc = MouseHookCallback;
        _kbProc = KeyboardHookCallback;
        using var cur = Process.GetCurrentProcess();
        var modName = cur.MainModule?.ModuleName;
        var hMod = string.IsNullOrEmpty(modName) ? nint.Zero : GetModuleHandle(modName);
        _mouseHook = SetWindowsHookEx(WhMouseLl, _mouseProc, hMod, 0);
        _kbHook = SetWindowsHookEx(WhKeyboardLl, _kbProc, hMod, 0);
        if (_mouseHook == nint.Zero || _kbHook == nint.Zero)
            throw new InvalidOperationException("Failed to install input hooks (may require admin or blocked by policy).");
    }

    private nint MouseHookCallback(int nCode, nint wParam, nint lParam)
    {
        if (nCode >= 0)
        {
            var msg = (int)wParam;
            if (msg is WmLbuttondown or WmRbuttondown or WmMbuttondown or WmXbuttondown)
            {
                var btn = msg switch
                {
                    WmLbuttondown => "left",
                    WmRbuttondown => "right",
                    WmMbuttondown => "middle",
                    _ => "x",
                };
                try { _store.AddClick(btn); } catch { /* */ }
            }
        }
        return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
    }

    private nint KeyboardHookCallback(int nCode, nint wParam, nint lParam)
    {
        if (nCode >= 0)
        {
            var msg = (int)wParam;
            if (msg is WmKeydown or WmSyskeydown)
            {
                try { _store.AddKeystroke(); } catch { /* */ }
            }
        }
        return CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    public void Dispose()
    {
        if (_mouseHook != nint.Zero)
        {
            UnhookWindowsHookEx(_mouseHook);
            _mouseHook = nint.Zero;
        }
        if (_kbHook != nint.Zero)
        {
            UnhookWindowsHookEx(_kbHook);
            _kbHook = nint.Zero;
        }
        GC.SuppressFinalize(this);
    }

    private delegate nint HookProc(int nCode, nint wParam, nint lParam);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern nint SetWindowsHookEx(int idHook, HookProc lpfn, nint hMod, uint dwThreadId);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool UnhookWindowsHookEx(nint hhk);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern nint CallNextHookEx(nint hhk, int nCode, nint wParam, nint lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern nint GetModuleHandle(string? lpModuleName);
}
