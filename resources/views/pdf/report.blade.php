<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Rapport mensuel Telema</title>
<style>
@page { margin: 18mm 16mm; } body { font-family: "DejaVu Sans"; color: #14211B; font-size: 9.5pt; line-height: 1.45; }
h1 { font-size: 20pt; margin: 0 0 1mm; } h2 { font-size: 12.5pt; margin: 9mm 0 2mm; } .muted { color: #4C5C54; }
table { width: 100%; border-collapse: collapse; } th { text-align: left; font-size: 8pt; border-bottom: 1pt solid #14211B; padding: 1.5mm 1mm; } td { border-bottom: .4pt solid #C9D3CD; padding: 1.8mm 1mm; } .n { text-align: right; }
.fig td { border: 0; padding: 0 4mm 0 0; vertical-align: top; } .big { font-size: 22pt; font-weight: bold; color: #0B6B4F; line-height: 1.1; }
</style></head><body>
@php($pct = fn ($v) => $v === null ? 'Pas assez de données' : number_format($v * 100, 1, ',', ' ').' %')
@php($hrs = fn ($v) => $v === null ? 'Pas assez de données' : ($v >= 48 ? number_format($v / 24, 1, ',', ' ').' jours' : number_format($v, 1, ',', ' ').' h'))
<h1>Rapport de {{ $month->translatedFormat('F Y') }}</h1>
<div class="muted">{{ $report['scope'] }} · édité le {{ now()->translatedFormat('j F Y') }} · Démonstration non officielle, données fictives</div>
<table class="fig" style="margin-top:8mm"><tr>
<td><div class="big">{{ $report['incidents'] }}</div>pannes signalées</td>
<td><div class="big">{{ $report['closed'] }}</div>remises en service</td>
<td><div class="big" style="{{ $report['recovery']['hours'] === null ? 'font-size:12pt' : '' }}">{{ $hrs($report['recovery']['hours']) }}</div>délai médian de remise en service</td>
</tr></table>
<h2>Par hôpital</h2>
<table><tr><th>Hôpital</th><th class="n">Machines</th><th class="n">Pannes</th><th class="n">dont vitales</th><th class="n">Disponibilité</th><th class="n">Délai médian</th></tr>
@foreach ($report['hospitals'] as $h)
<tr><td>{{ $h['name'] }}<br><span class="muted">{{ $h['city'] }}</span></td><td class="n">{{ $h['machines'] }}</td><td class="n">{{ $h['incidents'] }}</td><td class="n">{{ $h['vital'] }}</td><td class="n">{{ $pct($h['availability']) }}</td><td class="n">{{ $hrs($h['recovery']) }}</td></tr>
@endforeach
</table>
<h2>Pannes par type de machine</h2>
@if ($report['types'])
<table>@foreach ($report['types'] as $type => $count)<tr><td>{{ $type }}</td><td class="n">{{ $count }}</td></tr>@endforeach</table>
@else <p>Aucune panne ce mois-ci.</p> @endif
<h2>Comment lire ces chiffres</h2>
<p>{{ $report['definitions']['availability'] }} Période : le mois du rapport.</p>
<p>Délai de remise en service : de la première alerte à la vérification par le responsable. Il faut au moins {{ config('telema.min_recoveries') }} remises en service pour l'afficher.</p>
</body></html>
