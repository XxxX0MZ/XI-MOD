using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyTitle("XI MOD")]
[assembly: System.Reflection.AssemblyProduct("XI MOD")]
[assembly: System.Reflection.AssemblyCompany("XxxX · Thanks NO cap")]
[assembly: System.Reflection.AssemblyCopyright("© 2026 XxxX · Thanks NO cap · MIT License")]
[assembly: System.Reflection.AssemblyVersion("2.3.28.0")]
[assembly: System.Reflection.AssemblyFileVersion("2.3.28.0")]
[assembly: System.Reflection.AssemblyInformationalVersion("2.3.26")]

namespace VIMODLauncher
{
    static class Program
    {
        static readonly string AppTitle = "XI MOD";
        static readonly string AppVersion = "2.3.30";
        static string BaseDir;
        static string WebViewDir;
        static string NodeExe;
        static Process NodeProc;
        static readonly StringBuilder OutBuf = new StringBuilder();
        static readonly StringBuilder ErrBuf = new StringBuilder();
        static readonly ManualResetEvent ReadyEvent = new ManualResetEvent(false);
        static int ReadyPort = 0;
        static string ReadyToken = "";

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string lpFileName);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool SetDllDirectory(string lpPathName);
        [DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();
        [DllImport("user32.dll")]
        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        static extern bool IsIconic(IntPtr hWnd);

        static Assembly ResolveWebViewAssembly(object sender, ResolveEventArgs args)
        {
            try
            {
                string fileName = new AssemblyName(args.Name).Name + ".dll";
                string path = Path.Combine(WebViewDir, fileName);
                if (File.Exists(path)) return Assembly.LoadFrom(path);
            }
            catch { }
            return null;
        }

        [STAThread]
        static int Main()
        {
            bool selfTest = Environment.GetEnvironmentVariable("VICEMOD_LAUNCHER_SELFTEST") == "1";
            if (!selfTest)
            {
                try { SetProcessDPIAware(); } catch { }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
            }
            BaseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            WebViewDir = Path.Combine(BaseDir, "runtime", "webview2");
            try
            {
                AppDomain.CurrentDomain.AssemblyResolve += ResolveWebViewAssembly;
                if (Directory.Exists(WebViewDir))
                {
                    try { SetDllDirectory(WebViewDir); } catch { }
                    try { LoadLibrary(Path.Combine(WebViewDir, "WebView2Loader.dll")); } catch { }
                }
                bool createdNew;
                using (Mutex mutex = new Mutex(true, "Local\\XIMODLauncherSingleton", out createdNew))
                {
                    if (!createdNew && !selfTest)
                    {
                        OpenExistingWindow();
                        return 0;
                    }
                    return Run(selfTest);
                }
            }
            catch (Exception ex)
            {
                LogError("fatal", ex);
                if (!selfTest) MessageBox.Show("XI MOD 启动失败：\n\n" + ex.Message, AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                else Console.Error.WriteLine("VICEMOD_SELFTEST_FAIL " + ex.Message);
                return 1;
            }
        }

        static IntPtr FindExistingAppWindow()
        {
            try
            {
                Process[] list = Process.GetProcesses();
                foreach (Process p in list)
                {
                    try
                    {
                        if (p.Id == Process.GetCurrentProcess().Id) continue;
                        if (p.MainWindowHandle == IntPtr.Zero) continue;
                        string t = p.MainWindowTitle;
                        if (t == null) continue;
                        t = t.Trim();
                        if (t == "XI MOD" || t.StartsWith("XI MOD " + AppVersion, StringComparison.OrdinalIgnoreCase) ||
                            t.IndexOf("XI MOD", StringComparison.OrdinalIgnoreCase) == 0)
                        {
                            return p.MainWindowHandle;
                        }
                    }
                    catch { }
                }
            }
            catch { }
            return IntPtr.Zero;
        }

        static void OpenExistingWindow()
        {
            // 新版本使用 WebView2 原生窗口：把已经在运行的窗口恢复到前台，不再重复开浏览器。
            for (int i = 0; i < 24; i++)
            {
                IntPtr hwnd = FindExistingAppWindow();
                if (hwnd != IntPtr.Zero)
                {
                    try
                    {
                        if (IsIconic(hwnd)) ShowWindow(hwnd, 9);
                        ShowWindow(hwnd, 5);
                        SetForegroundWindow(hwnd);
                    }
                    catch { }
                    return;
                }
                Thread.Sleep(250);
            }
            MessageBox.Show("XI MOD 已经在运行。\n如果没有看到窗口，请先在任务管理器中结束旧的 XI MOD.exe / node.exe 再重新打开。", AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        static int Run(bool selfTest)
        {
            if (!File.Exists(Path.Combine(BaseDir, "server.js")))
                throw new Exception("找不到 server.js。请保持 XI MOD.exe 与 server.js、lib、public、runtime 文件夹在同一目录。");
            NodeExe = FindNode();
            if (NodeExe == null)
                throw new Exception("找不到 Node.js 运行时。请确认 runtime\\node.exe 或 server.js 同目录的 node.exe 存在。");

            string logDir = Path.Combine(BaseDir, "data", "logs");
            Directory.CreateDirectory(logDir);

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = NodeExe;
            // 固定首选端口：WebView2 的 localStorage 按 origin 隔离，以前 --port 0 每次换随机端口会把引导/页大小/手柄映射等偏好清空。
            // server.js 遇到端口占用会自动向后找空闲端口，仍保留兜底。
            psi.Arguments = "server.js --port 47826";
            psi.WorkingDirectory = BaseDir;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;
            psi.EnvironmentVariables["VICEMOD_LAUNCHED_BY_EXE"] = "1";
            string localToken = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
            psi.EnvironmentVariables["VICEMOD_TOKEN"] = localToken;

            NodeProc = new Process();
            NodeProc.StartInfo = psi;
            NodeProc.OutputDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (e.Data == null) return;
                lock (OutBuf) { OutBuf.AppendLine(e.Data); }
                if (e.Data.StartsWith("VICEMOD_READY "))
                {
                    int p;
                    string rest = e.Data.Substring("VICEMOD_READY ".Length).Trim();
                    string[] parts = rest.Split(new char[] { ' ' }, 2);
                    if (int.TryParse(parts[0], out p) && parts.Length > 1 && parts[1].Trim().Length > 0)
                    {
                        ReadyPort = p;
                        ReadyToken = parts[1].Trim();
                        ReadyEvent.Set();
                    }
                }
            };
            NodeProc.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (e.Data == null) return;
                lock (ErrBuf)
                {
                    ErrBuf.AppendLine(e.Data);
                    if (ErrBuf.Length > 16000) ErrBuf.Remove(0, ErrBuf.Length - 12000);
                }
            };
            if (!NodeProc.Start()) throw new Exception("无法启动本地服务进程。");
            NodeProc.BeginOutputReadLine();
            NodeProc.BeginErrorReadLine();

            bool ok = ReadyEvent.WaitOne(15000);
            if (!ok || ReadyPort <= 0 || string.IsNullOrEmpty(ReadyToken))
            {
                string err = "";
                lock (ErrBuf) err = ErrBuf.ToString();
                string outp = "";
                lock (OutBuf) outp = OutBuf.ToString();
                KillNode();
                string logPath = Path.Combine(logDir, "launcher-start-fail.log");
                try { File.WriteAllText(logPath, "STDOUT:\n" + outp + "\nSTDERR:\n" + err, Encoding.UTF8); } catch { }
                throw new Exception("本地服务 15 秒内没有就绪。\n\n" + (err.Length > 0 ? err : outp) + "\n\n日志：" + logPath);
            }

            string baseUrl = "http://127.0.0.1:" + ReadyPort + "/";
            try { File.WriteAllText(Path.Combine(BaseDir, "data", "launcher-port.txt"), ReadyPort.ToString(), Encoding.UTF8); } catch { }
            try { File.WriteAllText(Path.Combine(BaseDir, "data", "launcher-token.txt"), ReadyToken, Encoding.UTF8); } catch { }

            if (selfTest)
            {
                bool bootOk = false;
                try { bootOk = PingServer(baseUrl + "api/bootstrap", 6000, ReadyToken); } catch { }
                bool launchOk = false;
                try { launchOk = PingServer(baseUrl + "api/launchers", 25000, ReadyToken); } catch { }
                Console.WriteLine("VICEMOD_SELFTEST_OK port=" + ReadyPort + " boot=" + bootOk + " launchers=" + launchOk + " node=" + NodeExe);
                KillNode();
                return (bootOk && launchOk) ? 0 : 2;
            }

            string url = baseUrl + "?token=" + Uri.EscapeDataString(ReadyToken);
            bool usedNative = false;
            try
            {
                AppWindow win = new AppWindow(url);
                Application.Run(win);
                if (!win.InitFailed) usedNative = true;
                else LogError("webview2-fallback", new Exception("WebView2 初始化失败，改用 Edge 应用程序窗口"));
            }
            catch (Exception ex)
            {
                LogError("webview2", ex);
            }

            if (!usedNative)
            {
                Process browser = LaunchBrowser(url);
                if (browser == null)
                {
                    KillNode();
                    throw new Exception("未能打开应用窗口。请确认系统已安装 Microsoft Edge WebView2 运行时或 Microsoft Edge。");
                }
                WaitForAppWindow(browser);
                try { if (!browser.HasExited) browser.Kill(); } catch { }
            }
            KillNode();
            return 0;
        }

        static string FindNode()
        {
            string[] candidates = new string[]
            {
                Path.Combine(BaseDir, "runtime\\node.exe"),
                Path.Combine(BaseDir, "node.exe")
            };
            foreach (string c in candidates) if (File.Exists(c)) return c;
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string dir in pathEnv.Split(';'))
            {
                string d = dir.Trim().Trim('"');
                if (d.Length == 0) continue;
                try
                {
                    string c = Path.Combine(d, "node.exe");
                    if (File.Exists(c)) return c;
                }
                catch { }
            }
            return null;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int Left, Top, Right, Bottom; }

        [DllImport("user32.dll")]
        static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
        [DllImport("user32.dll")]
        static extern bool IsWindowVisible(IntPtr hWnd);

        static IntPtr FindAppWindow()
        {
            try
            {
                Process[] list = Process.GetProcesses();
                foreach (Process p in list)
                {
                    try
                    {
                        if (p.MainWindowHandle == IntPtr.Zero) continue;
                        string t = p.MainWindowTitle;
                        if (t == null) continue;
                        t = t.Trim();
                        if (t == "XI MOD" || t.StartsWith("XI MOD " + AppVersion, StringComparison.OrdinalIgnoreCase)) return p.MainWindowHandle;
                    }
                    catch { }
                }
            }
            catch { }
            return IntPtr.Zero;
        }

        static string WindowRectFile()
        {
            return Path.Combine(BaseDir, "data", "window-rect.txt");
        }

        public static bool LoadSavedRect(out RECT rect)
        {
            rect = new RECT();
            try
            {
                string f = WindowRectFile();
                if (!File.Exists(f)) return false;
                string[] parts = File.ReadAllText(f).Trim().Split(',');
                if (parts.Length != 4) return false;
                int x, y, w, h;
                if (!int.TryParse(parts[0], out x) || !int.TryParse(parts[1], out y) ||
                    !int.TryParse(parts[2], out w) || !int.TryParse(parts[3], out h)) return false;
                if (w < 820 || h < 560 || w > 10000 || h > 6000) return false;
                Rectangle vs = SystemInformation.VirtualScreen;
                if (vs.Width <= 0 || vs.Height <= 0) return false;
                if (x + w < vs.Left + 120 || x > vs.Right - 120 || y < vs.Top - 8 || y + 48 > vs.Bottom)
                {
                    x = vs.Left + 20;
                    y = vs.Top + 20;
                }
                if (w > vs.Width) w = vs.Width;
                if (h > vs.Height) h = vs.Height;
                if (x < vs.Left) x = vs.Left;
                if (y < vs.Top) y = vs.Top;
                if (x + w > vs.Right) x = Math.Max(vs.Left, vs.Right - w);
                if (y + h > vs.Bottom) y = Math.Max(vs.Top, vs.Bottom - h);
                rect.Left = x; rect.Top = y; rect.Right = x + w; rect.Bottom = y + h;
                return true;
            }
            catch { return false; }
        }

        public static void SaveWindowRect(Rectangle r)
        {
            try
            {
                if (r.Width < 820 || r.Height < 560) return;
                string val = r.Left + "," + r.Top + "," + r.Width + "," + r.Height;
                string f = WindowRectFile();
                if (File.Exists(f))
                {
                    string old = File.ReadAllText(f).Trim();
                    if (old == val) return;
                }
                Directory.CreateDirectory(Path.GetDirectoryName(f));
                File.WriteAllText(f, val, new UTF8Encoding(false));
            }
            catch { }
        }

        static void SaveWindowRect(RECT r)
        {
            SaveWindowRect(new Rectangle(r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top));
        }

        static bool TryGetAppRect(IntPtr hwnd, out RECT r)
        {
            r = new RECT();
            try
            {
                if (hwnd == IntPtr.Zero || !IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
                if (!GetWindowRect(hwnd, out r)) return false;
                return (r.Right - r.Left) >= 820 && (r.Bottom - r.Top) >= 560;
            }
            catch { return false; }
        }

        static void WaitForAppWindow(Process browser)
        {
            bool seen = false;
            int gone = 0;
            int ticks = 0;
            while (true)
            {
                IntPtr hwnd = FindAppWindow();
                bool found = hwnd != IntPtr.Zero;
                if (found)
                {
                    seen = true;
                    gone = 0;
                    RECT cur;
                    if (TryGetAppRect(hwnd, out cur)) SaveWindowRect(cur);
                }
                else if (seen)
                {
                    gone++;
                    if (gone >= 6) break;
                }
                else
                {
                    ticks++;
                    if ((browser != null && browser.HasExited && ticks > 120) || ticks > 900)
                    {
                        break;
                    }
                }
                Thread.Sleep(500);
            }
        }

        static Process LaunchBrowser(string url)
        {
            string profile = Path.Combine(BaseDir, "data", "edge-app");
            try { Directory.CreateDirectory(profile); } catch { }
            double dpiScale = 1.0;
            try
            {
                using (Microsoft.Win32.RegistryKey reg = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Control Panel\Desktop\WindowMetrics"))
                {
                    object dpiVal = reg != null ? reg.GetValue("AppliedDPI") : null;
                    if (dpiVal != null)
                    {
                        double dpi = Convert.ToDouble(dpiVal);
                        if (dpi >= 96 && dpi <= 288) dpiScale = dpi / 96.0;
                    }
                }
            }
            catch { }
            int winW = 1425, winH = 937, winX = 20, winY = 20;
            try
            {
                Rectangle wa = Screen.PrimaryScreen.WorkingArea;
                int dipW = (int)Math.Round(wa.Width / dpiScale);
                int dipH = (int)Math.Round(wa.Height / dpiScale);
                int dipL = (int)Math.Round(wa.Left / dpiScale);
                int dipT = (int)Math.Round(wa.Top / dpiScale);
                winW = Math.Min(1425, Math.Max(920, dipW - 16));
                winH = Math.Min(937, Math.Max(640, dipH - 16));
                winX = dipL + Math.Max(0, (dipW - winW) / 2);
                winY = dipT + Math.Max(0, (dipH - winH) / 2);
            }
            catch { }
            Program.RECT saved;
            if (Program.LoadSavedRect(out saved))
            {
                winW = saved.Right - saved.Left;
                winH = saved.Bottom - saved.Top;
                winX = saved.Left;
                winY = saved.Top;
            }
            string urlArg = "--app=\"" + url + "\" --window-size=" + winW + "," + winH + " --window-position=" + winX + "," + winY + " --user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check --disable-sync --no-service-autorun --disable-background-mode --disable-features=msEdgeSidebarV2,msEdgeCollections,msEdgeSplitScreen,msEdgeStartupBoost,msEdgeSyncPromo,msEdgeIdentityFRE,msEdgeFirstRunExperience";
            string[] edges = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft\\Edge\\Application\\msedge.exe")
            };
            foreach (string edge in edges)
            {
                if (!File.Exists(edge)) continue;
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = edge;
                    psi.Arguments = urlArg;
                    psi.UseShellExecute = false;
                    return Process.Start(psi);
                }
                catch { }
            }
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(url);
                psi.UseShellExecute = true;
                return Process.Start(psi);
            }
            catch { return null; }
        }

