"""Render the shared, script-independent header. --check detects template drift."""
from pathlib import Path
from string import Template
import argparse
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def render(source, config):
    values = {k: html.escape(v, quote=True) for k, v in config.items() if k != 'links'}
    values['links'] = '\n'.join(
        '    <a' + (' class="ec-nav-divider"' if link.get('divider') else '')
        + f' href="{html.escape(link["href"], quote=True)}">'
        + html.escape(link['label']) + '</a>' for link in config['links'])
    return Template(source).substitute(values).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    header = render((ROOT / 'templates/header.html').read_text(),
                    json.loads((ROOT / 'templates/header.json').read_text()))
    changed = []
    for path in (ROOT / 'site').rglob('*.html'):
        text = path.read_text()
        updated, count = re.subn(r'<header class="site-header\b[^\"]*"[^>]*>.*?</header>',
                                lambda _: header, text, count=1, flags=re.S)
        if count and updated != text:
            changed.append(str(path.relative_to(ROOT)))
            if not args.check:
                path.write_text(updated)
    if args.check and changed:
        raise SystemExit('Header template drift: ' + ', '.join(changed))
    print(f'Header template: {len(changed)} page(s) ' + ('need updates' if args.check else 'updated'))


if __name__ == '__main__':
    main()
