# SPDX-License-Identifier: Apache-2.0
param(
    [Parameter(Mandatory)][string]$Executable,
    [string]$SecondFolder,
    [Parameter(Mandatory)][string]$EvidenceDirectory,
    [ValidateRange(1, 2)][int]$ImageLaunches,
    [string]$QuitButtonLabel = 'Quit'
)

$ErrorActionPreference = 'Stop'
$account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$hosted = $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_OS -eq 'Windows'
$sandbox = $account -ieq "$env:COMPUTERNAME\WDAGUtilityAccount"
if ($env:GALLERY_ISOLATED_DESKTOP -ne '1' -or !($sandbox -or $hosted)) {
    throw 'Explorer input requires an explicitly isolated Windows Sandbox or hosted runner.'
}
$imageOnly = $PSBoundParameters.ContainsKey('ImageLaunches')
if ($imageOnly -and (!$hosted -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted')) {
    throw 'Fresh-profile image verification requires a GitHub-hosted Windows runner.'
}

$Executable = (Get-Item -LiteralPath $Executable).FullName
if (!$imageOnly) {
    if (!$SecondFolder) { throw 'SecondFolder is required for the extended desktop check.' }
    $SecondFolder = (Get-Item -LiteralPath $SecondFolder).FullName
}
$EvidenceDirectory = (New-Item -ItemType Directory -Path $EvidenceDirectory -Force).FullName
$folder = Split-Path -LiteralPath $Executable
$fileName = [IO.Path]::GetFileName($Executable)
$processName = [IO.Path]::GetFileNameWithoutExtension($fileName)
$steps = [Collections.Generic.List[object]]::new()
$gallery = $null

function Initialize-Desktop {
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase, System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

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
    [DllImport("user32.dll", EntryPoint="GetWindowThreadProcessId")] static extern uint GetWindowOwner(IntPtr hwnd, out uint pid);
    delegate bool WindowCallback(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowCallback callback, IntPtr parameter);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int maximum);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint first, uint second, bool attach);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd, ref Point point);
    public static int[] ClientBounds(IntPtr window) {
        Rect client;
        var origin = new Point();
        if (!GetClientRect(window, out client) || !ClientToScreen(window, ref origin))
            throw new InvalidOperationException("Could not locate the foreground browser client area.");
        return new int[] { origin.x, origin.y, client.right, client.bottom };
    }

    public static int[] WindowBounds(IntPtr window) {
        Rect rect;
        if (!GetWindowRect(window, out rect)) throw new InvalidOperationException("Could not locate the foreground browser window.");
        return new int[] { rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top };
    }

    public static IntPtr[] VisibleWindows(uint process) {
        var windows = new List<IntPtr>();
        EnumWindows((window, unused) => {
            uint owner;
            GetWindowOwner(window, out owner);
            if (owner == process && IsWindowVisible(window)) windows.Add(window);
            return true;
        }, IntPtr.Zero);
        return windows.ToArray();
    }

    public static string Title(IntPtr window) {
        var title = new StringBuilder(512);
        GetWindowText(window, title, title.Capacity);
        return title.ToString();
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
}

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
        $clickable = [Windows.Point]::new(0, 0)
        if ($item -and $item.TryGetClickablePoint([ref]$clickable)) { return $clickable }
    }
    [PortableDesktop]::Click($window, [int]$point.X, [int]$point.Y, 2)
    $process = Wait-For 'the exact executable process' { Find-GalleryProcess }
    if (@($process).Count -ne 1) { throw 'The Explorer double-click must start one executable instance.' }
    $null = $process.Handle
    if ($imageOnly) {
        # Avoid targeting a stale Explorer window when opening the same folder again.
        try { $explorer.Quit() } catch { Write-Warning 'Explorer closed before the verification could close its folder.' }
    }
    return $process
}

function Safe-Title($Window) {
    return [PortableDesktop]::Title($Window) -creplace '(?i)(/start/)[A-Z2-7]+', '$1[redacted]'
}

