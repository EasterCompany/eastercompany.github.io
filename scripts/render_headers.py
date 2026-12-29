"""Render the shared, script-independent header. --check detects template drift."""
from pathlib import Path
from string import Template
import argparse
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def render(source, config, icons):
    values = {k: html.escape(v, quote=True) for k, v in config.items()
              if isinstance(v, str)}

    def entry(link):
        label = html.escape(link['label'])
        href = html.escape(link['href'], quote=True)
        if link.get('image'):
            image = html.escape(link['image'], quote=True)
            icon = f'<img class="ec-nav-image" src="{image}" alt="" width="32" height="32">'
        else:
            # Shapes are trusted repository assets, never supplied by a visitor.
            shape = icons[link['icon']]
            icon = ('<span class="ec-nav-symbol"><svg viewBox="0 0 24 24" '
                    'fill="none" stroke="currentColor" stroke-width="1.65" '
                    'stroke-linecap="round" stroke-linejoin="round" '
                    'aria-hidden="true" focusable="false">' + shape + '</svg></span>')
        featured = ' class="ec-nav-featured"' if link.get('featured') else ''
        return f'<a{featured} href="{href}">{icon}<span>{label}</span></a>'

    groups = []
    for group in config['groups']:
        group_id = 'learn-' + html.escape(group['id'], quote=True)
        label = html.escape(group['label'])
        purpose = html.escape(group['purpose'])
        links = [link for link in config['links'] if link['group'] == group['id']]
        items = ''.join(entry(link) for link in links if not link.get('featured'))
        featured = ''.join(entry(link) for link in links if link.get('featured'))
        groups.append(f'<section class="ec-nav-group" aria-labelledby="{group_id}">'
                      f'<h2 class="ec-nav-heading" id="{group_id}"><span>{label}</span>'
                      f' <small>{purpose}</small></h2><div class="ec-nav-items">{items}</div>'
                      f'{featured}</section>')
    values['groups'] = '<div class="ec-nav-categories">' + ''.join(groups) + '</div>'
    return Template(source).substitute(values).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    header = render((ROOT / 'templates/header.html').read_text(),
                    json.loads((ROOT / 'templates/header.json').read_text()),
                    json.loads((ROOT / 'templates/navigation-icons.json').read_text()))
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
