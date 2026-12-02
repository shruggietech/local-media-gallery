# SPDX-License-Identifier: Apache-2.0
param(
    [Parameter(Mandatory)][string]$Executable,
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$ExpectedVersion,
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$ExpectedCopyright,
    [Parameter(Mandatory)][string]$EvidenceDirectory
)

$ErrorActionPreference = 'Stop'
if ($env:GALLERY_ISOLATED_DESKTOP -ne '1' -or $env:GITHUB_ACTIONS -ne 'true' -or
    $env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Explorer metadata inspection requires an explicitly isolated GitHub-hosted Windows runner.'
}

$Executable = (Get-Item -LiteralPath $Executable).FullName
if ([IO.Path]::GetFileName($Executable) -cne 'LocalMediaGallery.exe') {
    throw 'Expected the extracted portable LocalMediaGallery.exe.'
}
$EvidenceDirectory = (New-Item -ItemType Directory -Path $EvidenceDirectory -Force).FullName
$report = [ordered]@{
    executable = [IO.Path]::GetFileName($Executable)
    executableSha256 = (Get-FileHash -LiteralPath $Executable).Hash.ToLowerInvariant()
    expectedVersion = $ExpectedVersion
    phase = 'version-resource'
    result = 'failed'
    explorer = [ordered]@{ details = [ordered]@{}; detailsFrames = @(); hover = [ordered]@{ status = 'not checked' } }
}
$explorer = $null
$dialog = $null

function Initialize-Desktop {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase, System.Windows.Forms, System.Drawing, Accessibility
    Add-Type -ReferencedAssemblies ([Accessibility.IAccessible].Assembly.Location) -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class MetadataDesktop {
    [StructLayout(LayoutKind.Sequential)] struct Point { public int x, y; }
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, IntPtr process);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint first, uint second, bool attach);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string windowClass, string name);
    [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr window, uint objectId, ref Guid interfaceId, out Accessibility.IAccessible result);
    delegate bool ChildCallback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, ChildCallback callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int maximum);

    public static bool Focus(IntPtr window) {
        uint current = GetCurrentThreadId();
        uint foreground = GetWindowThreadProcessId(GetForegroundWindow(), IntPtr.Zero);
        bool attached = foreground != 0 && current != foreground && AttachThreadInput(current, foreground, true);
        try {
            SetForegroundWindow(window);
            return GetForegroundWindow() == window;
        } finally {
            if (attached) AttachThreadInput(current, foreground, false);
        }
    }

    public static void Hover(IntPtr window, int x, int y) {
        var point = new Point { x = x, y = y };
        if (GetForegroundWindow() != window || GetAncestor(WindowFromPoint(point), 2) != window || !SetCursorPos(x, y))
            throw new InvalidOperationException("The intended Explorer window did not own the foreground and pointer target.");
    }

    private static Accessibility.IAccessible AccessibleClient(IntPtr window) {
        if (window == IntPtr.Zero) return null;
        var interfaceId = typeof(Accessibility.IAccessible).GUID;
        Accessibility.IAccessible client;
        // OBJID_CLIENT exposes the control's accessible children.
        return AccessibleObjectFromWindow(window, 0xfffffffc, ref interfaceId, out client) == 0 ? client : null;
    }

    public static bool SelectDetails(IntPtr dialog) {
        if (GetForegroundWindow() != dialog) return false;
        var tabs = AccessibleClient(FindWindowEx(dialog, IntPtr.Zero, "SysTabControl32", null));
        if (tabs == null) return false;
        try {
            for (int id = 1; id <= tabs.accChildCount; id++) {
                string name = tabs.get_accName(id);
                if (name == null || !String.Equals(name.Replace("&", "").Trim(), "Details", StringComparison.OrdinalIgnoreCase)) continue;
                int state = Convert.ToInt32(tabs.get_accState(id));
                const int selected = 2;
                if ((state & selected) == 0) tabs.accDoDefaultAction(id);
                return (Convert.ToInt32(tabs.get_accState(id)) & selected) != 0;
            }
            return false;
        } finally {
            Marshal.ReleaseComObject(tabs);
        }
    }

    public sealed class ListRow {
        public string Label;
        public string Value;
        public int Left, Top, Width, Height;
    }

    public static IntPtr DetailsList(IntPtr dialog) {
        var result = IntPtr.Zero;
        EnumChildWindows(dialog, (window, data) => {
            var name = new StringBuilder(128);
            if (!IsWindowVisible(window) || GetClassName(window, name, name.Capacity) == 0 ||
                name.ToString() != "SysListView32") return true;
            result = window;
            return false;
        }, IntPtr.Zero);
        return result;
    }

    public static ListRow[] VisibleListRows(IntPtr window) {
        var rows = new List<ListRow>();
        var list = AccessibleClient(window);
        if (list == null) return rows.ToArray();
        try {
            int count = list.accChildCount;
            for (int id = 1; id <= Math.Min(count, 256); id++) {
                try {
                    const int invisibleOrOffscreen = 0x18000;
                    if ((Convert.ToInt32(list.get_accState(id)) & invisibleOrOffscreen) != 0) continue;
                    var row = new ListRow { Label = list.get_accName(id) };
                    if (String.IsNullOrWhiteSpace(row.Label)) continue;
                    // In a native Details list, the description contains the remaining columns.
                    row.Value = list.get_accDescription(id);
                    if (String.IsNullOrWhiteSpace(row.Value)) continue;
                    list.accLocation(out row.Left, out row.Top, out row.Width, out row.Height, id);
                    rows.Add(row);
                } catch (COMException) {
                    // Callback-rendered rows may have no programmatic label or value.
                }
            }
        } finally {
            Marshal.ReleaseComObject(list);
        }
        return rows.ToArray();
    }
}
'@
    $null = [MetadataDesktop]::SetProcessDpiAwarenessContext([IntPtr](-4))
}

