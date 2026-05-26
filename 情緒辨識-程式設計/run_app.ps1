# Run app.py using the .venv311 Python interpreter
$venvPython = Join-Path $PSScriptRoot ".venv311\Scripts\python.exe"
if (Test-Path $venvPython) {
    & $venvPython (Join-Path $PSScriptRoot 'app.py')
} else {
    Write-Error ".venv311 not found. Create it with Python 3.11 and install dependencies."
    exit 1
}
