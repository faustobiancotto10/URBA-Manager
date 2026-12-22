"""Comparación reproducible de salidas JSONL del mismo motor que usa el visor."""
import csv
import json
import sys
from statistics import mean, pstdev, median
from pathlib import Path

# Neither a missing event nor an interrupted simulation is an average match.
def load(path):
    with open(path, encoding='utf8') as data:
        if str(path).endswith('.csv'):
            rows = [{key: (val if key in ('style','hash','home','status') else json.loads(val))
                     for key, val in row.items()} for row in csv.DictReader(data)]
        else:
            rows = [json.loads(line) for line in data if line.strip()]
    ids = {r['i'] for r in rows}
    if not rows or ids != set(range(len(rows))):
        raise ValueError(f'{path} tiene índices ausentes o repetidos')
    for r in rows:
        if r['status'] != 'COMPLETED' or r.get('MATCH_END') != 1 or r.get('PERIOD_END') != 2:
            raise ValueError(f"{path} · partido incompleto {r['i']}")
        r['points'] = sum(r['score'].values())
        total = 5*r.get('TRY', 0)+7*r.get('PENALTY_TRY', 0)+2*r.get('CONVERSION', 0)
        total += 3*(r.get('DROP_GOAL', 0)+r.get('PENALTY_GOAL', 0))
        if total != r['points']:
            raise ValueError(f"{path} · tanteador incoherente {r['i']}")
        r['kicks'] = r.get('KICK', 0)+r.get('BOX_KICK', 0)
        r['extraSeconds'] = r.get('extraMs', 0)/1000
    return sorted(rows, key=lambda r:r['i'])


def export(rows, path):
    cols = ['i', 'style', 'home', 'score', 'hash', 'status']
    cols += sorted(set().union(*(r.keys() for r in rows))-set(cols))
    with open(path, 'w', newline='', encoding='utf8') as f:
        writer = csv.DictWriter(f, fieldnames=cols, restval=0, lineterminator='\n')
        writer.writeheader()
        for r in rows:
            writer.writerow({**r, 'score':json.dumps(r['score'], separators=(',', ':'))})


def table(rows, keys):
    out = ['| Registro | Total | Media | Mín | Máx | Desvío | Partidos con evento |',
           '|---|---:|---:|---:|---:|---:|---:|']
    for k in keys:
        values = [r.get(k, 0) for r in rows]
        out.append(f'| {k} | {sum(values):g} | {mean(values):.2f} | {min(values):g} | {max(values):g} | {pstdev(values):.2f} | {sum(v>0 for v in values)} |')
    return '\n'.join(out)