function Find-BrowserWindow($Observation, [int]$GalleryId = 0) {
    $candidates = [Collections.Generic.List[object]]::new()
    $browser = Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe' OR Name='brave.exe' OR Name='chromium.exe'"
    foreach ($process in $browser) {
        $appArgument = [regex]::Match([string]$process.CommandLine, '(?:^|\s)"?--app=http://127\.0\.0\.1:(?<port>\d+)/start/[A-Z2-7]+(?:\s|"|$)')
        $appMode = $appArgument.Success
        $privateProfile = $process.CommandLine -cmatch '(?:^|\s)"?--user-data-dir='
        $childProcess = $process.CommandLine -cmatch '(?:^|\s)"?--type='
        if ($childProcess) { continue }
        $port = if ($appMode) { [int]$appArgument.Groups['port'].Value } else { 0 }
        $ownedListener = $null
        if ($GalleryId -and $appMode -and $privateProfile) {
            $ownedListener = Get-NetTCPConnection -State Listen -LocalAddress '127.0.0.1' -LocalPort $port -ErrorAction SilentlyContinue |
                Where-Object OwningProcess -eq $GalleryId
        }
        $windows = [PortableDesktop]::VisibleWindows($process.ProcessId)
        $candidate = [ordered]@{ pid = $process.ProcessId; parentPid = $process.ParentProcessId; executable = $process.Name;
            appMode = $appMode; dedicatedProfile = $privateProfile; windows = @(foreach ($window in $windows) { Safe-Title $window }) }
        if ($GalleryId) {
            $candidate.loopbackPort = $port
            $candidate.ownedListener = [bool]$ownedListener
        }
        $candidates.Add($candidate)
        if (!$appMode -or !$privateProfile -or ($GalleryId -and !$ownedListener)) { continue }
        foreach ($window in $windows) {
            $title = [PortableDesktop]::Title($window)
            $document = Find-Control $window 'Local Media Gallery' ([Windows.Automation.ControlType]::Document)
            if ($title -notlike '*Local Media Gallery*' -and !$document) { continue }
            $Observation.candidates = $candidates.ToArray()
            return [pscustomobject]@{ Id = $process.ProcessId; Path = $process.ExecutablePath; Window = $window; LoopbackPort = $port }
        }
    }
    $Observation.candidates = $candidates.ToArray()
}

function Get-WindowFrame($Window, [switch]$IncludeChrome) {
    $bounds = if ($IncludeChrome) { [PortableDesktop]::WindowBounds($Window) } else { [PortableDesktop]::ClientBounds($Window) }
    $client = [Drawing.Rectangle]::new($bounds[0], $bounds[1], $bounds[2], $bounds[3])
    $screen = [Drawing.Rectangle]::Intersect($client, [Windows.Forms.Screen]::FromHandle($Window).Bounds)
    if ($screen.Width -lt 100 -or $screen.Height -lt 100) { throw 'The attributed browser client is too small to capture.' }
    $bitmap = [Drawing.Bitmap]::new($screen.Width, $screen.Height)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.CopyFromScreen($screen.Location, [Drawing.Point]::Empty, $screen.Size)
        return $bitmap
    } catch {
        $bitmap.Dispose()
        throw
    } finally { $graphics.Dispose() }
}

function Save-StartupFailure($Observation, [int]$Launch) {
    $foreground = [PortableDesktop]::GetForegroundWindow()
    if ($foreground -eq [IntPtr]::Zero) { return }
    $Observation.foregroundTitle = Safe-Title $foreground
    try {
        $bitmap = Get-WindowFrame $foreground
        try {
            $file = "native-startup-timeout-$Launch.png"
            $bitmap.Save((Join-Path $EvidenceDirectory $file), [Drawing.Imaging.ImageFormat]::Png)
            $Observation.foregroundFrame = $file
        } finally { $bitmap.Dispose() }
    } catch { $Observation.captureError = $_.ToString() }
}

function Test-InDocument($Element) {
    $walker = [Windows.Automation.TreeWalker]::RawViewWalker
    for ($parent = $walker.GetParent($Element); $parent; $parent = $walker.GetParent($parent)) {
        if ($parent.Current.ControlType -eq [Windows.Automation.ControlType]::Document) { return $true }
    }
    return $false
}

