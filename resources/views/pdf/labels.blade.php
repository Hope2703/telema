<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Étiquettes Telema</title>
<style>
@page { margin: 10mm; }
body { font-family: "DejaVu Sans"; color: #14211B; margin: 0; }
table.sheet { width: 100%; border-collapse: separate; border-spacing: 3mm; page-break-inside: auto; }
td.label { width: 50%; height: 62mm; border: 1.2pt solid #14211B; border-radius: 3mm; padding: 3mm; vertical-align: top; }
tr { page-break-inside: avoid; }
.qr { width: 38mm; height: 38mm; }
.name { font-size: 12pt; font-weight: bold; line-height: 1.15; }
.meta { font-size: 7.5pt; margin-top: 1mm; }
.do { font-size: 9.5pt; font-weight: bold; margin-top: 3mm; line-height: 1.25; }
.code { font-size: 15pt; font-weight: bold; letter-spacing: 1.5pt; }
.small { font-size: 6.5pt; line-height: 1.35; }
.inner { width: 100%; border-collapse: collapse; } .inner td { vertical-align: top; padding: 0; }
</style></head><body>
<table class="sheet">
@foreach ($labels->chunk(2) as $pair)
<tr>
@foreach ($pair as $label)
<td class="label">
  <table class="inner"><tr>
    <td style="width:40mm"><img class="qr" src="{{ $label['qr'] }}" alt="QR"></td>
    <td>
      <div class="name">{{ $label['machine']->name }}</div>
      <div class="meta">{{ $label['machine']->service }}<br>{{ $label['machine']->hospital->name }}</div>
      <div class="do">En panne ?<br>Scannez, c'est tout.</div>
    </td>
  </tr></table>
  <table class="inner" style="margin-top:2mm"><tr>
    <td style="width:40mm"><div class="small">Code sans appareil photo</div><div class="code">{{ $label['machine']->short_code }}</div></td>
    <td class="small">{{ $host }}/signaler<br>@if ($phone)Sans réseau, appelez le <b>{{ $phone }}</b><br>@endif Patient en danger : prévenez d'abord l'équipe soignante.<br>Démonstration non officielle, données fictives</td>
  </tr></table>
</td>
@endforeach
@if ($pair->count() === 1)<td></td>@endif
</tr>
@endforeach
</table>
</body></html>
