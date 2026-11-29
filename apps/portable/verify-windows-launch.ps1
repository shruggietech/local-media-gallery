# SPDX-License-Identifier: Apache-2.0
param(
    [Parameter(Mandatory)][string]$Executable,
    [Parameter(Mandatory)][string]$SecondFolder,
    [Parameter(Mandatory)][string]$EvidenceDirectory
)

$ErrorActionPreference = 'Stop'
$account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$hosted = $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_OS -eq 'Windows'
$sandbox = $account -ieq "$env:COMPUTERNAME\WDAGUtilityAccount"
if ($env:GALLERY_ISOLATED_DESKTOP -ne '1' -or !($sandbox -or $hosted)) {
    throw 'Explorer input requires an explicitly isolated Windows Sandbox or hosted runner.'
}

$Executable = (Get-Item -LiteralPath $Executable).FullName
$SecondFolder = (Get-Item -LiteralPath $SecondFolder).FullName
$EvidenceDirectory = (New-Item -ItemType Directory -Path $EvidenceDirectory -Force).FullName
$folder = Split-Path -LiteralPath $Executable
$fileName = [IO.Path]::GetFileName($Executable)
$processName = [IO.Path]::GetFileNameWithoutExtension($fileName)
$steps = [Collections.Generic.List[object]]::new()
$gallery = $null

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase, System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;

public static class PortableDesktop {
    [StructLayout(LayoutKind.Sequential)] struct Point { public int x, y; }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int left, top, right, bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Mouse {
        public int x, y;
        public uint data, flags, time;
        public UIntPtr extraInfo;
    }
    [StructLayout(LayoutKind.Sequential)] struct Input { public uint type; public Mouse mouse; }
    [DllImport("user32.dll", SetLastError=true)] static extern uint SendInput(uint count, Input[] inputs, int size);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, IntPtr pid);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint first, uint second, bool attach);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd, ref Point point);
    public static int[] ClientBounds(IntPtr window) {
        Rect client;
        var origin = new Point();
        if (!GetClientRect(window, out client) || !ClientToScreen(window, ref origin))
            throw new InvalidOperationException("Could not locate the foreground browser client area.");
        return new int[] { origin.x, origin.y, client.right, client.bottom };
    }

    public static bool Focus(IntPtr window) {
        if (IsIconic(window)) ShowWindowAsync(window, 9);
        uint current = GetCurrentThreadId();
        uint foreground = GetWindowThreadProcessId(GetForegroundWindow(), IntPtr.Zero);
        bool attached = current != foreground && foreground != 0 && AttachThreadInput(current, foreground, true);
        try {
            SetForegroundWindow(window);
            return GetForegroundWindow() == window;
        } finally {
            if (attached) AttachThreadInput(current, foreground, false);
        }
    }

    public static void Click(IntPtr window, int x, int y, int count) {
        var point = new Point { x = x, y = y };
        if (!SetCursorPos(x, y) || GetForegroundWindow() != window || GetAncestor(WindowFromPoint(point), 2) != window)
            throw new InvalidOperationException("The intended window did not own the pointer and foreground. No mouse input was sent.");
        var clicks = new Input[count * 2];
        for (int i = 0; i < clicks.Length; i++) clicks[i].mouse.flags = i % 2 == 0 ? 2u : 4u;
        if (SendInput((uint)clicks.Length, clicks, Marshal.SizeOf(typeof(Input))) != clicks.Length)
            throw new InvalidOperationException("Windows did not admit the entire mouse input.");
    }
}
'@
$null = [PortableDesktop]::SetProcessDpiAwarenessContext([IntPtr](-4))

function Wait-For([string]$Description, [scriptblock]$Probe, [int]$Seconds = 15) {
    $deadline = [Diagnostics.Stopwatch]::StartNew()
    do {
        try {
            $result = & $Probe
            if ($result) { return $result }
        } catch [Windows.Automation.ElementNotAvailableException] {}
        Start-Sleep -Milliseconds 125
    } while ($deadline.Elapsed.TotalSeconds -lt $Seconds)
    throw "Timed out waiting for $Description."
}

