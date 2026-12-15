#!/usr/bin/env python3
"""Techuvo reference-catalog scale audit (read-only; does not certify designs)."""
from pathlib import Path
import json, math, sys

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'techuvo-architect'
folder = root / 'public/templates'
report = []

def area(points):
    return abs(sum(a['x']*b['y']-b['x']*a['y'] for a,b in zip(points,points[1:]+points[:1])))/2 if len(points)>=3 else 0

plans = sorted(folder.glob('*.json')) if folder.exists() else []
for file in plans:
    if file.name == 'templates.json': continue
    try: p = json.loads(file.read_text())
    except Exception: continue
    if not isinstance(p, dict) or not isinstance(p.get('levels'),list): continue
    lev = p['levels'][0] if p['levels'] else {}
    rooms = [(s.get('name',''),area(s.get('boundary',[]))) for s in lev.get('spaces',[]) if s.get('visible',True) and s.get('kind')=='interior']
    total = sum(a for _,a in rooms)
    premium = 'premium' in file.stem.lower()
    modern = 'res_modern_estate' in file.name
    issues=[]
    if modern:
        living = [a for n,a in rooms if 'great room' in n.lower() or 'living' in n.lower()]
        if living and max(living) < (55 if premium else 35):
            issues.append(f'Great room {max(living):.1f} m² is undersized for the stated luxury program')
        primary = [a for n,a in rooms if 'primary bedroom' in n.lower()]
        if primary and max(primary) < 25:
            issues.append(f'Primary bedroom {max(primary):.1f} m² is below the design target of 25 m²')
        halls = sum(a for n,a in rooms if 'circulation' in n.lower() or 'gallery' in n.lower() or n.lower().endswith('hall'))
        if total and halls/total > 0.17:
            issues.append(f'{halls/total*100:.0f}% of ground-floor space allocated to hall/circulation (review)')
    report.append((file.name,issues))

out = Path.home()/'Desktop'/'techuvo-template-real-world-scale-audit-v12.txt'
lines=['TECHUVO — REAL-WORLD SPACE PROGRAM REVIEW (V12)',
       'This is a layout review, not a building-code or construction certification.',
       'No saved plans or geometry were changed.','']
flagged=0
for name,issues in report:
    lines.append(name+': '+('REVIEW' if issues else 'No targeted scale warning; not fully validated'))
    if issues: flagged+=1
    for issue in issues:lines.append('  - '+issue)
lines.append(f'\nReviewed {len(report)} template JSONs; {flagged} flagged by specific scale criteria.')
out.write_text('\n'.join(lines)+'\n')
print('SCALE AUDIT:',out)
print('Plans:',len(report),'Flagged by targeted criteria:',flagged)
for n,issues in report:
    if issues:
        print('REVIEW:',n)
        for issue in issues:print(' -',issue)