function Observe-AppWindow($Browser, [int]$Launch) {
    $window = $Browser.Window
    $root = [Windows.Automation.AutomationElement]::FromHandle($window)
    $observation = [ordered]@{
        launch = $Launch
        executable = [IO.Path]::GetFileName($Browser.Path); version = [Diagnostics.FileVersionInfo]::GetVersionInfo($Browser.Path).ProductVersion
        windowHandle = $window.ToInt64(); appMode = $true; visibleTabStrips = 0; visibleTabItems = 0; visibleAddressBars = 0
    }
    $steps.Add($observation)
    $document = Wait-For 'the gallery document in the attributed window' {
        Find-Control $window 'Local Media Gallery' ([Windows.Automation.ControlType]::Document)
    }
    if ($imageOnly) {
        if ($window -ne [PortableDesktop]::GetForegroundWindow()) { throw 'The gallery window lost foreground before capture.' }
        $frame = Get-WindowFrame $window -IncludeChrome
        try {
            $file = "native-app-$Launch.png"
            $path = Join-Path $EvidenceDirectory $file
            $frame.Save($path, [Drawing.Imaging.ImageFormat]::Png)
            $observation.foregroundFrame = $file
            $observation.foregroundFrameSha256 = (Get-FileHash -LiteralPath $path).Hash.ToLowerInvariant()
        } finally { $frame.Dispose() }
    }

    $documentBounds = $document.Current.BoundingRectangle
    if ($documentBounds.IsEmpty -or $documentBounds.Width -le 0 -or $documentBounds.Height -le 0) {
        throw 'The visible gallery document has no usable bounds.'
    }
    $observation.documentBounds = @($documentBounds.X, $documentBounds.Y, $documentBounds.Width, $documentBounds.Height)
    $screen = [Windows.Forms.Screen]::FromHandle($window).Bounds
    $clip = [Windows.Rect]::Intersect($root.Current.BoundingRectangle,
        [Windows.Rect]::new($screen.X, $screen.Y, $screen.Width, $screen.Height))
    $observation.chromeCandidates = @(
        foreach ($type in @([Windows.Automation.ControlType]::Tab, [Windows.Automation.ControlType]::TabItem, [Windows.Automation.ControlType]::Edit)) {
            $condition = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, $type)
            foreach ($element in $root.FindAll([Windows.Automation.TreeScope]::Descendants, $condition)) {
                $name = $element.Current.Name
                if ($type -eq [Windows.Automation.ControlType]::Edit -and
                    $name -notin @('Address and search bar', 'Search or enter web address', 'Address bar')) { continue }
                $bounds = [Windows.Rect]::Intersect($element.Current.BoundingRectangle, $clip)
                $outside = !$bounds.IsEmpty -and $bounds.Width -gt 0 -and $bounds.Height -gt 0 -and !$documentBounds.IntersectsWith($bounds)
                $visible = !$element.Current.IsOffscreen -and $outside -and !(Test-InDocument $element)
                $safeName = $name -replace '(/start/)[A-Z2-7]+', '$1[redacted]' -replace '[\x00-\x1F\x7F]', ' '
                if ($safeName.Length -gt 100) { $safeName = $safeName.Substring(0, 100) }
                if ($visible) {
                    if ($type -eq [Windows.Automation.ControlType]::Edit) { $observation.visibleAddressBars++ }
                    if ($type -eq [Windows.Automation.ControlType]::Tab) { $observation.visibleTabStrips++ }
                    if ($type -eq [Windows.Automation.ControlType]::TabItem) { $observation.visibleTabItems++ }
                }
                [ordered]@{
                    name = $safeName; type = $type.ProgrammaticName; visibleNativeChrome = $visible
                    bounds = if (!$bounds.IsEmpty) { @($bounds.X, $bounds.Y, $bounds.Width, $bounds.Height) } else { @() }
                }
            }
        }
    )
    if ($observation.visibleTabStrips -or $observation.visibleTabItems -or $observation.visibleAddressBars) {
        throw 'The gallery window displays a browser tab strip or address bar.'
    }
}