function Find-Control($Window, [string]$Name, $Type) {
    $root = [Windows.Automation.AutomationElement]::FromHandle($Window)
    $byName = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::NameProperty, $Name,
        [Windows.Automation.PropertyConditionFlags]::IgnoreCase)
    $condition = $byName
    if ($Type) {
        $byType = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, $Type)
        $condition = [Windows.Automation.AndCondition]::new($byName, $byType)
    }
    $matches = $root.FindAll([Windows.Automation.TreeScope]::Descendants, $condition)
    foreach ($match in $matches) {
        if ($match.Current.IsEnabled -and !$match.Current.IsOffscreen) { return $match }
    }
}

function Click-Button($Window, [string]$Name) {
    $point = Wait-For "the '$Name' button" {
        $button = Find-Control $Window $Name ([Windows.Automation.ControlType]::Button)
        if ($button) { return $button.GetClickablePoint() }
    }
    [PortableDesktop]::Click($Window, [int]$point.X, [int]$point.Y, 1)
}

function Find-GalleryProcess {
    Get-Process -Name $processName -ErrorAction SilentlyContinue | Where-Object Path -IEQ $Executable
}

function Open-Gallery {
    if (Find-GalleryProcess) { throw 'The extracted executable was already running before the Explorer test.' }
    $shell = New-Object -ComObject Shell.Application
    $shell.Explore($folder)
    $explorer = Wait-For 'the extracted folder in Explorer' {
        foreach ($window in $shell.Windows()) {
            try {
                if ($window.FullName -like '*\explorer.exe' -and $window.Document.Folder.Self.Path -ieq $folder) { return $window }
            } catch [Runtime.InteropServices.COMException] {}
        }
    }
    $window = [IntPtr]([long]$explorer.HWND)
    $entry = $explorer.Document.Folder.ParseName($fileName)
    if (!$entry -or $entry.Path -ine $Executable) { throw 'Explorer did not resolve the exact extracted executable.' }
    $explorer.Document.SelectItem($entry, 29)
    $null = Wait-For 'Explorer foreground' { [PortableDesktop]::Focus($window) } 5
    $point = Wait-For 'the clickable Explorer file entry' {
        $item = Find-Control $window $fileName ([Windows.Automation.ControlType]::ListItem)
        if (!$item) { $item = Find-Control $window $processName ([Windows.Automation.ControlType]::ListItem) }
        if ($item) { return $item.GetClickablePoint() }
    }
    [PortableDesktop]::Click($window, [int]$point.X, [int]$point.Y, 2)
    $process = Wait-For 'the exact executable process' { Find-GalleryProcess }
    if (@($process).Count -ne 1) { throw 'The Explorer double-click must start one executable instance.' }
    $null = $process.Handle
    return $process
}

function Find-BrowserWindow {
    Get-Process -Name 'msedge', 'chrome', 'brave', 'chromium' -ErrorAction SilentlyContinue | Where-Object {
        $_.MainWindowTitle -like 'Local Media Gallery*' -and $_.MainWindowHandle -eq [PortableDesktop]::GetForegroundWindow()
    } | Select-Object -First 1
}

function Observe-AppWindow($Browser) {
    $window = $Browser.MainWindowHandle
    $commandLine = (Get-CimInstance Win32_Process -Filter "ProcessId=$($Browser.Id)").CommandLine
    if ($commandLine -cnotmatch '(?:^|\s)"?--app=http://127\.0\.0\.1:\d+/start/[A-Z2-7]+(?:\s|"|$)' -or
        $commandLine -cnotmatch '(?:^|\s)"?--user-data-dir=') {
        throw 'The foreground window is not running the gallery in a dedicated browser app view.'
    }
    $root = [Windows.Automation.AutomationElement]::FromHandle($window)
    $byTab = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty,
        [Windows.Automation.ControlType]::Tab)
    $tabs = @($root.FindAll([Windows.Automation.TreeScope]::Descendants, $byTab) | Where-Object { !$_.Current.IsOffscreen })
    $address = Find-Control $window 'Address and search bar' ([Windows.Automation.ControlType]::Edit)
    if (!$address) { $address = Find-Control $window 'Search or enter web address' ([Windows.Automation.ControlType]::Edit) }
    if ($tabs.Count -or $address) { throw 'The gallery window displays a browser tab strip or address bar.' }
    return [ordered]@{
        executable = [IO.Path]::GetFileName($Browser.Path); version = [Diagnostics.FileVersionInfo]::GetVersionInfo($Browser.Path).ProductVersion
        windowHandle = $window.ToInt64(); appMode = $true; visibleTabStrips = 0; visibleAddressBars = 0
    }
}

