Add-Type -AssemblyName System.Windows.Forms
$form = New-Object Windows.Forms.Form
$form.Text = 'Friend Patch Console'
$form.FormBorderStyle = 'None'
$form.Width = 880
$form.Height = 540
$bar = New-Object Windows.Forms.FlowLayoutPanel
$bar.AutoSize = $true
$bar.AutoSizeMode = 'GrowAndShrink'
$bar.Anchor = 'None'
$controls = New-Object Windows.Forms.TableLayoutPanel
$controls.Dock = 'Top'
$controls.Height = 54
$controls.Controls.Add($bar,0,0)
$start = New-Object Windows.Forms.Button
$start.Text = 'Open Edge'
$preview = New-Object Windows.Forms.CheckBox
$preview.Text = 'Preview only'
$reports = New-Object Windows.Forms.Button
$reports.Text = 'Dossier'
$update = New-Object Windows.Forms.Button
$update.Text = 'Update'
$stop = New-Object Windows.Forms.Button
$stop.Text = 'Stop'
$stop.Enabled = $false
$sequence = New-Object Windows.Forms.Button
$sequence.Text = 'Start'
$sequence.AutoSize = $true
$sequence.Enabled = $false
$delayLabel = New-Object Windows.Forms.Label
$delayLabel.Text = 'Delay multiplier'
$delayLabel.AutoSize = $true
$delayLabel.ForeColor = '#D4BB92'
$delayLabel.Margin = New-Object Windows.Forms.Padding(10,7,8,0)
$delay = New-Object Windows.Forms.NumericUpDown
$delay.AccessibleName = 'Action delay multiplier (0 is fastest)'
$delay.Maximum = 100
$delay.Width = 74
$delay.Margin = New-Object Windows.Forms.Padding(0,7,8,0)
$delay.BackColor = '#211E1A'
$delay.ForeColor = '#F3DEB7'
$delay.BorderStyle = 'None'
$delay.TextAlign = 'Center'
$delayPanel = New-Object Windows.Forms.FlowLayoutPanel
$delayPanel.AutoSize = $true
$delayPanel.AutoSizeMode = 'GrowAndShrink'
$delayPanel.WrapContents = $false
$delayPanel.MinimumSize = New-Object Drawing.Size(0,34)
$delayPanel.Margin = New-Object Windows.Forms.Padding(12,3,3,3)
$delayPanel.BackColor = '#393027'
# Repaint the native spinner so its mouse and keyboard behavior stays intact.
$delay.Controls[0].Add_Paint({ param($spinner,$paint)
    $g = $paint.Graphics
    $g.Clear($delay.BackColor)
    $g.SmoothingMode = 'AntiAlias'
    $ink = if ($delay.Enabled) { $delayLabel.ForeColor } else { [Drawing.Color]::Gray }
    $pen = [Drawing.Pen]::new($ink,1.2)
    $x = [single]($spinner.Width / 2)
    $y = [single]($spinner.Height / 2)
    $g.DrawLines($pen,[Drawing.PointF[]]@(
        [Drawing.PointF]::new(($x-3),($y-3)),[Drawing.PointF]::new($x,($y-6)),[Drawing.PointF]::new(($x+3),($y-3))
    ))
    $g.DrawLines($pen,[Drawing.PointF[]]@(
        [Drawing.PointF]::new(($x-3),($y+3)),[Drawing.PointF]::new($x,($y+6)),[Drawing.PointF]::new(($x+3),($y+3))
    ))
    $pen.Dispose()
})
$delayPanel.Controls.AddRange(@($delayLabel,$delay))
$bar.Controls.AddRange(@($start,$preview,$sequence,$stop,$reports,$update,$delayPanel))
$sequence.Add_Click({
    $status.Text = 'Starting sequence'
    $sequence.Enabled = $false
    [IO.File]::WriteAllText("$script:stopFile.start",'start')
    $log.AppendText("Start requested. Checking the Devices tab in Edge.`r`n")
})
$stop.Add_Click({
    $status.Text = 'Stopping sequence'
    $sequence.Enabled = $false
    [IO.File]::WriteAllText($script:stopFile,'stop')
    $stop.Enabled = $false
    $log.AppendText("Stopping...`r`n")
})
$log = New-Object Windows.Forms.TextBox
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = 'None'
$log.Dock = 'Fill'
$idleFrames = @('|','/','-','\')
$script:idleFrame = 0
$idlePrompt = 'Waiting on you'
$log.Text = "$($idleFrames[0])  $idlePrompt"
$idleTimer = New-Object Windows.Forms.Timer
$idleTimer.Interval = 160
$idleTimer.Add_Tick({
    $script:idleFrame = ($script:idleFrame + 1) % $idleFrames.Count
    $log.Text = "$($idleFrames[$script:idleFrame])  $idlePrompt"
})
$form.Add_Shown({ $idleTimer.Start() })
$form.Add_FormClosed({ $idleTimer.Dispose() })
$form.BackColor = '#141210'
$form.ForeColor = '#EEE2CC'
$form.Font = New-Object Drawing.Font('Segoe UI',10)
$form.Padding = New-Object Windows.Forms.Padding(20)
$form.MinimumSize = New-Object Drawing.Size(780,430)
$form.StartPosition = 'CenterScreen'
$bar.WrapContents = $false
foreach ($button in @($start,$sequence,$stop,$reports,$update)) {
    $button.FlatStyle = 'Flat'
    $button.FlatAppearance.BorderSize = 0
    $button.BackColor = '#39332C'
    $button.ForeColor = 'White'
    $button.AutoSize = $true
    $button.AutoSizeMode = 'GrowAndShrink'
    $button.MinimumSize = New-Object Drawing.Size(60,34)
    $button.Padding = New-Object Windows.Forms.Padding(8,1,8,1)
}
$sequence.BackColor = '#E1C9A1'
$sequence.ForeColor = '#211C15'
$preview.AutoSize = $true
$preview.Margin = New-Object Windows.Forms.Padding(8,9,12,0)
$title = New-Object Windows.Forms.Label
# The animated eye redraws frequently; buffer its painting to reduce flicker.
[Windows.Forms.Control].GetProperty('DoubleBuffered', [Reflection.BindingFlags]'Instance,NonPublic').SetValue($title, $true, $null)
$title.AccessibleName = 'Window header'
$title.Dock = 'Fill'
$title.Height = 58
$title.Font = New-Object Drawing.Font('Georgia',25,[Drawing.FontStyle]::Bold)
$title.ForeColor = '#E1C9A1'
$status = New-Object Windows.Forms.Label
$status.Text = 'Ready to open Edge'
$status.Dock = 'Top'
$status.Height = 34
$status.TextAlign = 'MiddleCenter'
$status.ForeColor = '#C3AF91'
$log.BackColor = '#211E1A'
$log.ForeColor = '#E8DCC7'
$log.BorderStyle = 'None'
$log.Font = New-Object Drawing.Font('Consolas',10)
$logPanel = New-Object Windows.Forms.Panel
$logPanel.Dock = 'Fill'
$logPanel.Padding = New-Object Windows.Forms.Padding(16)
$logPanel.BackColor = $log.BackColor
$logPanel.Controls.Add($log)
$form.Controls.Add($logPanel)
$form.Controls.Add($controls)
$form.Controls.Add($status)
$header = New-Object Windows.Forms.Panel
$header.Dock = 'Top'
$header.Height = 58
$header.Controls.Add($title)
$title.Add_MouseDown({ param($control,$mouse)
    if ($mouse.Button -eq 'Left') { $script:dragOffset = $mouse.Location; $control.Capture = $true }
})
$title.Add_MouseMove({ param($control,$mouse)
    if ($control.Capture -and $mouse.Button -eq 'Left' -and $script:dragOffset) {
        $form.Left += $mouse.X - $script:dragOffset.X
        $form.Top += $mouse.Y - $script:dragOffset.Y
    }
})
$title.Add_MouseUp({ $title.Capture = $false; $script:dragOffset = $null })
$minimize = New-Object Windows.Forms.Button
$close = New-Object Windows.Forms.Button
$minimize.Text = [char]0x2212
$close.Text = [char]0x00D7
$minimize.AccessibleName = 'Minimize'
$close.AccessibleName = 'Close'
foreach ($button in @($minimize,$close)) {
    $button.Dock = 'Right'
    $button.Width = 48
    $button.FlatStyle = 'Flat'
    $button.FlatAppearance.BorderSize = 0
    $button.FlatAppearance.MouseOverBackColor = '#39332C'
    $button.Font = New-Object Drawing.Font('Segoe UI',16)
    $header.Controls.Add($button)
}
$close.FlatAppearance.MouseOverBackColor = '#694A38'
$minimize.Add_Click({ $form.WindowState = 'Minimized' })
$close.Add_Click({ $form.Close() })
$form.Controls.Add($header)
# Cubic shoulders give each corner the flatter curve of a squircle.
function Set-Squircle($control, [int]$radius) {
    $w = $control.Width
    $h = $control.Height
    $r = [Math]::Min($radius,[Math]::Min($w,$h)/2)
    if ($r -lt 1) { return }
    $path = New-Object Drawing.Drawing2D.GraphicsPath
    $path.AddLine($r,0,$w-$r,0)
    $path.AddBezier($w-$r,0,$w,0,$w,0,$w,$r)
    $path.AddLine($w,$r,$w,$h-$r)
    $path.AddBezier($w,$h-$r,$w,$h,$w,$h,$w-$r,$h)
    $path.AddLine($w-$r,$h,$r,$h)
    $path.AddBezier($r,$h,0,$h,0,$h,0,$h-$r)
    $path.AddLine(0,$h-$r,0,$r)
    $path.AddBezier(0,$r,0,0,0,0,$r,0)
    $path.CloseFigure()
    $old = $control.Region
    $control.Region = New-Object Drawing.Region($path)
    $path.Dispose()
    if ($old) { $old.Dispose() }
}
foreach ($surface in @($form,$logPanel,$start,$sequence,$stop,$reports,$update,$minimize,$close,$delayPanel)) {
    $surface.Tag = if ($surface -eq $form) { 32 } elseif ($surface -eq $logPanel) { 20 } else { 12 }
    $surface.Add_SizeChanged({ param($sender,$eventArgs) Set-Squircle $sender $sender.Tag })
    Set-Squircle $surface $surface.Tag
}

$script:eyeOpen = 1.0
$blinkClock = New-Object Diagnostics.Stopwatch
$blinkTimer = New-Object Windows.Forms.Timer
$blinkTimer.Interval = Get-Random -Minimum 5000 -Maximum 9001
$blinkTimer.Add_Tick({
    if (!$blinkClock.IsRunning) {
        $blinkClock.Restart()
        $blinkTimer.Interval = 33
    }
    $ms = $blinkClock.ElapsedMilliseconds
    if ($ms -lt 650) {
        $script:eyeOpen = (1 + [Math]::Cos([Math]::PI * $ms / 650)) / 2
    } elseif ($ms -lt 900) {
        $script:eyeOpen = 0.0
    } elseif ($ms -lt 2000) {
        $script:eyeOpen = (1 - [Math]::Cos([Math]::PI * ($ms - 900) / 1100)) / 2
    } else {
        $script:eyeOpen = 1.0
        $blinkClock.Reset()
        $blinkTimer.Interval = Get-Random -Minimum 5000 -Maximum 9001
    }
    $title.Invalidate()
})
$form.Add_Shown({ $blinkTimer.Start() })
$form.Add_FormClosed({ $blinkTimer.Dispose() })
$script:gazeX = 0.0
$script:gazeY = 0.0
$gazeTimer = New-Object Windows.Forms.Timer
$gazeTimer.Interval = 16
$gazeTimer.Add_Tick({
    if ($form.WindowState -eq 'Minimized') { return }
    $cursor = $header.PointToClient([Windows.Forms.Cursor]::Position)
    $dx = $cursor.X - $header.ClientSize.Width / 2
    $dy = $cursor.Y - $header.ClientSize.Height / 2
    $distance = [Math]::Max(140,[Math]::Sqrt($dx * $dx + $dy * $dy))
    $stepX = (6 * $dx / $distance - $script:gazeX) * 0.34
    $stepY = (3 * $dy / $distance - $script:gazeY) * 0.34
    if ([Math]::Abs($stepX) + [Math]::Abs($stepY) -gt 0.015) {
        $script:gazeX += $stepX
        $script:gazeY += $stepY
        $title.Invalidate()
    }
})
$form.Add_Shown({ $gazeTimer.Start() })
$form.Add_FormClosed({ $gazeTimer.Dispose() })
$title.Add_Paint({ param($control,$paint)
    $g = $paint.Graphics
    $g.SmoothingMode = 'AntiAlias'
    $g.TranslateTransform(($header.ClientSize.Width / 2 - $control.Left - 20),($control.Height / 2 - 22))
    $pen = New-Object Drawing.Pen($control.ForeColor,1.6)
    $lid = 10 * $script:eyeOpen
    $g.DrawPolygon($pen,[Drawing.PointF[]]@([Drawing.PointF]::new(5,22),[Drawing.PointF]::new(20,(22-$lid)),[Drawing.PointF]::new(35,22),[Drawing.PointF]::new(20,(22+$lid))))
    if ($lid -gt 1) {
        $pupilX = 20 + $script:gazeX
        $pupilY = 22 + $script:gazeY * $script:eyeOpen
        $pen.Color = '#F3CB88'
        $g.DrawEllipse($pen,[single]($pupilX-3.5),[single]($pupilY-3.5*$script:eyeOpen),[single]7,[single](7*$script:eyeOpen))
        $g.FillEllipse([Drawing.Brushes]::Cornsilk,[single]($pupilX-1),[single]($pupilY-$script:eyeOpen),[single]2,[single](2*$script:eyeOpen))
    }
    $pen.Color = $control.ForeColor
    # Keep the scar aligned with the center of the eyelids.
    $topLid = 22 - $lid
    $bottomLid = 22 + $lid
    $g.DrawLine($pen,[single]20,[single]($topLid - 8),[single]20,[single]($topLid + 2))
    $g.DrawLine($pen,[single]20,[single]($bottomLid - 2),[single]20,[single]($bottomLid + 8))
    $pen.Dispose()
})
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 400
$script:updating = $false
$script:restartPending = $false
$update.Add_Click({
    if ($idleTimer.Enabled) { $idleTimer.Stop(); $log.Clear() }
    $script:job = Start-Job -ErrorAction SilentlyContinue -ErrorVariable updateError -ScriptBlock {
        param($appDir,$restartOnly)
        if (!$restartOnly) {
            $repo = Split-Path -Parent $appDir
            $env:GIT_TERMINAL_PROMPT = '0'
            $env:GCM_INTERACTIVE = 'never'
            if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) { throw 'Git is required to update this app.' }
            if (!(Test-Path -LiteralPath (Join-Path $repo '.git'))) { throw 'Open the app from its Git checkout to use Update.' }
            $changes = & git.exe -C $repo status --porcelain --untracked-files=no 2>&1
            if ($LASTEXITCODE) { throw ($changes -join [Environment]::NewLine) }
            if ($changes) { throw 'Save or commit your local changes before updating.' }
            $before = & git.exe -C $repo rev-parse HEAD
            & git.exe -C $repo -c http.lowSpeedLimit=1 -c http.lowSpeedTime=30 fetch --quiet 2>&1 | ForEach-Object { "$_" }
            if ($LASTEXITCODE) { throw 'Could not download updates. See the Git output above.' }
            & git.exe -C $repo merge --ff-only --no-autostash --no-overwrite-ignore '@{upstream}' 2>&1 | ForEach-Object { "$_" }
            if ($LASTEXITCODE) { throw 'Could not apply the update. See the Git output above.' }
            if ($before -eq (& git.exe -C $repo rev-parse HEAD)) { return }
        }
        'Restarting with the updated app'
        & (Join-Path $PSHOME 'powershell.exe') -NoProfile -ExecutionPolicy Bypass -File (Join-Path $appDir 'launch.ps1') 2>&1 |
            ForEach-Object { "$_" }
        if ($LASTEXITCODE) { throw 'The update is installed. Click Update to retry the restart.' }
    } -ArgumentList $PSScriptRoot,$script:restartPending
    if (!$job) {
        $status.Text = 'Could not start the update'
        $log.AppendText("$updateError`r`n")
        return
    }
    $status.Text = 'Checking for updates'
    $start.Enabled = $false
    $update.Enabled = $false
    $script:updating = $true
    $timer.Start()
})
$start.Add_Click({
    if ($idleTimer.Enabled) { $idleTimer.Stop(); $log.Clear() }
    $status.Text = 'Opening Edge'
    $start.Enabled = $false
    $update.Enabled = $false
    $preview.Enabled = $false
    $delay.Enabled = $false
    $log.AppendText("`r`nOpening Edge...`r`n")
    $script:stopFile = Join-Path $env:TEMP (([guid]::NewGuid().ToString()) + ".stop")
    $stop.Enabled = $true
    $script:job = Start-Job -ScriptBlock {
        param($worker,$previewMode,$signal,$delayMultiplier)
        & $worker $previewMode $signal $delayMultiplier
    } -ArgumentList "$PSScriptRoot\run.ps1",$preview.Checked,$script:stopFile,([int]$delay.Value)
    $timer.Start()
})
$timer.Add_Tick({
    $done = $job.State -in 'Completed','Failed','Stopped'
    if ($script:updating) {
        foreach ($line in @(Receive-Job $job -ErrorAction Continue 2>&1)) {
            $log.AppendText("$line`r`n")
            if ($line -eq 'Restarting with the updated app') {
                $status.Text = "$line"
                $script:restartPending = $true
            }
        }
        if (!$done) { return }
        $succeeded = $job.State -eq 'Completed'
        Remove-Job $job
        $timer.Stop()
        $script:updating = $false
        if ($succeeded -and $script:restartPending) { $form.Close(); return }
        $status.Text = if ($succeeded) { 'Already up to date' } else { 'Update stopped - see log' }
        $update.Enabled = $true
        $start.Enabled = !$script:restartPending
        return
    }
    foreach ($line in @(Receive-Job $job 2>&1)) {
        $log.AppendText("$line`r`n")
        switch -Regex ("$line") {
            '^Waiting for the NinjaOne Devices page' { $status.Text = 'Waiting for the Devices page' }
            '^Set your device filters' { $status.Text = 'Waiting for you to start' }
            '^Checking the Edge driver' { $status.Text = 'Connecting to Edge' }
            '^Pass: os$' { $status.Text = 'Pass 1 of 3   /   OS patches' }
            '^Pass: software$' { $status.Text = 'Pass 2 of 3   /   Software patches' }
            '^Pass: unfiltered$' { $status.Text = 'Pass 3 of 3   /   Final check' }
            '^Patch dialog mismatch' { $status.Text = "$line" }
            '^All three passes finished\.' { $status.Text = 'Sequence complete' }
            '^All three passes finished with' { $status.Text = 'Finished with skipped patches - see Dossier' }
        }
        if ($line -eq 'Set your device filters, then click Start.' -and $stop.Enabled -and !$done) { $sequence.Enabled = $true }
    }
    if ($done) {
        if (Test-Path -LiteralPath $script:stopFile) { $status.Text = 'Stopped' }
        elseif ($job.State -eq 'Failed') { $status.Text = 'Sequence stopped - see log' }
        $stop.Enabled = $false
        if (Test-Path -LiteralPath $script:stopFile) { Remove-Item -LiteralPath $script:stopFile }
        $sequence.Enabled = $false
        if (Test-Path -LiteralPath "$script:stopFile.start") { Remove-Item -LiteralPath "$script:stopFile.start" }
        Remove-Job $job
        $timer.Stop()
        $start.Enabled = $true
        $update.Enabled = $true
        $preview.Enabled = $true
        $delay.Enabled = $true
        if ($script:closePending) { $form.Close() }
    }
})
$reports.Add_Click({
    $dir = Join-Path $PSScriptRoot 'reports'
    if (Test-Path -LiteralPath $dir -PathType Container) { Invoke-Item -LiteralPath $dir }
    else { [Windows.Forms.MessageBox]::Show('No reports yet.') }
})
$form.Add_FormClosing({param($sender,$eventArgs)
    if ($script:updating) {
        $eventArgs.Cancel = $true
    } elseif ($timer.Enabled) {
        $eventArgs.Cancel = $true
        $script:closePending = $true
        if ($stop.Enabled) { $stop.PerformClick() }
        $status.Text = 'Stopping before closing'
    }
})
[void]$form.ShowDialog()