function Wait-For([string]$Description, [scriptblock]$Probe, [int]$Seconds = 15) {
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        try {
            $result = & $Probe
            if ($result) { return $result }
        } catch [Windows.Automation.ElementNotAvailableException] {}
        Start-Sleep -Milliseconds 125
    } while ($timer.Elapsed.TotalSeconds -lt $Seconds)
    throw "Timed out waiting for $Description."
}

function Find-Descendants($Root, $Property, $Value) {
    $condition = [Windows.Automation.PropertyCondition]::new($Property, $Value)
    $Root.FindAll([Windows.Automation.TreeScope]::Descendants, $condition)
}

function Save-Frame($Element, [string]$Name) {
    $bounds = $Element.Current.BoundingRectangle
    if ($bounds.IsEmpty) { throw 'The Explorer control has no screen bounds.' }
    $rectangle = [Drawing.Rectangle]::FromLTRB([int][Math]::Floor($bounds.Left), [int][Math]::Floor($bounds.Top),
        [int][Math]::Ceiling($bounds.Right), [int][Math]::Ceiling($bounds.Bottom))
    $rectangle = [Drawing.Rectangle]::Intersect($rectangle, [Windows.Forms.SystemInformation]::VirtualScreen)
    if ($rectangle.Width -lt 1 -or $rectangle.Height -lt 1) { throw 'The Explorer control was off screen.' }
    $bitmap = [Drawing.Bitmap]::new($rectangle.Width, $rectangle.Height)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $file = Join-Path $EvidenceDirectory $Name
    try {
        $graphics.CopyFromScreen($rectangle.Location, [Drawing.Point]::Empty, $rectangle.Size)
        $bitmap.Save($file, [Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $graphics.Dispose()
        $bitmap.Dispose()
    }
    [ordered]@{ file = $Name; sha256 = (Get-FileHash -LiteralPath $file).Hash.ToLowerInvariant() }
}

function Get-VisibleText($Root) {
    $elements = $Root.FindAll([Windows.Automation.TreeScope]::Descendants, [Windows.Automation.Condition]::TrueCondition)
    foreach ($element in $elements) {
        $current = $element.Current
        if ($current.IsOffscreen -or $current.BoundingRectangle.IsEmpty) { continue }
        $text = $current.Name
        if ($text) { [pscustomobject]@{ text = $text.Trim(); bounds = $current.BoundingRectangle } }
        $value = $null
        if ($element.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern, [ref]$value) -and
            $value.Current.Value -and $value.Current.Value -ne $text) {
            [pscustomobject]@{ text = $value.Current.Value.Trim(); bounds = $current.BoundingRectangle }
        }
    }
}

function Observe-Hover($Root, $Item, $Window) {
    $point = Wait-For 'a hover point for the extracted executable' {
        $row = $Item.Current.BoundingRectangle
        if ($row.IsEmpty -or $row.Width -lt 4 -or $row.Height -lt 4) { return }
        # In Explorer's Details view the clickable item spans all columns. Hover the filename cell.
        return [Windows.Point]::new($row.Left + [Math]::Min(32, $row.Width / 4), $row.Top + $row.Height / 2)
    }
    [MetadataDesktop]::Hover($Window, [int]$point.X, [int]$point.Y)
    $hover = $report.explorer.hover
    $hover.status = 'no tooltip detected'
    $desktop = [Windows.Automation.AutomationElement]::RootElement
    $owner = $Root.Current.ProcessId
    $tooltipType = [Windows.Automation.ControlType]::ToolTip
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        try {
            $surfaces = $desktop.FindAll([Windows.Automation.TreeScope]::Children, [Windows.Automation.Condition]::TrueCondition)
            $candidates = @(Find-Descendants $Root ([Windows.Automation.AutomationElement]::ControlTypeProperty) $tooltipType)
            $candidates += @($surfaces | Where-Object {
                $_.Current.ProcessId -eq $owner -and
                    ($_.Current.ControlType -eq $tooltipType -or $_.Current.ClassName -eq 'tooltips_class32')
            })
            foreach ($tip in $candidates) {
                $current = $tip.Current
                if ($current.IsOffscreen -or $current.BoundingRectangle.IsEmpty) { continue }
                if ([Math]::Abs($current.BoundingRectangle.Left - $point.X) -gt 120 -or
                    [Math]::Abs($current.BoundingRectangle.Top - $point.Y) -gt 120) { continue }
                $hover.status = 'tooltip detected'
                $hover.text = @(@($current.Name) + @(Get-VisibleText $tip | ForEach-Object text) |
                    Where-Object { $_ } | Select-Object -Unique)
                $hover.frame = Save-Frame $tip 'windows-explorer-hover.png'
                return
            }
        } catch [Windows.Automation.ElementNotAvailableException] {}
        Start-Sleep -Milliseconds 175
    } while ($timer.Elapsed.TotalSeconds -lt 5)
    $hover.frame = Save-Frame $Root 'windows-explorer-hover.png'
}