function Save-ImageFrame($Window, [string]$Label, [string]$Color) {
    Click-Button $Window 'red.png'
    $null = Wait-For 'the opened image viewer' { Find-Control $Window 'Close viewer' ([Windows.Automation.ControlType]::Button) }
    $frame = Join-Path $EvidenceDirectory "$Label.png"
    $otherChannel = if ($Color -eq 'R') { 'B' } else { 'R' }
    $viewer = [ordered]@{ viewerOpened = $true; expectedColor = $Color; imageExposed = $false; mediaError = $false;
        maxConnectedSamples = 0; file = $null }
    $steps.Add($viewer)
    $null = Wait-For "$Color fixture pixels" {
        if ($Window -ne [PortableDesktop]::GetForegroundWindow()) { return }
        $viewer.imageExposed = [bool](Find-Control $Window 'red.png' ([Windows.Automation.ControlType]::Image))
        $viewer.mediaError = [bool](Find-Control $Window 'Media unavailable. The file may have moved or its format may require a different browser.')
        $bitmap = Get-WindowFrame $Window
        try {
            $best = 0
            $lastRow = @{}
            for ($y = [int]($bitmap.Height * 0.2); $y -lt $bitmap.Height * 0.9; $y += 8) {
                $thisRow = @{}
                $run = 0
                for ($x = [int]($bitmap.Width * 0.14); $x -lt $bitmap.Width * 0.86; $x += 8) {
                    $sample = $bitmap.GetPixel($x, $y)
                    if ($sample.$Color -ge 225 -and $sample.G -le 30 -and $sample.$otherChannel -le 30) {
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
        } finally { $bitmap.Dispose() }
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
    Click-Button $Window $QuitButtonLabel
    if (!$Process.WaitForExit(10000) -or $Process.ExitCode -ne 0) { throw 'The gallery process did not quit normally.' }
}

function Stop-OwnedProcess($Process) {
    if (!$Process.HasExited) {
        $Process.Kill()
        if (!$Process.WaitForExit(3000)) { throw "Process $($Process.Id) did not exit." }
    }
}

function Archive-FreshProfile([string]$Path) {
    $appData = (Get-Item -LiteralPath $env:APPDATA).FullName
    $archive = Join-Path $appData "local-media-gallery-portable-ci-$([guid]::NewGuid())"
    $null = Wait-For 'release of the private browser profile' {
        $profile = Get-Item -LiteralPath $Path
        if (!$profile.PSIsContainer -or $profile.Parent.FullName -ine $appData -or
            $profile.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint) -or (Test-Path -LiteralPath $archive)) {
            throw 'Refusing to move an unexpected gallery profile.'
        }
        try {
            [IO.Directory]::Move($profile.FullName, $archive)
            return $true
        } catch [Management.Automation.MethodInvocationException] {
            if ($_.Exception.InnerException -isnot [IO.IOException]) { throw }
        }
    } 5
}

$receipt = Join-Path $EvidenceDirectory 'native-launch.json'
$report = [ordered]@{
    environment = if ($sandbox) { 'Windows Sandbox' } else { 'Windows hosted runner' }
    executableSha256 = (Get-FileHash -LiteralPath $Executable).Hash.ToLowerInvariant()
    input = 'Windows SendInput double-click on the exact file item in Explorer'
    steps = $steps
}
$browserProcess = $null
$failure = $null
$phase = 'desktop-readiness'
try {
    Initialize-Desktop
    if ($imageOnly) {
        $screen = [Windows.Forms.Screen]::PrimaryScreen
        $report.desktop = [ordered]@{
            interactive = [Environment]::UserInteractive
            session = (Get-Process -Id $PID).SessionId
            width = $screen.Bounds.Width
            height = $screen.Bounds.Height
        }
        if (!$report.desktop.interactive -or !$report.desktop.session -or
            $report.desktop.width -lt 640 -or $report.desktop.height -lt 480) {
            throw 'An interactive Windows desktop of at least 640 by 480 is required.'
        }
    }
    $additionalFailure = $null
    $launchCount = if ($imageOnly) { $ImageLaunches } else { 2 }
    for ($launch = 1; $launch -le $launchCount; $launch++) {
        if ($imageOnly) {
            $phase = 'profile-readiness'
            $profile = Join-Path (Get-Item -LiteralPath $env:APPDATA).FullName 'local-media-gallery-portable'
            if (Test-Path -LiteralPath $profile) { throw 'The gallery profile must be absent before launch.' }
        }
        $phase = 'explorer-launch'
        $gallery = Open-Gallery
        $startup = [ordered]@{ launch = $launch; galleryPid = $gallery.Id; ordinaryLaunch = $true; candidates = @() }
        $steps.Add($startup)
        $phase = 'browser-window'
        try {
            $browser = Wait-For 'a dedicated browser window containing Local Media Gallery' {
                if ($imageOnly) { Find-BrowserWindow $startup $gallery.Id } else { Find-BrowserWindow $startup }
            } 30
            $window = $browser.Window
            $startup.browserPid = $browser.Id
            if ($imageOnly) {
                if (!$browser.Path) { throw 'The attributed browser executable path was unavailable.' }
                $candidateProcess = Get-Process -Id $browser.Id
                $null = $candidateProcess.Handle
                if ($candidateProcess.Path -ine $browser.Path) {
                    $candidateProcess.Dispose()
                    throw 'The attributed browser process changed before its handle was acquired.'
                }
                $browserProcess = $candidateProcess
                $startup.browserExecutable = $browser.Path
                $startup.loopbackPort = $browser.LoopbackPort
                $startup.freshProfile = $true
            }
            $startup.autoFocused = $window -eq [PortableDesktop]::GetForegroundWindow()
            if (!$startup.autoFocused) { $null = Wait-For 'the attributed browser window foreground' { [PortableDesktop]::Focus($window) } 5 }
        } catch {
            if (!$imageOnly) { Save-StartupFailure $startup $launch }
            throw
        }
        $phase = 'app-window-chrome'
        Observe-AppWindow $browser $launch
        $phase = 'image-rendering'
        Save-ImageFrame $window "native-red-$launch" 'R'
        if (!$imageOnly -and $launch -eq 2) {
            $phase = 'extended-viewer-checks'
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
        $phase = 'shutdown'
        Quit-Gallery $window $gallery
        $shutdown = [ordered]@{ launch = $launch; exitCode = $gallery.ExitCode }
        $steps.Add($shutdown)
        $gallery.Dispose()
        $gallery = $null
        if ($imageOnly) {
            $phase = 'profile-cleanup'
            $shutdown.browserClosedByApp = $browserProcess.WaitForExit(5000)
            Stop-OwnedProcess $browserProcess
            $browserProcess.Dispose()
            $browserProcess = $null
            Archive-FreshProfile $profile
            $shutdown.profileArchived = $true
        }
    }
    if ($additionalFailure) { throw $additionalFailure }
    $report.result = 'pass'
} catch {
    $report.result = 'fail'
    $report.error = $_.ToString()
    $report.failurePhase = $phase
    $failure = $_
} finally {
    $cleanupErrors = @(
        foreach ($process in @($gallery, $browserProcess)) {
            if (!$process) { continue }
            try { Stop-OwnedProcess $process } catch { $_.ToString() } finally { $process.Dispose() }
        }
    )
    if ($cleanupErrors.Count) {
        $report.cleanupErrors = $cleanupErrors
        if (!$failure) {
            $report.result = 'fail'
            $report.failurePhase = 'process-cleanup'
            $failure = 'Failed to stop an owned verification process.'
        }
    }
    try {
        $json = $report | ConvertTo-Json -Depth 8
        [IO.File]::WriteAllText($receipt, "$json`n", [Text.UTF8Encoding]::new($false))
    } catch {
        if (!$failure) { throw }
        Write-Warning "Could not write the native verification receipt: $_"
    }
}
if ($failure) { throw $failure }
Write-Output $json
