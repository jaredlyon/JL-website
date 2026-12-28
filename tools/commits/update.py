#!/usr/bin/env python3
import argparse
import re
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen

URL = 'https://github.com/users/jaredlyon/contributions'
TARGET = Path(__file__).resolve().parents[2] / 'desktop/src/data/commits.ts'


class ContributionCalendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.days = {}
        self.tips = {}
        self.current_tip = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'td' and attributes.get('data-date') and attributes.get('id'):
            self.days[attributes['id']] = date.fromisoformat(attributes['data-date'])
        elif tag == 'tool-tip':
            self.current_tip = attributes.get('for')
            if self.current_tip:
                self.tips[self.current_tip] = []

    def handle_data(self, text):
        if self.current_tip:
            self.tips[self.current_tip].append(text)

    def handle_endtag(self, tag):
        if tag == 'tool-tip':
            self.current_tip = None


def parse_days(html, today):
    calendar = ContributionCalendar()
    calendar.feed(html)
    calendar.close()
    days = {}
    for cell, day in calendar.days.items():
        if day >= today:
            continue
        tip = ''.join(calendar.tips.get(cell, ())).strip()
        match = re.match(r'(No|[0-9]+(?:,[0-9]{3})*) contributions?\b', tip)
        if not match or day in days:
            raise ValueError(f'Invalid or duplicate contribution entry for {day}')
        count = match[1]
        days[day] = 0 if count == 'No' else int(count.replace(',', ''))

    ordered = sorted(days.items())
    if not 365 <= len(ordered) <= 366 or any(
        day != today - timedelta(days=len(ordered) - index)
        for index, (day, _) in enumerate(ordered)
    ):
        raise ValueError('Expected a full year of consecutive dates ending yesterday')
    return ordered


def main():
    parser = argparse.ArgumentParser(description='Refresh the public GitHub contribution data.')
    parser.add_argument('--check', action='store_true', help='Print totals without writing the data file.')
    args = parser.parse_args()
    today = datetime.now(timezone.utc).date()
    try:
        with urlopen(URL, timeout=20) as response:
            days = parse_days(response.read().decode('utf-8'), today)
        first, last = days[0][0], days[-1][0]
        counts = [count for _, count in days]
        busiest, peak = max(days, key=lambda item: item[1])
        if not args.check:
            rows = [', '.join(map(str, counts[i:i + 28])) for i in range(0, len(counts), 28)]
            TARGET.write_text(
                "/** Daily contributions from github.com/jaredlyon's public profile, one number per day from FIRST_DAY. Refresh: tools/commits/update.py */\n"
                f"export const FIRST_DAY = '{first}';\n"
                'export const DAILY: readonly number[] = [\n'
                + ''.join(f'  {row},\n' for row in rows)
                + '];\n',
                encoding='utf-8',
            )
        print(f'{first} to {last}: {sum(counts):,} contributions in {len(days)} days; busiest {busiest} ({peak:,})')
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