def report(folder, paths):
    folder = Path(folder)
    base, first, spacing, before, final = [load(path) for path in paths]
    if len(before) != len(final):
        raise ValueError('Se necesitan los mismos casos antes y después')
    for a, b in zip(before, final):
        if (a['style'], a['home'], set(a['score'])) != (b['style'], b['home'], set(b['score'])):
            raise ValueError(f"El cruce o el plan cambió en el caso {a['i']}")
    for name, rows in zip(['previo', 'v13'], [before, final]):
        export(rows, folder / (name+'.csv'))
    n = min(map(len, [base, first, spacing, final]))
    print('# Comparación de partidos de Primera\n')
    print('Motor espacial sin render, con verificación del tanteador y los dos fines de tiempo. Cada bloque de cuatro combina un cruce y semilla con cuatro instrucciones del local. Se repiten seis cruces. La versión también forma parte de la semilla interna. No se trata de una muestra representativa de la URBA.\n')
    print(f'## Totales comparables en los primeros {n} partidos\n')
    print('| Registro | V12 | V13 inicial | Sólo ajuste de separación | Antes de calibrar | Candidato |\n|---|---:|---:|---:|---:|---:|')
    for k in 'points TRY CONVERSION PASS OFFLOAD LINE_BREAK long TACKLE BUMP INFRINGEMENT warning YELLOW RED DROP_ATTEMPT MARK KICK_TOUCH pen_TOUCH'.split():
        print('|',k,'|',' | '.join(str(sum(r.get(k,0) for r in group[:n])) for group in [base,first,spacing,before,final]),'|')
    print('\n## Diferencias absolutas de marcador por partido\n')
    print('Se repiten exactamente las semillas, equipos, planes y el modelo V13. Las diferencias se miden sin distinguir local y visitante. En cero cuenta partidos en que al menos un equipo no marcó.\n')
    print('| Grupo | n | Media | Mediana | Desvío | Mín | Máx | En cero | Puntos de ambos por partido |')
    print('|---|---:|---:|---:|---:|---:|---:|---:|---:|')
    pilot = {4*i+j for i in range(6) for j in (0,1)}
    for label, data in [('Previo',before), ('Calibrado',final)]:
        for sample, group in [('todos',data), ('fuera del piloto',[r for r in data if r['i'] not in pilot])]:
            if not group:
                continue
            margins = [max(r['score'].values())-min(r['score'].values()) for r in group]
            shutouts = sum(min(r['score'].values()) == 0 for r in group)
            print(f"| {label} · {sample} | {len(group)} | {mean(margins):.2f} | {median(margins):g} | {pstdev(margins):.2f} | {min(margins)} | {max(margins)} | {shutouts} | {mean(r['points'] for r in group):.2f} |")
    print('\n## Promedios por cruce · local y visitante\n')
    print('| Local | Rival | n | Previo | Calibrado | Pases | Quiebres |')
    print('|---|---|---:|---|---|---|---|')
    for home in sorted({r['home'] for r in final}):
        a, b = [[r for r in data if r['home']==home] for data in (before,final)]
        away, = set(b[0]['score']) - {home}
        scores = [' – '.join(f"{mean(r['score'][t] for r in group):.1f}" for t in (home,away)) for group in (a,b)]
        for key in ('PASS','LINE_BREAK'):
            scores.append(' – '.join(f"{mean(r.get(side+key,0) for r in b):.1f}" for side in ('home_', 'away_')))
        print('|', home, '|',away,'|', len(b), '|', ' | '.join(scores), '|')
    print(f'\n## Candidato · {len(final)} partidos completos\n')
    print('Desvío poblacional por partido. Posesión y territorio expresan porcentajes del local ponderados por intervalos entre eventos con posesión conocida. El reloj nominal limita esas métricas. Los metros son una aproximación hasta el primer acarreo registrado tras un quiebre. long cuenta esos acarreos de 40 m o más. recycles cuenta retenciones, incluidos reciclajes sin ruck formal. Las infracciones cuentan penales incluida una eventual acción de try penal. Las zonas de infracción corresponden al infractor. Las métricas sin instrumentación se omiten.\n')
    keys = """points TRY CONVERSION_ATTEMPT CONVERSION GOAL_ATTEMPT PENALTY_GOAL
    INFRINGEMENT warning HIGH_TACKLE YELLOW RED PENALTY_TRY MARK freeKick
    DROP_ATTEMPT DROP_GOAL KNOCK_ON FORWARD_PASS adv_PLAY adv_OVER adv_RETURN
    PASS OFFLOAD kicks BOX_KICK kick_EXIT KICK_TOUCH fifty CHARGE_DOWN impact_POST impact_BAR
    pen_TOUCH pen_GOAL pen_TAP pen_SCRUM pen_LINEOUT pen_FIELD
    LINEOUT SCRUM recycles MAUL LINE_BREAK metres long TACKLE tackle_DOMINANT combined formed recovery_INTERCEPTION recovery_JACKAL recovery_COUNTER_RUCK EVASION BUMP HANDOFF
    contested JUMP TAP_BACK SPILL kick_RESTART RESTART_self RESTART_mate RESTART_rival
    kick_CHIP CHIP_self CHIP_mate CHIP_rival possession territory SUBSTITUTION extraSeconds
    finish_CONTACT finish_POWER finish_DIVE finish_FALL finish_CORNER finish_REACH finish_RUN_IN finish_PLACE""".split()
    print(table(final, keys))
    print('\n## Instrucciones del local y resultados de ambos equipos\n')
    print('No se atribuye causalidad a estos promedios. El rival también puede patear o marcar.\n')
    print('| Plan | Partidos | Pases | Patadas | Despejes | Tries | Posesión local |\n|---|---:|---:|---:|---:|---:|---:|')
    for style in sorted({r['style'] for r in final}):
        group = [r for r in final if r['style']==style]
        print('|',style,'|',len(group),'|',' | '.join(f"{mean(r.get(k,0) for r in group):.2f}" for k in ['PASS','kicks','kick_EXIT','TRY','possession']),'|')
    print('\n## Eventos por sector\n')
    print(table(final,[key+'_'+zone for key in ['PASS','KICK','BOX_KICK','INFRINGEMENT'] for zone in ['exit','own','opp','finish']]))


if __name__=='__main__':
    report(sys.argv[1], sys.argv[2:])