        static bool PingServer(string url, int timeoutMs, string token)
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
            req.Timeout = timeoutMs;
            req.ReadWriteTimeout = timeoutMs;
            req.Method = "GET";
            req.Headers["X-XI-Token"] = token ?? "";
            using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
            {
                return (int)resp.StatusCode >= 200 && (int)resp.StatusCode < 400;
            }
        }

        static void KillNode()
        {
            try
            {
                if (NodeProc != null && !NodeProc.HasExited)
                {
                    NodeProc.Kill();
                    NodeProc.WaitForExit(2500);
                }
            }
            catch { }
        }

        public static void LogError(string tag, Exception ex)
        {
            try
            {
                string logDir = Path.Combine(BaseDir, "data", "logs");
                Directory.CreateDirectory(logDir);
                File.AppendAllText(Path.Combine(logDir, "launcher.log"), DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " [" + tag + "] " + ex.ToString() + "\r\n", Encoding.UTF8);
            }
            catch { }
        }

        public static string AppBaseDir() { return BaseDir; }
    }

    public class AppWindow : Form
    {
        readonly string startUrl;
        readonly string baseDir;
        readonly WebView2 web;
        readonly System.Windows.Forms.Timer themeTimer;
        public bool InitFailed;
        bool closing;
        int frameCounter;

        int curR, curG, curB, curTr, curTg, curTb;
        int tgtR, tgtG, tgtB, tgtTr, tgtTg, tgtTb;
        bool hasTarget;

        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        public AppWindow(string url)
        {
            startUrl = url;
            baseDir = Program.AppBaseDir();
            this.Text = "XI MOD";
            this.BackColor = Color.FromArgb(11, 13, 19);
            this.StartPosition = FormStartPosition.Manual;
            this.MinimumSize = new Size(820, 560);
            this.ShowIcon = true;
            try
            {
                string ico = Path.Combine(baseDir, "public", "favicon.ico");
                if (File.Exists(ico)) this.Icon = new Icon(ico);
            }
            catch { }
            if (this.Icon == null)
            {
                try { this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            }
            Rectangle r = InitialBounds();
            this.Bounds = r;
            try { Program.SaveWindowRect(r); } catch { }

            web = new WebView2();
            web.Dock = DockStyle.Fill;
            web.DefaultBackgroundColor = Color.FromArgb(11, 13, 19);
            web.AllowExternalDrop = true;
            this.Controls.Add(web);

            this.Shown += delegate { InitializeWebView(); };
            this.FormClosing += OnFormClosing;
            this.Activated += delegate { if (hasTarget && !closing) ApplyDwmNow(); };

            themeTimer = new System.Windows.Forms.Timer();
            themeTimer.Interval = 40;
            themeTimer.Tick += OnThemeTick;
            themeTimer.Start();
            ApplyDefaultChrome();
        }

        Rectangle InitialBounds()
        {
            double scale = 1.0;
            try { using (Graphics g = Graphics.FromHwnd(IntPtr.Zero)) scale = g.DpiX / 96.0; } catch { }
            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            int w = (int)Math.Round(1425 * scale);
            int h = (int)Math.Round(937 * scale);
            int minW = (int)Math.Round(920 * scale), minH = (int)Math.Round(640 * scale);
            w = Math.Min(w, Math.Max(minW, wa.Width - 24));
            h = Math.Min(h, Math.Max(minH, wa.Height - 24));
            int x = wa.Left + Math.Max(0, (wa.Width - w) / 2);
            int y = wa.Top + Math.Max(0, (wa.Height - h) / 2);
            Program.RECT saved;
            if (Program.LoadSavedRect(out saved))
            {
                x = saved.Left; y = saved.Top;
                w = saved.Right - saved.Left; h = saved.Bottom - saved.Top;
            }
            return new Rectangle(x, y, w, h);
        }

        void ApplyDefaultChrome()
        {
            SetTargetColors(0x2d, 0x2c, 0x31, 0xf4, 0xf6, 0xfc, true);
        }

        async void InitializeWebView()
        {
            try
            {
                string ud = Path.Combine(baseDir, "data", "webview2");
                Directory.CreateDirectory(ud);
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, ud, null);
                await web.EnsureCoreWebView2Async(env);
                CoreWebView2 core = web.CoreWebView2;
                if (core == null) throw new Exception("WebView2 CoreWebView2 为空");
                core.Settings.AreDefaultContextMenusEnabled = true;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDevToolsEnabled = Environment.GetEnvironmentVariable("VICEMOD_DEVTOOLS") == "1";
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsPinchZoomEnabled = false;
                core.NewWindowRequested += OnNewWindowRequested;
                core.DocumentTitleChanged += delegate { if (this.Text != "XI MOD") this.Text = "XI MOD"; };
                core.NavigationCompleted += delegate { ApplyThemeFromFile(true); };
                web.AllowExternalDrop = true;
                core.Navigate(startUrl);
                ApplyThemeFromFile(true);
            }
            catch (Exception ex)
            {
                Program.LogError("webview2-init", ex);
                InitFailed = true;
                try { this.Close(); } catch { }
            }
        }

        void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            try { e.Handled = true; } catch { }
            try
            {
                if (!string.IsNullOrEmpty(e.Uri))
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(e.Uri) { UseShellExecute = true });
                }
            }
            catch { }
        }

        void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            closing = true;
            try { themeTimer.Stop(); themeTimer.Dispose(); } catch { }
            try
            {
                Rectangle b = this.WindowState == FormWindowState.Normal ? this.Bounds : this.RestoreBounds;
                if (b.Width >= 820 && b.Height >= 560)
                {
                    string val = b.Left + "," + b.Top + "," + b.Width + "," + b.Height;
                    string f = Path.Combine(baseDir, "data", "window-rect.txt");
                    Directory.CreateDirectory(Path.GetDirectoryName(f));
                    File.WriteAllText(f, val, new UTF8Encoding(false));
                }
            }
            catch { }
            try { web.Dispose(); } catch { }
        }

        static int ColorRef(int r, int g, int b) { return r | (g << 8) | (b << 16); }
        static int HexByte(string hex, int start) { return Convert.ToInt32(hex.Substring(start, 2), 16); }

        void SetTargetColors(int r, int g, int b, int tr, int tg, int tb, bool immediate)
        {
            tgtR = r; tgtG = g; tgtB = b; tgtTr = tr; tgtTg = tg; tgtTb = tb;
            hasTarget = true;
            if (immediate)
            {
                curR = r; curG = g; curB = b; curTr = tr; curTg = tg; curTb = tb;
                ApplyDwmNow();
            }
        }

        void ApplyThemeFromFile(bool forceRead)
        {
            try
            {
                string f = Path.Combine(baseDir, "data", "window-theme.json");
                if (!File.Exists(f)) return;
                string js = File.ReadAllText(f, Encoding.UTF8);
                Match mc = Regex.Match(js, "\"color\"\\s*:\\s*\"#([0-9a-fA-F]{6})\"");
                if (!mc.Success) return;
                Match mt = Regex.Match(js, "\"text\"\\s*:\\s*\"#([0-9a-fA-F]{6})\"");
                string hc = mc.Groups[1].Value;
                string ht = mt.Success ? mt.Groups[1].Value : "f4f6fc";
                int r = HexByte(hc, 0), g = HexByte(hc, 2), b = HexByte(hc, 4);
                int tr = HexByte(ht, 0), tg = HexByte(ht, 2), tb = HexByte(ht, 4);
                if (!hasTarget || r != tgtR || g != tgtG || b != tgtB || tr != tgtTr || tg != tgtTg || tb != tgtTb)
                {
                    SetTargetColors(r, g, b, tr, tg, tb, false);
                }
            }
            catch { }
        }

        void OnThemeTick(object sender, EventArgs e)
        {
            if (closing) return;
            frameCounter++;
            if (frameCounter % 3 == 0) ApplyThemeFromFile(false);
            if (!hasTarget) return;
            if (curR == tgtR && curG == tgtG && curB == tgtB && curTr == tgtTr && curTg == tgtTg && curTb == tgtTb) return;
            curR = Step(curR, tgtR); curG = Step(curG, tgtG); curB = Step(curB, tgtB);
            curTr = Step(curTr, tgtTr); curTg = Step(curTg, tgtTg); curTb = Step(curTb, tgtTb);
            ApplyDwmNow();
        }

        static int Step(int cur, int tgt)
        {
            if (cur == tgt) return cur;
            int d = tgt - cur;
            int step = (int)Math.Round(d * 0.24);
            if (Math.Abs(d) <= 2) return tgt;
            if (step == 0) step = d > 0 ? 1 : -1;
            return cur + step;
        }

        void ApplyDwmNow()
        {
            if (!this.IsHandleCreated) return;
            try
            {
                int cap = ColorRef(curR, curG, curB);
                int txt = ColorRef(curTr, curTg, curTb);
                int brd = cap;
                DwmSetWindowAttribute(this.Handle, 35, ref cap, 4);
                DwmSetWindowAttribute(this.Handle, 36, ref txt, 4);
                DwmSetWindowAttribute(this.Handle, 34, ref brd, 4);
                this.BackColor = Color.FromArgb(curR, curG, curB);
            }
            catch { }
        }
    }
}