# Builds the narration track for the tour video from build\video\narration.txt with a local Windows voice (offline),
# fits every line inside its tour slot, and mixes it into the MP4 with ffmpeg.
# Usage: .\scripts\make-narration.ps1 -Video release\AmiT-Experience-Zone-tour.mp4 [-Voice "Microsoft Zira"] [-Rate -1] [-MusicDb -22]
param([string]$Video, [string]$Voice = 'Microsoft Zira', [int]$Rate = -1, [double]$MusicDb = -22, [string]$Work = "$env:TEMP\amit-narration")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory -Force $Work | Out-Null
Get-ChildItem $Work -Filter 'line-*.wav' -ErrorAction SilentlyContinue | Remove-Item -Force

$lines = Get-Content (Join-Path $PSScriptRoot '..\build\video\narration.txt') | Where-Object { $_ -and -not $_.StartsWith('#') } |
  ForEach-Object { $p = $_.Split('|', 2); [pscustomobject]@{ T = [double]$p[0].Trim(); Text = $p[1].Trim() } }
$dur = [double](& ffprobe -v error -show_entries format=duration -of csv=p=0 $Video)

# words to spell out (case-sensitive): AmiT is said "A-M-I-T", not "amity"
$SPELL = [ordered]@{ 'AmiT' = 'AMIT'; 'AMG' = 'AMG'; 'M-I-O-T' = 'MIOT'; 'MES' = 'MES'; 'IoT' = 'IOT'; 'OEE' = 'OEE'; 'SPC' = 'SPC'; 'AGV' = 'AGV'; 'ERP' = 'ERP'; 'AI' = 'AI' }
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice($Voice)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo 24000, ([System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen), ([System.Speech.AudioFormat.AudioChannel]::Mono)
$inputs = @(); $filters = @(); $k = 0
for ($i = 0; $i -lt $lines.Count; $i++) {
  $l = $lines[$i]
  $slot = if ($i + 1 -lt $lines.Count) { $lines[$i + 1].T - $l.T - 0.35 } else { $dur - $l.T - 0.2 }
  # "..." in the script = a light pause (a comma: forced breaks sound choppy). Abbreviations are spelled letter by letter.
  $txt = [Security.SecurityElement]::Escape($l.Text).Replace(' ...', ',').Replace('...', ',').Replace(',,', ',')
  foreach ($kv in $SPELL.GetEnumerator()) { $txt = [regex]::Replace($txt, "\b$([regex]::Escape($kv.Key))\b", "<say-as interpret-as=`"characters`">$($kv.Value)</say-as>") }
  $ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">' + $txt + '</speak>'
  $wav = Join-Path $Work ('line-{0:00}.wav' -f $i)
  $synth.Rate = $Rate
  $synth.SetOutputToWaveFile($wav, $fmt); $synth.SpeakSsml($ssml); $synth.SetOutputToNull()
  $len = [double](& ffprobe -v error -show_entries format=duration -of csv=p=0 $wav)
  $tempo = if ($len -gt $slot) { [Math]::Min(1.08, $len / $slot) } else { 1.0 }   # speed up slightly only if it would overrun
  if ($len / $tempo -gt $slot + 0.05) { Write-Warning ("line at {0}s is too long for its slot: shorten it" -f $l.T) }
  Write-Host ('{0,6:0.0}s  {1,4:0.0}s / slot {2,4:0.0}s  tempo {3:0.00}  {4}' -f $l.T, $len, $slot, $tempo, $l.Text)
  $inputs += '-i', $wav; $k++
  $fo = [Math]::Max(0, $len / $tempo - 0.15)
  # soft edges on every line (no clicks, no hard cuts)
  $filters += "[$k`:a]atempo=$tempo,afade=t=in:d=0.04,afade=t=out:st=$($fo.ToString([cultureinfo]::InvariantCulture)):d=0.15,adelay=$([int]($l.T * 1000)):all=1[a$k]"
}
$synth.Dispose()

# ---- soft music bed, made from plain tones (no copyright): two warm pads crossfade chord to chord every 8.5 s (one per tour stop),
#      Cmaj7 -> Am7 -> Fmaj7 -> G6, with a slight chorus. Sum of the two sin^2 envelopes is constant, so it never pulses or clicks.
$inv = [cultureinfo]::InvariantCulture
function Pad([string]$tt, [double[]]$a, [double[]]$b) {
  $sel = "mod(floor(($tt)/17)\,2)"
  $parts = for ($j = 0; $j -lt 4; $j++) {
    $fq = "if(eq($sel\,0)\,$($a[$j].ToString($inv))\,$($b[$j].ToString($inv)))"
    "sin(2*PI*$fq*t)+0.45*sin(2*PI*$fq*1.004*t)+0.12*sin(4*PI*$fq*t)"
  }
  "pow(sin(PI*mod($tt\,17)/17)\,2)*(" + ($parts -join '+') + ")"
}
$padA = Pad 't' @(130.81, 164.81, 196.00, 246.94) @(87.31, 110.00, 130.81, 164.81)        # Cmaj7 / Fmaj7
$padB = Pad '(t+8.5)' @(110.00, 130.81, 164.81, 196.00) @(98.00, 123.47, 146.83, 196.00)  # Am7 / G6
$music = "aevalsrc=exprs=0.05*($padA+$padB):s=48000:d=$($dur.ToString($inv))"

# voice polish (rumble cut, gentle compression, warmth), music ducks under the voice, then broadcast loudness (-16 LUFS)
$mix = ($filters -join ';') + ';' + ((1..$k | ForEach-Object { "[a$_]" }) -join '') +
       "amix=inputs=$k`:normalize=0,highpass=f=90,lowpass=f=11000,acompressor=threshold=0.18:ratio=1.8:attack=15:release=250," +
       "equalizer=f=200:t=q:w=1:g=1.5,equalizer=f=6500:t=q:w=1.5:g=-2,apad,atrim=0:$dur,asplit=2[vo][vk];" +
       "[$($k + 1):a]lowpass=f=1400,highpass=f=60,volume=$($MusicDb)dB,afade=t=in:d=2,afade=t=out:st=$(($dur - 3).ToString($inv)):d=3[mu];" +
       "[mu][vk]sidechaincompress=threshold=0.02:ratio=4:attack=60:release=600:makeup=1[md];" +
       "[vo][md]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=9[aout]"
$out = [IO.Path]::ChangeExtension($Video, $null).TrimEnd('.') + '-narrated.mp4'
& ffmpeg -hide_banner -loglevel error -y -i $Video @inputs -f lavfi -i $music -filter_complex $mix -map 0:v -map '[aout]' -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $out
if ($LASTEXITCODE) { throw "ffmpeg failed" }
Write-Host "ok: $out"
