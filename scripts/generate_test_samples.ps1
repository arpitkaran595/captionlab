# CaptionLab Sample Generator for Verification & Testing
$ErrorActionPreference = "Stop"

$testDir = Join-Path $PSScriptRoot "..\tests"
if (-not (Test-Path $testDir)) {
    New-Item -ItemType Directory -Path $testDir | Out-Null
}

Write-Host "Generating test speech audio with Windows SpeechSynthesizer..."
$speechWav = Join-Path $testDir "speech.wav"
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SetOutputToWaveFile($speechWav)
$synth.Speak("Welcome to CaptionLab. This is a local word level subtitle generator running completely offline.")
$synth.Dispose()

Write-Host "Generating test_speech.mp4 (video + audio)..."
$testVideo = Join-Path $testDir "test_speech.mp4"
ffmpeg -y -f lavfi -i "color=c=0x1e293b:s=1280x720:d=6" -i $speechWav -c:v libx264 -c:a aac -shortest -pix_fmt yuv420p $testVideo

Write-Host "Generating test_no_audio.mp4 (video without audio stream)..."
$noAudioVideo = Join-Path $testDir "test_no_audio.mp4"
ffmpeg -y -f lavfi -i "color=c=0x881337:s=640x360:d=3" -c:v libx264 -pix_fmt yuv420p $noAudioVideo

Write-Host "Generating test_unsupported.txt (invalid format)..."
$unsupportedFile = Join-Path $testDir "test_unsupported.txt"
"This is not a video file." | Out-File -FilePath $unsupportedFile -Encoding utf8

Write-Host "Test samples generated successfully in $testDir!"
