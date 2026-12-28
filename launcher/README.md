# XI MOD 启动器（Windows）

`ViceModLauncher.cs` 是 XI MOD 的 Windows 无控制台启动器源码（C# / .NET Framework 4.x WinForms）：

1. 定位同目录 `runtime\node.exe`（或系统/同目录 `node.exe`）；
2. 以随机本地端口与随机访问令牌启动 `server.js`；
3. 等待 `VICEMOD_READY` 后打开应用窗口；
4. 退出时清理自己启动的 Node 子进程。

启动器不包含任何业务逻辑、Mod 下载或账号密钥；所有功能都在 `server.js` / `lib/` / `public/` 中，可审计。

## 构建

在 Windows 上使用 .NET Framework 4.x 自带的 `csc.exe`（无需 Visual Studio）：

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build_launcher.ps1
```

等价命令：

```powershell
& 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' /nologo /target:winexe /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /out:"XI MOD.exe" "launcher\ViceModLauncher.cs"
```

编译产物 `XI MOD.exe` 放在仓库根目录，`scripts/build_release.py` 会将它打进 Windows 发布包。

## 自检

```powershell
$env:VICEMOD_LAUNCHER_SELFTEST = '1'
& '.\XI MOD.exe'
```

输出 `VICEMOD_SELFTEST_OK ...` 表示启动器能启动本地服务并读取版本。

## 许可

MIT，与项目其他源码一致。启动器源码中的版本号需与 `package.json`、`lib/v2.js`、`public/v2.html` 保持一致（`npm run check` 会校验）。