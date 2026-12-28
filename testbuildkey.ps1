
param(
    [string]$EnvFile = ".\.env",
    [string]$BuildDir = ".\dist"
)

$ErrorActionPreference = "Stop"

$required = @(
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID"
)

Write-Host "`n=== VERIFICATION FIREBASE DANS .ENV ET DIST ===" -ForegroundColor Cyan

if (!(Test-Path -LiteralPath $EnvFile)) {
    Write-Host "[ERREUR] Fichier .env introuvable : $EnvFile" -ForegroundColor Red
    exit 2
}

if (!(Test-Path -LiteralPath $BuildDir)) {
    Write-Host "[ERREUR] Build introuvable : $BuildDir" -ForegroundColor Red
    exit 2
}

# Lecture du fichier .env
$envValues = @{}

Get-Content -LiteralPath $EnvFile -Encoding UTF8 | ForEach-Object {
    $line = $_.Trim().TrimStart([char]0xFEFF)

    if ($line -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $key = $matches[1]
        $value = $matches[2].Trim()

        if ($value.Length -ge 2 -and (
            ($value.StartsWith('"') -and $value.EndsWith('"')) -or
            ($value.StartsWith("'") -and $value.EndsWith("'"))
        )) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        $envValues[$key] = $value
    }
}

Write-Host "`nFichier source : $((Resolve-Path $EnvFile).Path)"
Write-Host "Variables détectées : $($envValues.Count)"

# Lecture du build
$buildFiles = Get-ChildItem -LiteralPath $BuildDir -Recurse -File |
    Where-Object { $_.Extension -in @(".js", ".html", ".json") }

if (!$buildFiles) {
    Write-Host "[ERREUR] Aucun fichier JS/HTML/JSON trouvé dans dist." -ForegroundColor Red
    exit 2
}

$bundle = ($buildFiles | ForEach-Object {
    [IO.File]::ReadAllText($_.FullName)
}) -join "`n"

$errors = 0

foreach ($key in $required) {
    Write-Host "`n$key" -ForegroundColor Cyan

    if (!$envValues.ContainsKey($key)) {
        Write-Host "[ABSENTE DU .ENV]" -ForegroundColor Red
        $errors++
        continue
    }

    $expected = $envValues[$key]

    if ([string]::IsNullOrWhiteSpace($expected)) {
        Write-Host "[VALEUR VIDE]" -ForegroundColor Red
        $errors++
        continue
    }

    if ($bundle.Contains($expected)) {
        Write-Host "[OK] Valeur présente dans le build." -ForegroundColor Green
    } else {
        Write-Host "[ABSENTE DU BUILD] Valeur non trouvée." -ForegroundColor Red
        $errors++
    }
}

Write-Host "`n========================================" -ForegroundColor Cyan

if ($errors -eq 0) {
    Write-Host "SUCCES : Les 6 variables sont présentes dans .env et dist." -ForegroundColor Green
    exit 0
}

Write-Host "ECHEC : $errors problème(s) détecté(s)." -ForegroundColor Red
exit 1
