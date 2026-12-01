"""Extract general information about each in-scope career from O*NET 31.0 and ESCO v1.1.0.

Writes data/processed/career_about.json, keyed by O*NET-SOC code:

- tasks: task statements, core tasks first, in O*NET's order ({task, core})
- titles: job titles people in the occupation report (O*NET Sample of Reported Titles),
  topped up from the names of the ESCO occupations matched to it when O*NET has few
- preparation: the O*NET job zone (1-5) with its name and O*NET's own education wording,
  which describes what is typical, not what every employer requires
- knowledge: the three knowledge areas O*NET rates most important for the occupation
- related: other in-scope careers O*NET lists as related, most related first

O*NET has no industry or career-progression data, so neither is extracted.

    python -m pipeline.about
"""

import json

import pandas as pd

from pipeline import PROCESSED_DIR
from pipeline.onet import read_onet

OUTPUT = PROCESSED_DIR / 'career_about.json'
MIN_TITLES = 4
MAX_TITLES = 6
KNOWLEDGE_AREAS = 3


def tasks(codes):
    data = read_onet('Task Statements.txt')
    data = data[data['O*NET-SOC Code'].isin(codes)]
    found = {code: [] for code in codes}
    for kind in ('Core', 'Supplemental'):
        for code, task in zip(*(data[data['Task Type'] == kind][c] for c in ('O*NET-SOC Code', 'Task'))):
            found[code].append({'task': task.strip(), 'core': kind == 'Core'})
    return found


def titles(codes):
    reported = read_onet('Sample of Reported Titles.txt')
    esco = pd.read_csv(PROCESSED_DIR / 'esco_occupations.csv', dtype=str)
    found = {}
    for code in codes:
        names = list(dict.fromkeys(reported.loc[reported['O*NET-SOC Code'] == code, 'Reported Job Title'].str.strip()))
        if len(names) < MIN_TITLES:
            extra = esco.loc[esco['onet_soc_code'] == code, 'esco_title'].str.strip().map(lambda t: t[:1].upper() + t[1:])
            names += [t for t in extra if t.lower() not in {n.lower() for n in names}]
        found[code] = names[:MAX_TITLES]
    return found


def preparation(codes):
    zones = read_onet('Job Zones.txt').set_index('O*NET-SOC Code')['Job Zone']
    reference = read_onet('Job Zone Reference.txt').set_index('Job Zone')
    return {
        code: {
            'job_zone': int(zones[code]),
            'name': reference.loc[zones[code], 'Name'],
            'education': reference.loc[zones[code], 'Education'],
        }
        for code in codes
    }


def knowledge(codes):
    data = read_onet('Knowledge.txt')
    data = data[data['O*NET-SOC Code'].isin(codes) & (data['Scale ID'] == 'IM')].copy()
    data['value'] = data['Data Value'].astype(float)
    data = data.sort_values(['O*NET-SOC Code', 'value'], ascending=[True, False])
    return {code: data.loc[data['O*NET-SOC Code'] == code, 'Element Name'].head(KNOWLEDGE_AREAS).tolist() for code in codes}


def related(codes):
    data = read_onet('Related Occupations.txt')
    data = data[data['O*NET-SOC Code'].isin(codes) & data['Related O*NET-SOC Code'].isin(codes)].copy()
    data['index'] = data['Index'].astype(int)
    data = data.sort_values(['O*NET-SOC Code', 'index'])
    return {code: data.loc[data['O*NET-SOC Code'] == code, 'Related O*NET-SOC Code'].tolist() for code in codes}


def build():
    codes = pd.read_csv(PROCESSED_DIR / 'occupations.csv', dtype=str)['onet_soc_code'].tolist()
    parts = {'tasks': tasks(codes), 'titles': titles(codes), 'preparation': preparation(codes),
             'knowledge': knowledge(codes), 'related': related(codes)}
    return {code: {name: part[code] for name, part in parts.items()} for code in codes}


def main():
    about = build()
    OUTPUT.write_text(json.dumps(about, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Wrote {OUTPUT.name} for {len(about)} careers')


if __name__ == '__main__':
    main()
