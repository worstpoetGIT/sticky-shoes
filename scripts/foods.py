#!/usr/bin/env python3
"""Writes app/src/foodTable.ts: what food contains, for the food log.

  foods.py cofid.xlsx usda-foods.json

cofid.xlsx: "Composition of foods integrated dataset 2021" from gov.uk (Open Government Licence v3.0).
usda-foods.json: USDA FoodData Central as [id, name, kcal, protein, carbohydrate, fat, fibre, ...] for 100 g (public domain).
Which everyday food is which row stands in foods.txt. Needs openpyxl.
"""
import json
import re
import sys
from pathlib import Path

import openpyxl

HERE = Path(__file__).parent
OUT = HERE.parent / 'app/src/foodTable.ts'


def grams(value):
    """Tr: a trace. N: there is some, but nobody measured how much."""
    text = str(value if value is not None else 0).strip().strip('()[]')
    if text in ('', 'Tr'):
        return 0.0
    try:
        return float(text)
    except ValueError:
        return None


def fibre_of(all_of_it, older):
    """The way fibre is counted today, else the older one, which finds a little less. None: nobody measured it."""
    for value in (all_of_it, older):
        if value not in (None, '') and (found := grams(value)) is not None:
            return found
    return None


def cofid(path):
    rows = openpyxl.load_workbook(path, read_only=True, data_only=True)['1.3 Proximates'].iter_rows(min_row=4, values_only=True)
    for row in rows:
        if row[0]:
            # kcal, protein, fat, carbohydrate, fibre
            carbs = grams(row[11])
            # Counted as simple sugar, so that sugar itself would be 105
            yield str(row[1]).strip(), [grams(row[12]), grams(row[9]), grams(row[10]), carbs if carbs is None else min(100.0, carbs), fibre_of(row[25], row[24])]


def usda(path):
    for _, name, kcal, protein, carbs, fat, fibre, *_ in json.loads(Path(path).read_text())['foods']:
        # On labels in Europe the fibre is not a carbohydrate
        yield name, [kcal, protein, fat, None if carbs is None else max(0, carbs - (fibre or 0)), fibre]


# Fibre of everyday food for which its own row has none, from the nearest thing that was measured
FIBRE = {
    'Chapati': 4.8,  # Flour, chapati, brown: 7.9, for as much flour as is in 100 g
    'Chapati, with ghee': 5.2,
    'Greek yogurt, 0%': 0.0,  # Milk has none
    'Skyr': 0.0,
    'Jam': 1.1,  # USDA, Jams and preserves
}

british = {}
for name, values in cofid(sys.argv[1]):
    british.setdefault(name, []).append(values)
american = {}
for name, values in usda(sys.argv[2]):
    american.setdefault(name, values)

wrong = []


def one(source):
    """The five numbers for 100 g. Only the last one, the fibre, may be unknown."""
    kind, _, name = source.strip().partition(':')
    if kind == 'h':  # by hand
        values = [float(x) for x in name.split()]
        return values + [None] * (5 - len(values))
    if kind == 'r':  # cooked weight; grams ingredient; ...
        weight, *parts = name.split(';')
        total = [0.0] * 5
        for part in parts:
            amount, _, what = part.strip().partition(' ')
            for index, value in enumerate(one(what)):
                total[index] = None if value is None or total[index] is None else total[index] + value * float(amount) / float(weight)
        return total
    more = 0
    if kind == 'u' and '+' in name:  # with so much oil in 100 g
        name, oil = name.split('+')
        more = float(oil)
    times = 1
    if '*' in name:
        name, part = name.split('*')
        times = float(part)
    name, _, kcal = name.partition('#')
    found = british.get(name) if kind == 'c' else [american[name]] if name in american else None
    if kcal:  # the same name twice
        found = [values for values in found or [] if values[0] == float(kcal)]
    if not found or None in found[0][:4]:
        near = [other for other in (british if kind == 'c' else american) if other.lower().startswith(name.lower()[: max(6, len(name) // 2)])]
        wrong.append(f'{source.strip()}: {"no numbers" if found else "not there"}. {near[:6]}')
        return [0.0] * 5
    values = [None if value is None else value * times for value in found[0]]
    return [values[0] + 8.99 * more, values[1], values[2] + more, *values[3:]]


def short(value):
    if value is None:
        return ''
    return f'{value:.1f}'.removesuffix('.0')


daily, names = [], set()
for line in (HERE / 'foods.txt').read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    name, each, portion, words, other, source = [part.strip() for part in line.split('|')]
    values = one(source)
    if values[4] is None:
        values[4] = FIBRE.get(name)
    # Energy has to come from somewhere: it catches a wrong row. Alcohol and fibre are not in it.
    sum_up = 4 * values[1] + 9 * values[2] + 3.75 * values[3]
    if abs(values[0] - sum_up) > 25 + 0.12 * values[0]:
        print(f'look at {name}: {values[0]:.0f} kcal, but {sum_up:.0f} from protein, fat and carbohydrate')
    assert name not in names, name
    names.add(name)
    estimate = '~' if source.startswith('r') else ''
    daily.append('|'.join([name + estimate, f'{values[0]:.0f}', *map(short, values[1:]), each, portion, words, other]))

if wrong:
    sys.exit('\n'.join(wrong))

# Weighed with what is thrown away, or nothing one eats like that
SKIP = re.compile(r'weighed|infant|human|, raw, (kernel|skin)|skin only|fat only|rind only|dripping|, dried, raw', re.I)
TIDY = [(', homemade', ''), (' in unsalted water', ''), (', average', ''), (', flesh only', ''), (', retail', ''), (', fortified', ''), (', takeaway', '')]
rest = {}
for name, found in british.items():
    if None in found[0][:4] or SKIP.search(name) or '|' in name:
        continue
    kcal, protein, fat, carbs, _ = found[0]
    if protein * 4 + fat * 9 + carbs * 3.75 > kcal * 1.12 + 12:
        print(f'left out, its numbers contradict each other: {name}, {kcal:.0f} kcal')
        continue
    for old, new in TIDY:
        name = name.replace(old, new)
    rest.setdefault(name.replace('`', "'"), found[0])
table = ['|'.join([name, f'{values[0]:.0f}', *map(short, values[1:])]) for name, values in sorted(rest.items())]

OUT.write_text(f"""// Written by scripts/foods.py. For 100 g: kcal, protein, fat, carbohydrate without fibre, fibre. Fibre is empty when nobody measured it.
// From "McCance and Widdowson's The Composition of Foods Integrated Dataset 2021", Open Government Licence v3.0, and USDA FoodData Central.

/** Everyday food: also the grams of one, the grams of a portion, that in words, and what else it is called. With ~ it is worked out from its ingredients. */
export const DAILY = `{chr(10).join(daily)}`;

/** Everything else */
export const TABLE = `{chr(10).join(table)}`;
""")
print(len(daily), 'everyday foods,', len(table), 'others,', OUT.stat().st_size // 1024, 'KB')
