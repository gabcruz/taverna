# Instalador do Ateliê: cria atalhos (Área de Trabalho e menu Iniciar) que abrem o app
# numa janela própria do Microsoft Edge ou do Google Chrome. Não baixa nada e não muda nada no sistema.
$ErrorActionPreference = "Stop"
$pasta = Split-Path -Parent $MyInvocation.MyCommand.Path
$html = Join-Path $pasta "index.html"
$icone = Join-Path $pasta "icone.ico"

Write-Host ""
Write-Host "  Ateliê - instalação" -ForegroundColor Red
Write-Host "  -------------------"
Write-Host ""

if (-not (Test-Path -LiteralPath $html)) {
  Write-Host "  Não encontrei o arquivo index.html nesta pasta." -ForegroundColor Yellow
  Write-Host "  Extraia o .zip inteiro (botão direito > Extrair tudo) e rode o instalador de dentro da pasta extraída."
  exit 1
}
if ($pasta -like "*\AppData\Local\Temp\*") {
  Write-Host "  Parece que o instalador foi aberto direto de dentro do .zip." -ForegroundColor Yellow
  Write-Host "  Primeiro extraia: botão direito no .zip > Extrair tudo > escolha uma pasta fixa (ex.: Documentos)."
  Write-Host "  Depois abra a pasta extraída e rode o instalador de lá."
  exit 1
}

# procura o Edge (já vem no Windows) ou o Chrome
$navegador = $null
$candidatos = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
foreach ($c in $candidatos) { if ($c -and (Test-Path -LiteralPath $c)) { $navegador = $c; break } }
if (-not $navegador) {
  foreach ($exe in @("msedge.exe", "chrome.exe")) {
    foreach ($raiz in @("HKLM:", "HKCU:")) {
      try { $v = (Get-ItemProperty -LiteralPath "$raiz\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe" -ErrorAction Stop).'(default)'; if ($v -and (Test-Path -LiteralPath $v)) { $navegador = $v; break } } catch { }
    }
    if ($navegador) { break }
  }
}
if (-not $navegador) {
  Write-Host "  Não encontrei o Microsoft Edge nem o Google Chrome." -ForegroundColor Yellow
  Write-Host "  O Ateliê precisa de um dos dois. Instale o Chrome (ou atualize o Edge) e rode o instalador de novo."
  exit 1
}

$url = ([Uri]$html).AbsoluteUri
$argumentos = "--app=`"$url`" --window-size=1400,900"
$sh = New-Object -ComObject WScript.Shell
$destinos = @([Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("Programs"))
foreach ($d in $destinos) {
  if (-not $d -or -not (Test-Path -LiteralPath $d)) { continue }
  $lnk = $sh.CreateShortcut((Join-Path $d "Ateliê.lnk"))
  $lnk.TargetPath = $navegador
  $lnk.Arguments = $argumentos
  $lnk.WorkingDirectory = $pasta
  if (Test-Path -LiteralPath $icone) { $lnk.IconLocation = "$icone,0" }
  $lnk.Description = "Ateliê: escrita, diário e bíblia do mundo da sua história"
  $lnk.Save()
}

Write-Host "  Pronto! O atalho ""Ateliê"" está na Área de Trabalho e no menu Iniciar." -ForegroundColor Green
Write-Host "  Navegador usado: $([IO.Path]::GetFileNameWithoutExtension($navegador))"
Write-Host ""
Write-Host "  Importante: não mova nem apague esta pasta. Se mover, rode o instalador de novo."
Write-Host "  Pasta do app: $pasta"
Write-Host ""
$abrir = Read-Host "  Abrir o Ateliê agora? (S/n)"
if ($abrir -notmatch "^[nN]") { Start-Process -FilePath $navegador -ArgumentList $argumentos }
