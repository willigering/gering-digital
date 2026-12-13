using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Velopack;
using Velopack.Sources;

namespace GeringDigital.AiStudio;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        VelopackApp.Build().Run();
        ApplicationConfiguration.Initialize();
        Application.Run(new StudioWindow());
    }
}

internal sealed class StudioWindow : Form
{
    private const string StudioUrl = "https://geringdigital.de/gdai/";
    private readonly WebView2 webview = new() { Dock = DockStyle.Fill };
    private readonly System.Windows.Forms.Timer updateTimer = new() { Interval = 4 * 60 * 60 * 1000 };
    private UpdateManager? updater;
    private bool checkingUpdates;

    internal StudioWindow()
    {
        Text = "GD AI Studio";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Width = 1440;
        Height = 920;
        MinimumSize = new Size(540, 520);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(17, 19, 23);
        webview.DefaultBackgroundColor = BackColor;
        Controls.Add(webview);
        Shown += async (_, _) => await StartAsync();
        updateTimer.Tick += async (_, _) => await CheckUpdatesAsync();
    }

    private async Task StartAsync()
    {
        try
        {
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Gering Digital", "GD AI Studio", "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            if (IsDisposed) return;
            await webview.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var browser = webview.CoreWebView2;
            browser.Settings.IsWebMessageEnabled = false;
            browser.Settings.AreHostObjectsAllowed = false;
            browser.Settings.AreDevToolsEnabled = false;
            browser.NavigationStarting += (_, navigation) =>
            {
                if (IsStudio(navigation.Uri)) return;
                navigation.Cancel = true;
                if (navigation.IsUserInitiated) OpenExternal(navigation.Uri);
            };
            browser.NewWindowRequested += (_, navigation) =>
            {
                navigation.Handled = true;
                if (navigation.IsUserInitiated) OpenExternal(navigation.Uri);
            };
            browser.Navigate(StudioUrl);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show(this, "Für das Studio wird Microsoft Edge WebView2 benötigt. Möchtest du den offiziellen Download öffnen?",
                Text, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
        }
        catch (Exception error)
        {
            Trace.TraceError("WebView2 initialization: {0}", error.GetType().Name);
            if (!IsDisposed) MessageBox.Show(this, "Das Studio konnte nicht geöffnet werden.", Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        if (IsDisposed) return;
        updateTimer.Start();
        await CheckUpdatesAsync();
    }

    private static bool IsStudio(string address)
    {
        return Uri.TryCreate(address, UriKind.Absolute, out var uri)
            && uri.Scheme == "https" && uri.IsDefaultPort && uri.UserInfo.Length == 0
            && string.Equals(uri.Host, "geringdigital.de", StringComparison.OrdinalIgnoreCase)
            && (uri.AbsolutePath == "/gdai" || uri.AbsolutePath.StartsWith("/gdai/", StringComparison.Ordinal));
    }

    private static void OpenExternal(string address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) || uri.Scheme != "https" || uri.UserInfo.Length != 0)
            return;
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch (Exception error) { Trace.TraceError("Open link: {0}", error.GetType().Name); }
    }

    private async Task CheckUpdatesAsync()
    {
        if (checkingUpdates || IsDisposed) return;
        checkingUpdates = true;
        try
        {
            updater ??= new UpdateManager(new GithubSource("https://github.com/willigering/gering-digital",
                accessToken: null, prerelease: false));
            if (!updater.IsInstalled || updater.UpdatePendingRestart is not null) return;
            var update = await updater.CheckForUpdatesAsync();
            if (update is not null && !IsDisposed) await updater.DownloadUpdatesAsync(update);
        }
        catch (Exception error)
        {
            Trace.TraceWarning("Windows update check: {0}", error.GetType().Name);
        }
        finally { checkingUpdates = false; }
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        updateTimer.Dispose();
        try
        {
            if (updater?.UpdatePendingRestart is { } pending)
                updater.WaitExitThenApplyUpdates(pending, silent: true, restart: false);
        }
        catch (Exception error)
        {
            Trace.TraceWarning("Windows update apply: {0}", error.GetType().Name);
        }
        base.OnFormClosed(e);
    }
}
