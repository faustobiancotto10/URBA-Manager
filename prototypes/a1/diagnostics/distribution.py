"""Comparación reproducible de salidas JSONL del mismo motor que usa el visor."""
import csv
import json
import sys
from statistics import mean, pstdev
from pathlib import Path

# Neither a missing event nor an interrupted simulation is an average match.
def load(path):
    with open(path, encoding='utf8') as data:
        rows = [json.loads(line) for line in data if line.startswith('{')]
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
    base, first, spacing, final = [load(path) for path in paths]
    for name, rows in zip(['v12', 'v13a', 'separacion', 'v13'], [base, first, spacing, final]):
        export(rows, folder / (name+'.csv'))
    n = min(map(len, [base, first, spacing, final]))
    print('# Comparación de partidos de Primera\n')
    print('Motor espacial sin render, con verificación del tanteador y los dos fines de tiempo. Cada bloque de cuatro combina un cruce y semilla con cuatro instrucciones del local. Se repiten seis cruces. La versión también forma parte de la semilla interna. No se trata de una muestra representativa de la URBA.\n')
    print(f'## Totales comparables en los primeros {n} partidos\n')
    print('| Registro | V12 | V13 inicial | Sólo ajuste de separación | Candidato |\n|---|---:|---:|---:|---:|')
    for k in 'points TRY CONVERSION PASS OFFLOAD LINE_BREAK long TACKLE BUMP INFRINGEMENT warning YELLOW RED DROP_ATTEMPT MARK KICK_TOUCH pen_TOUCH'.split():
        print('|',k,'|',' | '.join(str(sum(r.get(k,0) for r in group[:n])) for group in [base,first,spacing,final]),'|')
    print(f'\n## Candidato · {len(final)} partidos completos\n')
    print('Desvío poblacional por partido. Posesión y territorio expresan porcentajes del local ponderados por intervalos entre eventos con posesión conocida. El reloj nominal limita esas métricas. Los metros son una aproximación hasta el primer acarreo registrado tras un quiebre. long cuenta esos acarreos de 40 m o más. recycles cuenta retenciones, incluidos reciclajes sin ruck formal. Las infracciones cuentan penales incluida una eventual acción de try penal. Las zonas de infracción corresponden al infractor. Las métricas sin instrumentación se omiten.\n')
    keys = """points TRY CONVERSION_ATTEMPT CONVERSION GOAL_ATTEMPT PENALTY_GOAL
    INFRINGEMENT warning HIGH_TACKLE YELLOW RED PENALTY_TRY MARK freeKick
    DROP_ATTEMPT DROP_GOAL KNOCK_ON FORWARD_PASS adv_PLAY adv_OVER adv_RETURN
    PASS OFFLOAD kicks BOX_KICK kick_EXIT KICK_TOUCH fifty CHARGE_DOWN impact_POST impact_BAR
    pen_TOUCH pen_GOAL pen_TAP pen_SCRUM pen_LINEOUT pen_FIELD
    LINEOUT SCRUM recycles MAUL LINE_BREAK metres long TACKLE tackle_DOMINANT EVASION BUMP HANDOFF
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
