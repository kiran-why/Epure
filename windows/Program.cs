using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Epure")]
[assembly: AssemblyProduct("Epure")]
[assembly: AssemblyDescription("Engineering drawing studio")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyInformationalVersion("1.0.0-beta.1")]

namespace Epure {
    internal static class Program {
        // Preserve the original WebView profile and origin so existing projects survive the rename.
        internal static readonly string Home = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Epure");
        internal static readonly string Runtime = Path.Combine(Home, "WebView2-1.0.4402.50");
        internal static bool Test = false;
        internal static byte[] Resource(string name) {
            using(var source = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            using(var bytes = new MemoryStream()) {
                if (source == null) throw new InvalidDataException(name);
                source.CopyTo(bytes);
                return bytes.ToArray();
            }
        }

        private static Assembly Resolve(object sender, ResolveEventArgs args) {
            var name = new AssemblyName(args.Name).Name;
            if (name != "Microsoft.Web.WebView2.WinForms" && name != "Microsoft.Web.WebView2.Core") return null;
            return Assembly.Load(Resource(name + ".dll"));
        }
        [STAThread]
        private static int Main(string[] args) {
            Test = args.Length == 1 && args[0] == "--self-test";
            try {
                AppDomain.CurrentDomain.AssemblyResolve += Resolve;
                Directory.CreateDirectory(Runtime);
                string path = Path.Combine(Runtime, "WebView2Loader.dll");
                byte[] loader = Resource("WebView2Loader.dll");
                bool same = File.Exists(path) && new FileInfo(path).Length == loader.Length;
                if (same) {
                    byte[] copy = File.ReadAllBytes(path);
                    for (int i=0; i<loader.Length; i++) if (copy[i]!=loader[i]) {same=false;break;}
                }
                if (!same) File.WriteAllBytes(path, loader);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                return Run();
            } catch(Exception e) {
                Fail(e);
                return 1;
            }
        }
        private static int Run() {
            CoreWebView2Environment.SetLoaderDllFolderPath(Runtime);
            using (var window = new DrawingWindow()) {
                Application.Run(window);
                return window.Result;
            }
        }
        internal static void Fail(Exception e) {
            if (Test) Console.Error.WriteLine(e.ToString());
            else MessageBox.Show("Epure could not start. Check that Microsoft Edge WebView2 Runtime is installed.\r\n\r\n" + e.Message,
                     "Epure", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    internal sealed class DrawingWindow : Form {
        const string Url = "https://app.epure.invalid/";
        readonly WebView2 view = new WebView2();
        readonly Timer watchdog = new Timer();
        byte[] content;
        internal int Result = Program.Test ? 2 : 0;
        bool fullScreen, f11Held;
        FormWindowState priorState;
        Rectangle priorBounds;
        FormBorderStyle priorBorder;

        private void SetFullScreen(bool enabled) {
            if (enabled!=fullScreen) {
                SuspendLayout();
                try {
                    if (enabled) {
                        Rectangle display=Screen.FromControl(this).Bounds;
                        priorState=WindowState;
                        priorBounds=priorState==FormWindowState.Normal ? Bounds : RestoreBounds;
                        priorBorder=FormBorderStyle;
                        WindowState=FormWindowState.Normal;
                        FormBorderStyle=FormBorderStyle.None;
                        Bounds=display;
                    } else {
                        WindowState=FormWindowState.Normal;
                        FormBorderStyle=priorBorder;
                        Bounds=priorBounds;
                        WindowState=priorState;
                    }
                    fullScreen=enabled;
                } finally { ResumeLayout(true); }
            }
            if (Program.Test) {
                bool valid=enabled ? FormBorderStyle==FormBorderStyle.None && Bounds==Screen.FromControl(this).Bounds :
                    FormBorderStyle==priorBorder && WindowState==priorState &&
                    (priorState!=FormWindowState.Normal || Bounds==priorBounds);
                if (!valid) {
                    Console.Error.WriteLine("Invalid full-screen window placement.");
                    Result=1;Close();return;
                }
            }
            if (view.CoreWebView2!=null) view.CoreWebView2.PostWebMessageAsString(fullScreen ? "SCREEN 1" : "SCREEN 0");
        }

        internal DrawingWindow() {
            Text = "Epure 1.0 Beta";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleMode = AutoScaleMode.Dpi;
            BackColor = Color.Black;
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(800, 560);
            Rectangle area = Screen.FromPoint(Cursor.Position).WorkingArea;
            Size = new Size(Math.Min(1510, (int)(area.Width*.93)), Math.Min(970, (int)(area.Height*.94)));
            if (area.Width<1400 || area.Height<820) WindowState=FormWindowState.Maximized;
            view.Dock=DockStyle.Fill;
            view.DefaultBackgroundColor=Color.Black;
            view.AllowExternalDrop = false;
            Controls.Add(view);
            // The WebView may handle F11 as a native accelerator before DOM keydown.
            view.KeyDown+=(s,e)=>{
                if (e.KeyCode!=Keys.F11 || e.Modifiers!=Keys.None) return;
                e.Handled=true;
                if (f11Held) return;
                f11Held=true;
                BeginInvoke(new Action(()=>SetFullScreen(!fullScreen)));
            };
            view.KeyUp+=(s,e)=>{ if (e.KeyCode==Keys.F11) f11Held=false; };
            Deactivate+=(s,e)=>{ f11Held=false; };
            if (Program.Test) {
                ShowInTaskbar=false;
                Opacity=0;
                watchdog.Interval=60000;
                watchdog.Tick+=(s,e)=>{Console.Error.WriteLine("Epure native smoke test timed out at "+testPhase);Close();};
                watchdog.Start();
            }
            Shown+=(sender,args)=>Initialize();
            FormClosed+=(sender,args)=>{ watchdog.Dispose(); view.Dispose(); };
        }

        private async void Initialize() {
            try {
                string profile = Program.Test ? Path.Combine(Program.Home, "DiagnosticProfile") : Path.Combine(Program.Home, "Profile");
                var env=await CoreWebView2Environment.CreateAsync(null,profile);
                if (IsDisposed) return;
                await view.EnsureCoreWebView2Async(env);
                var core=view.CoreWebView2;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.IsStatusBarEnabled=false;
                core.Settings.IsZoomControlEnabled=false;
                core.Settings.IsPinchZoomEnabled=false;
                core.Settings.IsSwipeNavigationEnabled=false;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.IsGeneralAutofillEnabled=false;
                core.Settings.IsPasswordAutosaveEnabled=false;
                core.Settings.IsWebMessageEnabled=true;
                core.Settings.AreBrowserAcceleratorKeysEnabled=false;
                core.Settings.AreDefaultContextMenusEnabled=false;
                core.NewWindowRequested+=(s,e)=>e.Handled=true;
                core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
                core.NavigationStarting+=(s,e)=> {
                    if (e.Uri!=Url && !e.Uri.StartsWith(Url+"#",StringComparison.Ordinal)) e.Cancel=true;
                };
                content=Program.Resource("Epure.html");
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested+=(s,e)=>{
                    if (e.Request.Uri.StartsWith("blob:") || e.Request.Uri.StartsWith("data:")) return;
                    if (e.Request.Uri==Url && e.Request.Method=="GET") {
                        e.Response=env.CreateWebResourceResponse(new MemoryStream(content,false),200,"OK",
                            "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
                    } else e.Response=env.CreateWebResourceResponse(null,404,"Not Found","");
                };
                core.DocumentTitleChanged+=(s,e)=>Text=core.DocumentTitle;
                core.DownloadStarting+=SaveAs;
                core.WebMessageReceived+=(s,e)=>{
                    if (!e.Source.StartsWith(Url,StringComparison.Ordinal)) return;
                    string report=e.TryGetWebMessageAsString();
                    if (report=="SCREEN 1" || report=="SCREEN 0") {
                        BeginInvoke(new Action(()=>SetFullScreen(report=="SCREEN 1")));
                        return;
                    }
                    if (!Program.Test) {
                        if (report=="OPEN") BeginInvoke(new Action(OpenProject));
                        return;
                    }
                    if (report.StartsWith("ROUNDTRIP ")) {
                        BeginInvoke(new Action(()=>TestProject(report.Substring(10))));
                        return;
                    }
                    // Only the isolated, scripted --self-test can generate a preview.
                    if (report=="STEP dimensions" || report=="STEP proof" || report=="STEP grid" || report=="STEP points" || report=="STEP photo" || report=="STEP pair" || report=="STEP depth" || report=="STEP meet" || report=="STEP preview") {
                        if (Environment.GetEnvironmentVariable("EPURE_TEST_PREVIEW")=="1") {
                            string file=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,report.Substring(5)+"-test.png");
                            BeginInvoke(new Action(async ()=>{
                                try {
                                    using(var stream=File.Create(file))
                                        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
                                } catch(Exception ex){ Console.Error.WriteLine(ex.Message); }
                            }));
                        }
                    }
                    if (report.StartsWith("STEP ")) { testPhase=report;return; }
                    if (!report.StartsWith("PASS ")) {
                        Result=1;
                        Console.Error.WriteLine(report);
                        BeginInvoke(new Action(Close));
                        return;
                    }
                    testReport=report;
                    FinishTest();
                };
                core.Navigate(Url+(Program.Test?"#native-test":""));
            } catch(Exception e) {
                if (IsDisposed) return;
                Result=1;
                Program.Fail(e);
                Close();
            }
        }

        private void OpenProject() {
            using (var dialog=new OpenFileDialog()) {
                dialog.Filter="Epure (*.json, *.epur)|*.json;*.epur";
                dialog.CheckFileExists=true;
                dialog.Multiselect=false;
                if (dialog.ShowDialog(this)!=DialogResult.OK) return;
                try { SendProject(dialog.FileName); }
                catch (Exception) { view.CoreWebView2.PostWebMessageAsString("READ_ERROR"); }
            }
        }
        private void SendProject(string file) {
            string extension=Path.GetExtension(file).ToLowerInvariant();
            if (extension!=".json" && extension!=".epur") throw new InvalidDataException();
            using (var input=File.OpenRead(file)) {
                if (input.Length>150000) {
                    view.CoreWebView2.PostWebMessageAsString("TOO_BIG");
                    return;
                }
                using(var reader=new StreamReader(input,System.Text.Encoding.UTF8,true))
                    view.CoreWebView2.PostWebMessageAsString("PROJECT "+reader.ReadToEnd());
            }
        }

        private void TestProject(string json) {
            string path=Path.Combine(Path.GetTempPath(),"Epure-test-"+Guid.NewGuid().ToString("N")+".json");
            try {
                using (var stream=new FileStream(path,FileMode.CreateNew,FileAccess.Write))
                using (var writer=new StreamWriter(stream,new System.Text.UTF8Encoding(false))) writer.Write(json);
                testPhase="reading JSON";
                SendProject(path);
            } catch(Exception ex) {
                Console.Error.WriteLine(ex);
                Result=1;
                Close();
            } finally {
                if (File.Exists(path)) File.Delete(path);
            }
        }
        private string testReport;
        private long savedBytes;
        private string testPhase="initializing";
        private void FinishTest() {
            if (testReport==null || savedBytes==0) return;
            Console.WriteLine(testReport+", verified PDF download ("+savedBytes+" bytes)");
            Result=0;
            BeginInvoke(new Action(Close));
        }
        private void TestDownload(CoreWebView2DownloadStartingEventArgs args) {
            args.Handled=true;
            var op=args.DownloadOperation;
            testPhase="downloading "+args.ResultFilePath;
            string path=Path.Combine(Path.GetTempPath(),"Epure-test-"+Guid.NewGuid().ToString("N")+".pdf");
            args.ResultFilePath=path;
            op.StateChanged+=(sender,e)=>{
                if (op.State==CoreWebView2DownloadState.InProgress) return;
                try {
                    if (op.State!=CoreWebView2DownloadState.Completed)
                        throw new Exception("Test download interrupted: "+op.InterruptReason);
                    byte[] bytes=File.ReadAllBytes(path);
                    if (bytes.Length<5000 || System.Text.Encoding.ASCII.GetString(bytes,0,5)!="%PDF-")
                        throw new InvalidDataException("Unexpected PDF payload.");
                    savedBytes=bytes.Length;
                    FinishTest();
                } catch (Exception ex) {
                    Result=1;
                    Console.Error.WriteLine(ex);
                    BeginInvoke(new Action(Close));
                } finally {
                    if (File.Exists(path)) File.Delete(path);
                }
            };
        }
        private void SaveAs(object sender, CoreWebView2DownloadStartingEventArgs args) {
            if (Program.Test) {TestDownload(args);return;}
            var deferral=args.GetDeferral();
            args.Handled=true;
            BeginInvoke(new Action(()=>{
                try {
                    using(var dialog=new SaveFileDialog()) {
                        string file=Path.GetFileName(args.ResultFilePath);
                        string ext=Path.GetExtension(file).TrimStart('.').ToLowerInvariant();
                        if (Array.IndexOf(new[]{"pdf","svg","png","dxf","stl","json"},ext)<0) {
                            args.Cancel=true;
                            return;
                        }
                        dialog.FileName=file;
                        dialog.DefaultExt=ext;
                        dialog.Filter=ext.ToUpperInvariant()+" (*."+ext+")|*."+ext;
                        dialog.OverwritePrompt=true;
                        if (dialog.ShowDialog(this)==DialogResult.OK) args.ResultFilePath=dialog.FileName;
                        else args.Cancel=true;
                    }
                } finally {deferral.Complete();}
            }));
        }
    }
}