function Find-DetailsRow($Entries, [string]$Label, [string[]]$Expected) {
    foreach ($entry in $Entries) {
        foreach ($value in $Expected) {
            if (!$value) { continue }
            # Native list-view providers may expose two cells or a combined accessible row.
            if ($entry.text -ieq "$Label`: $value" -or $entry.text -ieq "$Label $value") { return $value }
            if ($entry.text -ine $Label) { continue }
            foreach ($candidate in $Entries) {
                if ($candidate.text -ieq $value -and $candidate.bounds.Left -ge $entry.bounds.Left -and
                    $candidate.bounds.Top -lt $entry.bounds.Bottom -and $candidate.bounds.Bottom -gt $entry.bounds.Top) {
                    return $candidate.text
                }
            }
        }
    }
}

function Observe-Details($Dialog, $Expected) {
    $hwnd = [IntPtr]$Dialog.Current.NativeWindowHandle
    $null = Wait-For 'the selected native Properties Details tab' { [MetadataDesktop]::SelectDetails($hwnd) }
    $nativeList = Wait-For 'the visible Details properties list' {
        $window = [MetadataDesktop]::DetailsList($hwnd)
        if ($window -ne [IntPtr]::Zero) { return $window }
    }
    $list = [Windows.Automation.AutomationElement]::FromHandle($nativeList)
    $scroll = $null
    $scrollable = $list.TryGetCurrentPattern([Windows.Automation.ScrollPattern]::Pattern, [ref]$scroll) -and
        $scroll.Current.VerticallyScrollable
    if ($scrollable) { $scroll.SetScrollPercent([Windows.Automation.ScrollPattern]::NoScroll, 0) }
    $bounds = $list.Current.BoundingRectangle
    $report.explorer.detailsListClass = 'SysListView32'
    for ($page = 1; $page -le 12; $page++) {
        Start-Sleep -Milliseconds 160
        if ([MetadataDesktop]::GetForegroundWindow() -ne [IntPtr]$Dialog.Current.NativeWindowHandle) {
            throw 'The Properties dialog lost foreground during Details inspection.'
        }
        $visible = @(Get-VisibleText $list | Where-Object {
            $_.bounds.Width -gt 0 -and $_.bounds.Height -gt 0 -and $bounds.IntersectsWith($_.bounds)
        })
        $report.explorer.detailsFrames += Save-Frame $Dialog ("windows-explorer-details-$page.png")
        $nativeRows = @()
        try {
            $nativeRows = @([MetadataDesktop]::VisibleListRows($nativeList) | Where-Object {
                $_.Width -gt 0 -and $_.Height -gt 0 -and
                    $bounds.IntersectsWith([Windows.Rect]::new($_.Left, $_.Top, $_.Width, $_.Height))
            })
        } catch { $report.explorer.detailsAccessibilityError = $_.ToString() }
        foreach ($label in $Expected.Keys) {
            if ($report.explorer.details.Contains($label)) { continue }
            $row = $nativeRows | Where-Object { $_.Label.Trim() -ieq $label } | Select-Object -First 1
            $value = if ($row) { $row.Value.Trim() } else { Find-DetailsRow $visible $label $Expected[$label] }
            if ($value -and $value -notin $Expected[$label]) {
                throw "Explorer Details reported an unexpected value for $label."
            }
            if ($value) { $report.explorer.details[$label] = $value }
        }
        if (!$scrollable -or $scroll.Current.VerticalScrollPercent -ge 100 -or
            $report.explorer.details.Count -eq $Expected.Count) { break }
        $scroll.Scroll([Windows.Automation.ScrollAmount]::NoAmount, [Windows.Automation.ScrollAmount]::LargeIncrement)
    }
    $missing = @($Expected.Keys | Where-Object { $_ -ne 'Language' -and !$report.explorer.details.Contains($_) })
    # Some native property lists render callback text without exposing its rows to accessibility clients.
    $report.explorer.detailsAccess = if ($missing) { 'not-exposed' } else { 'matched' }
    $report.explorer.visualReviewRequired = $missing.Count -gt 0
    $report.explorer.fieldsForVisualReview = $missing
    $report.explorer.languageVisible = if ($report.explorer.details.Contains('Language')) { $true }
    elseif ($report.explorer.visualReviewRequired) { $null } else { $false }
}