function Save-ImageFrame($Window, [string]$Label, [string]$Color) {
    Click-Button $Window 'red.png'
    $null = Wait-For 'the opened image viewer' { Find-Control $Window 'Close viewer' ([Windows.Automation.ControlType]::Button) }
    $frame = Join-Path $EvidenceDirectory "$Label.png"
    $viewer = [ordered]@{ viewerOpened = $true; expectedColor = $Color; imageExposed = $false; mediaError = $false;
        maxConnectedSamples = 0; file = $null }
    $steps.Add($viewer)
    $null = Wait-For "$Color fixture pixels" {
        if ($Window -ne [PortableDesktop]::GetForegroundWindow()) { return }
        $viewer.imageExposed = [bool](Find-Control $Window 'red.png' ([Windows.Automation.ControlType]::Image))
        $viewer.mediaError = [bool](Find-Control $Window 'Media unavailable. The file may have moved or its format may require a different browser.')
        $bounds = [PortableDesktop]::ClientBounds($Window)
        $client = [Drawing.Rectangle]::new($bounds[0], $bounds[1], $bounds[2], $bounds[3])
        $screen = [Drawing.Rectangle]::Intersect($client, [Windows.Forms.Screen]::FromHandle($Window).Bounds)
        if ($screen.Width -lt 100 -or $screen.Height -lt 100) { throw 'The attributed browser client is too small to capture.' }
        $bitmap = [Drawing.Bitmap]::new($screen.Width, $screen.Height)
        $graphics = [Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.CopyFromScreen($screen.Location, [Drawing.Point]::Empty, $screen.Size)
            $best = 0
            $lastRow = @{}
            for ($y = [int]($screen.Height * 0.2); $y -lt $screen.Height * 0.9; $y += 8) {
                $thisRow = @{}
                $run = 0
                for ($x = [int]($screen.Width * 0.14); $x -lt $screen.Width * 0.86; $x += 8) {
                    $sample = $bitmap.GetPixel($x, $y)
                    if ($sample.$Color -ge 225 -and $sample.G -le 30 -and
                        ($Color -eq 'R' -and $sample.B -le 30 -or $Color -eq 'B' -and $sample.R -le 30)) {
                        $run++
                        if ($run -ge 8) {
                            $thisRow[$x] = 1 + $lastRow[$x]
                            $best = [Math]::Max($best, $thisRow[$x])
                        }
                    } else { $run = 0 }
                }
                $lastRow = $thisRow
            }
            if (!$viewer.file -or $best -gt $viewer.maxConnectedSamples -or $viewer.mediaError) {
                $bitmap.Save($frame, [Drawing.Imaging.ImageFormat]::Png)
                $viewer.file = [IO.Path]::GetFileName($frame)
                $viewer.sha256 = (Get-FileHash -LiteralPath $frame).Hash.ToLowerInvariant()
            }
            $viewer.maxConnectedSamples = [Math]::Max($viewer.maxConnectedSamples, $best)
            if ($viewer.mediaError) { throw 'The visible browser viewer reported that the fixture image was unavailable.' }
            return $best -ge 6
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    }
    Click-Button $Window 'Close viewer'
}

function Find-VideoTimeline($Window) {
    $root = [Windows.Automation.AutomationElement]::FromHandle($Window)
    $slider = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty,
        [Windows.Automation.ControlType]::Slider)
    foreach ($element in $root.FindAll([Windows.Automation.TreeScope]::Descendants, $slider)) {
        $range = $null
        if ($element.TryGetCurrentPattern([Windows.Automation.RangeValuePattern]::Pattern, [ref]$range) -and
            $range.Current.Minimum -eq 0 -and [Math]::Abs($range.Current.Maximum - 4) -lt 0.05) {
            return [pscustomobject]@{ Element = $element; Range = $range }
        }
    }
}

