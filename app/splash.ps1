param([Parameter(Mandatory=$true)][string]$StateFile, [int]$ParentId)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$form = New-Object Windows.Forms.Form
$form.Text = 'Friend Patch Console - Starting'
$form.ClientSize = New-Object Drawing.Size(470,160)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.BackColor = '#141210'
$form.ForeColor = '#EEE2CC'
$form.Font = New-Object Drawing.Font('Segoe UI',10)
$title = New-Object Windows.Forms.Label
$title.Text = 'Starting Friend Patch Console'
$title.Font = New-Object Drawing.Font('Segoe UI',14,[Drawing.FontStyle]::Bold)
$title.SetBounds(20,18,430,32)
$status = New-Object Windows.Forms.Label
$status.Text = 'Checking the app setup...'
$status.SetBounds(20,62,430,48)
$progress = New-Object Windows.Forms.ProgressBar
$progress.Style = 'Marquee'
$progress.MarqueeAnimationSpeed = 30
$progress.SetBounds(20,120,430,15)
$form.Controls.AddRange(@($title,$status,$progress))
$script:finished = $false
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 250
$timer.Add_Tick({
    if (Test-Path -LiteralPath "$StateFile.error") {
        try { $status.Text = [IO.File]::ReadAllText("$StateFile.error") } catch { $status.Text = 'App setup failed. Check the startup window for details.' }
        $title.Text = 'Setup could not finish'
        $progress.Visible = $false
        $script:finished = $true
        $timer.Stop()
    } elseif (Test-Path -LiteralPath "$StateFile.done") {
        $script:finished = $true
        $form.Close()
    } elseif (!(Get-Process -Id $ParentId -ErrorAction SilentlyContinue)) {
        $title.Text = 'Setup stopped'
        $status.Text = 'The startup process ended unexpectedly. Close this window and try Start.cmd again.'
        $progress.Visible = $false
        $script:finished = $true
        $timer.Stop()
    } elseif (Test-Path -LiteralPath $StateFile) {
        try { $status.Text = [IO.File]::ReadAllText($StateFile) } catch { }
    }
})
$form.Add_FormClosing({ param($sender,$e) if (!$script:finished) { $e.Cancel = $true } })
$form.Add_Shown({ $timer.Start() })
$form.Add_FormClosed({
    $timer.Dispose()
    Remove-Item -LiteralPath $StateFile,"$StateFile.done","$StateFile.error" -Force -ErrorAction SilentlyContinue
})
[void]$form.ShowDialog()