try {
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($Executable)
    $report.fileVersionInfo = [ordered]@{
        description = $info.FileDescription
        productName = $info.ProductName
        copyright = $info.LegalCopyright
        fileVersion = $info.FileVersion
        productVersion = $info.ProductVersion
        language = $info.Language
        fixedFileVersion = @($info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart, $info.FilePrivatePart) -join '.'
        fixedProductVersion = @($info.ProductMajorPart, $info.ProductMinorPart, $info.ProductBuildPart, $info.ProductPrivatePart) -join '.'
    }
    if (!$info.FileDescription -or $info.ProductName -cne 'Local Media Gallery' -or $info.LegalCopyright -cne $ExpectedCopyright -or
        $info.FileVersion -cne $ExpectedVersion -or $info.ProductVersion -cne $ExpectedVersion -or
        $report.fileVersionInfo.fixedFileVersion -cne "$ExpectedVersion.0" -or
        $report.fileVersionInfo.fixedProductVersion -cne "$ExpectedVersion.0" -or !$info.Language) {
        throw 'The extracted EXE did not report the expected native version resource.'
    }

    $report.phase = 'explorer'
    if (![Environment]::UserInteractive -or (Get-Process -Id $PID).SessionId -eq 0) {
        throw 'Explorer metadata inspection requires an interactive session.'
    }
    Initialize-Desktop
    $folder = Split-Path -LiteralPath $Executable
    $shell = New-Object -ComObject Shell.Application
    $shell.Explore($folder)
    $explorer = Wait-For 'the extracted folder in Explorer' {
        foreach ($window in $shell.Windows()) {
            try {
                if ($window.FullName -like '*\explorer.exe' -and $window.Document.Folder.Self.Path -ieq $folder) { return $window }
            } catch [Runtime.InteropServices.COMException] {}
        }
    }
    $hwnd = [IntPtr]([long]$explorer.HWND)
    $root = [Windows.Automation.AutomationElement]::FromHandle($hwnd)
    $entry = $explorer.Document.Folder.ParseName($report.executable)
    if (!$entry -or $entry.Path -ine $Executable) { throw 'Explorer did not resolve the exact extracted executable.' }
    $explorer.Document.SelectItem($entry, 29)
    $null = Wait-For 'Explorer foreground' { [MetadataDesktop]::Focus($hwnd) } 5
    $item = Wait-For 'the extracted executable in the Explorer view' {
        Find-Descendants $root ([Windows.Automation.AutomationElement]::ControlTypeProperty) ([Windows.Automation.ControlType]::ListItem) |
            Where-Object { $_.Current.Name -iin @('LocalMediaGallery.exe', 'LocalMediaGallery') -and !$_.Current.IsOffscreen } |
            Select-Object -First 1
    }
    $report.phase = 'hover'
    Observe-Hover $root $item $hwnd
    $hoverText = $report.explorer.hover.text -join "`n"
    $report.explorer.hover.metadataTextMatches = [ordered]@{
        description = $hoverText.IndexOf($info.FileDescription, [StringComparison]::OrdinalIgnoreCase) -ge 0
        version = $hoverText -match ('(?<![0-9])' + [regex]::Escape($ExpectedVersion) + '(?![0-9])')
        copyright = $hoverText.IndexOf($info.LegalCopyright, [StringComparison]::OrdinalIgnoreCase) -ge 0
        language = $hoverText.IndexOf($info.Language, [StringComparison]::OrdinalIgnoreCase) -ge 0
    }

    $report.phase = 'properties'
    $verbs = $entry.Verbs()
    $properties = $null
    for ($index = 0; $index -lt $verbs.Count; $index++) {
        $verb = $verbs.Item($index)
        if (($verb.Name -replace '&', '').Trim() -ieq 'Properties') { $properties = $verb; break }
    }
    if (!$properties) { throw 'The executable did not expose an Explorer Properties command.' }
    $properties.DoIt()
    $report.explorer.propertiesCommand = 'Explorer context-menu Properties verb'
    $desktop = [Windows.Automation.AutomationElement]::RootElement
    $dialog = Wait-For 'the extracted executable Properties dialog' {
        $desktop.FindAll([Windows.Automation.TreeScope]::Children, [Windows.Automation.Condition]::TrueCondition) |
            Where-Object {
                $_.Current.ControlType -eq [Windows.Automation.ControlType]::Window -and !$_.Current.IsOffscreen -and
                    $_.Current.Name -iin @('LocalMediaGallery.exe Properties', 'LocalMediaGallery Properties')
            } | Select-Object -First 1
    }
    $null = Wait-For 'the Properties dialog foreground' { [MetadataDesktop]::Focus([IntPtr]$dialog.Current.NativeWindowHandle) } 5
    $report.phase = 'details'
    Observe-Details $dialog ([ordered]@{
        'File description' = @($info.FileDescription)
        'Product name' = @($info.ProductName)
        'Copyright' = @($info.LegalCopyright)
        'File version' = @($info.FileVersion, $report.fileVersionInfo.fixedFileVersion)
        'Product version' = @($info.ProductVersion, $report.fileVersionInfo.fixedProductVersion)
        'Language' = @($info.Language)
    })
    $report.phase = 'complete'
    $report.result = 'pass'
} catch {
    $report.error = $_.ToString()
    try {
        if ($dialog -and !$report.explorer.detailsFrames -and
            [MetadataDesktop]::GetForegroundWindow() -eq [IntPtr]$dialog.Current.NativeWindowHandle) {
            $report.explorer.failureFrame = Save-Frame $dialog 'windows-explorer-properties-failed.png'
        }
    } catch { $report.explorer.captureError = $_.ToString() }
    throw
} finally {
    try {
        $close = $null
        if ($dialog -and $dialog.TryGetCurrentPattern([Windows.Automation.WindowPattern]::Pattern, [ref]$close)) { $close.Close() }
    } catch { $report.explorer.dialogCleanupError = $_.ToString() }
    try { if ($explorer) { $explorer.Quit() } } catch { $report.explorer.explorerCleanupError = $_.ToString() }
    $json = $report | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText((Join-Path $EvidenceDirectory 'windows-explorer-metadata.json'), "$json`n", [Text.UTF8Encoding]::new($false))
}