function Play-Video($Window) {
    Click-Button $Window 'silent.mp4'
    $null = Wait-For 'the opened video viewer' { Find-Control $Window 'Close viewer' ([Windows.Automation.ControlType]::Button) }
    $timeline = Wait-For 'the four-second MP4 timeline' { Find-VideoTimeline $Window }
    $play = Find-Control $Window 'Play' ([Windows.Automation.ControlType]::Button)
    if ($timeline.Range.Current.Value -lt 0.2 -and $play) { Click-Button $Window 'Play' }
    $position = Wait-For 'MP4 playback to advance' {
        $value = (Find-VideoTimeline $Window).Range.Current.Value
        if ($value -ge 0.2) { return $value }
    }
    $pause = Find-Control $Window 'Pause' ([Windows.Automation.ControlType]::Button)
    if ($pause) { Click-Button $Window 'Pause' }
    $timeline = Wait-For 'the paused MP4 timeline' { Find-VideoTimeline $Window }
    $seek = 2.5
    if ([Math]::Abs($timeline.Range.Current.Value - $seek) -lt 0.3) { $seek = 1.5 }
    $timeline.Range.SetValue($seek)
    $observed = Wait-For 'the changed MP4 seek position' {
        $value = (Find-VideoTimeline $Window).Range.Current.Value
        if ([Math]::Abs($value - $seek) -lt 0.3) { return $value }
    }
    Click-Button $Window 'Close viewer'
    return [ordered]@{ video = 'silent.mp4'; duration = 4; playbackPosition = $position; seekRequested = $seek; seekObserved = $observed }
}

function Switch-Folder($Window) {
    Click-Button $Window 'Open folder'
    $field = Wait-For 'the folder path field' { Find-Control $Window 'Folder path' ([Windows.Automation.ControlType]::Edit) }
    $field.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue($SecondFolder)
    Click-Button $Window 'Open'
    $null = Wait-For 'the folder dialog to close' { !(Find-Control $Window 'Open' ([Windows.Automation.ControlType]::Button)) }
}

function Quit-Gallery($Window, $Process) {
    Click-Button $Window 'Settings'
    Click-Button $Window 'Quit Local Media Gallery'
    if (!$Process.WaitForExit(10000) -or $Process.ExitCode -ne 0) { throw 'The gallery process did not quit normally.' }
}

$receipt = Join-Path $EvidenceDirectory 'native-launch.json'
$report = [ordered]@{
    environment = if ($sandbox) { 'Windows Sandbox' } else { 'Windows hosted runner' }
    executableSha256 = (Get-FileHash -LiteralPath $Executable).Hash.ToLowerInvariant()
    input = 'Windows SendInput double-click on the exact file item in Explorer'
    steps = $steps
}
try {
    $additionalFailure = $null
    for ($launch = 1; $launch -le 2; $launch++) {
        $gallery = Open-Gallery
        $browser = Wait-For 'the gallery app window in the foreground' { Find-BrowserWindow } 30
        $window = $browser.MainWindowHandle
        $steps.Add([ordered]@{ launch = $launch; galleryPid = $gallery.Id; browserPid = $browser.Id; ordinaryLaunch = $true })
        $steps.Add((Observe-AppWindow $browser))
        Save-ImageFrame $window "native-red-$launch" 'R'
        if ($launch -eq 2) {
            try {
                $steps.Add((Play-Video $window))
                Switch-Folder $window
                Save-ImageFrame $window 'native-blue' 'B'
                $newFile = Join-Path $SecondFolder 'refresh.png'
                if (Test-Path -LiteralPath $newFile) { throw 'The refresh fixture already existed.' }
                Copy-Item -LiteralPath (Join-Path $SecondFolder 'red.png') -Destination $newFile
                Click-Button $window 'Refresh'
                $null = Wait-For 'the added photo after Refresh' { Find-Control $window 'refresh.png' ([Windows.Automation.ControlType]::Button) }
                $steps.Add([ordered]@{ refresh = 'refresh.png appeared after the Refresh command' })
            } catch {
                $additionalFailure = $_
                $steps.Add([ordered]@{ additionalViewerChecksFailed = $_.ToString() })
                if ($window -eq [PortableDesktop]::GetForegroundWindow()) { [Windows.Forms.SendKeys]::SendWait('{ESC}') }
            }
        }
        Quit-Gallery $window $gallery
        $steps.Add([ordered]@{ launch = $launch; exitCode = $gallery.ExitCode })
        $gallery.Dispose()
        $gallery = $null
    }
    if ($additionalFailure) { throw $additionalFailure }
    $report.result = 'pass'
} catch {
    $report.result = 'fail'
    $report.error = $_.ToString()
    throw
} finally {
    if ($gallery) {
        if (!$gallery.HasExited) { $gallery.Kill(); $null = $gallery.WaitForExit(3000) }
        $gallery.Dispose()
    }
    $json = $report | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText($receipt, "$json`n", [Text.UTF8Encoding]::new($false))
}
Write-Output $json
