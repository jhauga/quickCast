# Vendored helpers

Files from other authors, copied unchanged and pinned. `vendor.json` holds the full commit or version and the SHA-256 of each file, and `npm test` fails if a file changes.

| File | Source | Pinned at | Path in source | License |
| --- | --- | --- | --- | --- |
| `ahk2_lib/ComVar.ahk` | [github.com/thqby/ahk2_lib](https://github.com/thqby/ahk2_lib) | `06aed7a1c42f` | `ComVar.ahk` | MIT |
| `ahk2_lib/Promise.ahk` | [github.com/thqby/ahk2_lib](https://github.com/thqby/ahk2_lib) | `06aed7a1c42f` | `Promise.ahk` | MIT |
| `ahk2_lib/WebView2/WebView2.ahk` | [github.com/thqby/ahk2_lib](https://github.com/thqby/ahk2_lib) | `06aed7a1c42f` | `WebView2/WebView2.ahk` | MIT |
| `ahk2_lib/LICENSE` | [github.com/thqby/ahk2_lib](https://github.com/thqby/ahk2_lib) | `06aed7a1c42f` | `LICENSE` | MIT |
| `ahk2_lib/WebView2/64bit/WebView2Loader.dll` | [www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) | `1.0.2903.40` | `build/native/x64/WebView2Loader.dll` | BSD-3-Clause style, Microsoft |
| `ahk2_lib/WebView2/32bit/WebView2Loader.dll` | [www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) | `1.0.2903.40` | `build/native/x86/WebView2Loader.dll` | BSD-3-Clause style, Microsoft |
| `ahk2_lib/WebView2/LICENSE-WebView2Loader.txt` | [www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) | `1.0.2903.40` | `LICENSE.txt` | BSD-3-Clause style, Microsoft |
| `UIA-v2/UIA.ahk` | [github.com/Descolada/UIA-v2](https://github.com/Descolada/UIA-v2) | `2846a9b10518` | `Lib/UIA.ahk` | MIT |
| `UIA-v2/LICENSE` | [github.com/Descolada/UIA-v2](https://github.com/Descolada/UIA-v2) | `2846a9b10518` | `LICENSE` | MIT |

- `ahk2_lib`: WebView2 for AutoHotkey v2, by thqby, with the two files it includes. MIT, see `ahk2_lib/LICENSE`. Its `JSON.ahk` is not used, because it accepts some damaged files without an error. quickCast reads JSON with `laptop/lib/Json.ahk` instead.
- `WebView2Loader.dll`: Microsoft's loader from the `Microsoft.Web.WebView2` NuGet package, version 1.0.2903.40, which is the version `WebView2.ahk` declares. License in `ahk2_lib/WebView2/LICENSE-WebView2Loader.txt`.
- `UIA-v2`: UI Automation for AutoHotkey v2, by Descolada. MIT, see `UIA-v2/LICENSE`. Used to read the browser's address and to work the Cast panel.

To update a file, download it from the pinned source, replace it here, and update `vendor.json` and this table together.
