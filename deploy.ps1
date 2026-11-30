# ==========================================================================================
#  Pasang Devotional Studio ONLINE (sekali jalan; boleh dijalankan ulang setiap ada update)
#  Cara pakai: klik kanan file ini -> "Run with PowerShell"
#  Atau di PowerShell, dari folder proyek:  powershell -ExecutionPolicy Bypass -File .\deploy.ps1
# ==========================================================================================
# Native programs (gcloud, firebase, npm) print progress on the error stream; we check
# $LASTEXITCODE ourselves instead of stopping on every such line.
$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

$Region  = "asia-southeast2"      # Jakarta
$Service = "devotional-worker"
$Queue   = "devotional"

function Step($text) { Write-Host ""; Write-Host "==> $text" -ForegroundColor Cyan }
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "GAGAL di langkah: $what" -ForegroundColor Red; Read-Host "Tekan Enter untuk menutup"; exit 1 } }
function Need($cmd, $how) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    Write-Host "Program '$cmd' belum terpasang. $how" -ForegroundColor Red
    Read-Host "Tekan Enter untuk menutup"; exit 1
  }
}

# ---------- 0. Cek alat & pengaturan ----------
Step "Memeriksa alat yang dibutuhkan"
Need "gcloud" "Pasang Google Cloud CLI dari https://cloud.google.com/sdk/docs/install lalu buka PowerShell baru."
Need "firebase" "Jalankan: npm.cmd install -g firebase-tools   lalu buka PowerShell baru."
Need "npm" "Pasang Node.js 22 dari https://nodejs.org"

function Read-EnvFile($file) {
  $map = [ordered]@{}
  if (-not (Test-Path $file)) { return $map }
  foreach ($line in Get-Content $file) {
    $t = $line.Trim()
    if ($t -eq "" -or $t.StartsWith("#") -or -not $t.Contains("=")) { continue }
    $i = $t.IndexOf("=")
    $map[$t.Substring(0, $i).Trim()] = $t.Substring($i + 1).Trim()
  }
  return $map
}

$dash = Read-EnvFile "dashboard\.env"
$work = Read-EnvFile "worker\.env"
$Project = $dash["VITE_FIREBASE_PROJECT_ID"]
if (-not $Project) { Write-Host "VITE_FIREBASE_PROJECT_ID belum ada di dashboard\.env" -ForegroundColor Red; Read-Host "Enter untuk menutup"; exit 1 }
foreach ($k in "ALLOWED_EMAILS","FIREBASE_STORAGE_BUCKET","ELEVENLABS_API_KEY","ELEVENLABS_VOICE_ID","PEXELS_API_KEY") {
  if (-not $work[$k]) { Write-Host "$k belum diisi di worker\.env" -ForegroundColor Red; Read-Host "Enter untuk menutup"; exit 1 }
}
Write-Host "Project Firebase: $Project"

# ---------- 1. Login & pilih project ----------
Step "Login Google (browser akan terbuka kalau belum login)"
$acct = gcloud.cmd auth list --filter=status:ACTIVE --format="value(account)" 2>$null
if (-not $acct) { gcloud.cmd auth login; Check "gcloud auth login" }
gcloud.cmd config set project $Project; Check "pilih project"
$ProjectNumber = (gcloud.cmd projects describe $Project --format="value(projectNumber)"); Check "baca nomor project"

Step "Menyalakan layanan Google Cloud yang dipakai (bisa 1-2 menit)"
gcloud.cmd services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com cloudtasks.googleapis.com; Check "enable services"

# ---------- 2. Izin untuk akun server ----------
Step "Memberi izin ke akun server"
$sa = "$ProjectNumber-compute@developer.gserviceaccount.com"
foreach ($role in "roles/cloudtasks.enqueuer","roles/datastore.user","roles/storage.objectAdmin","roles/cloudbuild.builds.builder","roles/logging.logWriter","roles/artifactregistry.writer") {
  gcloud.cmd projects add-iam-policy-binding $Project --member="serviceAccount:$sa" --role=$role --condition=None --quiet | Out-Null; Check "izin $role"
}

# ---------- 3. Antrean (Cloud Tasks): satu pekerjaan dalam satu waktu ----------
Step "Menyiapkan antrean kerja"
gcloud.cmd tasks queues describe $Queue --location=$Region *> $null
if ($LASTEXITCODE -ne 0) {
  gcloud.cmd tasks queues create $Queue --location=$Region --max-concurrent-dispatches=1 --max-attempts=1; Check "buat antrean"
} else {
  gcloud.cmd tasks queues update $Queue --location=$Region --max-concurrent-dispatches=1 --max-attempts=1 | Out-Null; Check "atur antrean"
}

# ---------- 4. Pengaturan worker online (dibuat dari worker\.env) ----------
Step "Menyiapkan pengaturan worker online"
$cloudFile = "worker\env.cloud.yaml"
$secret = $null
if (Test-Path $cloudFile) {
  $m = Select-String -Path $cloudFile -Pattern "^TASKS_SECRET:\s*'(.+)'" | Select-Object -First 1
  if ($m) { $secret = $m.Matches[0].Groups[1].Value }
}
if (-not $secret) { $secret = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N") }

$skip = @("PORT","CHROME_PATH","GOOGLE_APPLICATION_CREDENTIALS","DASHBOARD_ORIGIN","WORK_DIR","SELF_URL","RENDER_CONCURRENCY","TASKS_QUEUE","TASKS_SECRET")
$lines = @()
foreach ($k in $work.Keys) {
  if ($skip -contains $k -or -not $work[$k]) { continue }
  $v = $work[$k].Trim('"').Replace("'", "''")
  $lines += "${k}: '$v'"
}
$lines += "DASHBOARD_ORIGIN: 'https://$Project.web.app,https://$Project.firebaseapp.com,http://localhost:5173'"
$lines += "TASKS_QUEUE: 'projects/$Project/locations/$Region/queues/$Queue'"
$lines += "TASKS_SECRET: '$secret'"
$lines += "RENDER_CONCURRENCY: '4'"
[System.IO.File]::WriteAllLines((Join-Path $PSScriptRoot $cloudFile), [string[]]$lines)   # UTF-8 without BOM

# ---------- 5. Pasang worker di Cloud Run ----------
Step "Memasang worker online (pertama kali bisa 5-15 menit, tunggu saja)"
gcloud.cmd run deploy $Service --source . --region $Region --cpu 4 --memory 8Gi --timeout 1800 --concurrency 10 --max-instances 3 --env-vars-file $cloudFile --allow-unauthenticated --quiet
Check "pasang worker"
$Url = (gcloud.cmd run services describe $Service --region $Region --format="value(status.url)"); Check "baca alamat worker"
Write-Host "Worker online di: $Url" -ForegroundColor Green

# ---------- 6. Pasang dashboard di Firebase Hosting ----------
Step "Membangun dashboard"
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot "dashboard\.env.production"), "VITE_WORKER_URL=$Url`n")
Push-Location dashboard
npm.cmd install --no-audit --no-fund; Check "npm install dashboard"
npm.cmd run build; Check "build dashboard"
Pop-Location

Step "Login Firebase (browser akan terbuka kalau belum login)"
firebase.cmd login
Step "Memasang dashboard online"
firebase.cmd deploy --only hosting --project $Project; Check "pasang dashboard"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host " SELESAI. Buka dashboard di:  https://$Project.web.app" -ForegroundColor Green
Write-Host " (bisa dari laptop atau HP, tanpa menyalakan apa-apa)" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Read-Host "Tekan Enter untuk menutup"
