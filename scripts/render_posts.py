"""Render the static post gallery and articles from site/posts/posts.json."""
from pathlib import Path
from string import Template
from datetime import date
import argparse
import html
import json
from render_headers import render as render_header

ROOT = Path(__file__).resolve().parents[1]


def escape(value):
    return html.escape(str(value), quote=True)


def page(template, header, title, description, path, main, kind="article"):
    return Template(template).substitute(title=escape(title), description=escape(description),
                                         path=escape(path), header=header, main=main, kind=kind)


def render_pages():
    template = (ROOT / 'templates/posts/page.html').read_text()
    header = render_header((ROOT / 'templates/header.html').read_text(),
                           json.loads((ROOT / 'templates/header.json').read_text()),
                           json.loads((ROOT / 'templates/navigation-icons.json').read_text()))
    posts = sorted(json.loads((ROOT / 'site/posts/posts.json').read_text()),
                   key=lambda post: post['date'], reverse=True)
    posts.sort(key=lambda post: post.get('placement') == 'last')
    cards = []
    pages = {}
    for post in posts:
        slug = post['slug']
        assert slug and all(c in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in slug), slug
        path = f'/posts/{slug}/'
        title, summary, category = (escape(post[k]) for k in ('title', 'summary', 'category'))
        published = date.fromisoformat(post['date'])
        stamp = f'<time datetime="{published.isoformat()}">{published.strftime("%d %B %Y").lstrip("0")}</time>'
        target = ''
        if post.get('estimated_target'):
            year = escape(post['estimated_target'])
            label = escape(post.get('target_label', 'Estimated to achieve by'))
            aside_label = escape(post.get('target_label', 'Estimated target'))
            symbol = ' class="post-target-infinite" aria-label="Infinity"' if post['estimated_target'] == '∞' else ''
            target = (f'<aside class="post-target" aria-label="{aside_label}"><span>{label}</span>'
                      f'<strong{symbol}>{year}</strong></aside>')
        art = post['artwork']
        illustrations = {
            'commitment': ('<path d="M180 113c-12-11-43-27-43-49a23 23 0 0 1 43-11 23 23 0 0 1 43 11c0 22-31 38-43 49Z"/>'
                           '<path d="M62 133c24-13 44-15 64-4l30 17h48l30-17c20-11 40-9 64 4M94 122l-10 34 54 18h84l54-18-10-34"/>'),
            'cross': ('<path d="M166 35h28v45h45v28h-45v58h-28v-58h-45V80h45Z"/>'
                      '<path d="M65 166h230M92 57l12 12m164-12-12 12M75 107h17m176 0h17"/>'),
            'house': ('<path d="M15 160h330M70 160V95l110-65 110 65v65M55 104l125-74 125 74M164 160v-45h32v45"/>'
                      '<path d="M95 110h35v25H95zm135 0h35v25h-35zM35 160v-30m-10 5 10-28 10 28zM325 160v-30m-10 5 10-28 10 28z"/>'),
            'education': ('<path d="M180 65c-34-22-75-25-120-13v95c45-12 86-9 120 13 34-22 75-25 120-13V52c-45-12-86-9-120 13Zm0 0v95"/>'
                          '<path d="M82 78c25-5 49-3 74 6M82 100c25-5 49-3 74 6M82 122c25-5 49-3 74 6m48-44c25-9 49-11 74-6m-74 28c25-9 49-11 74-6m-74 28c25-9 49-11 74-6"/>')
        }
        heading = '<br>'.join(escape(line) for line in art['heading'])
        artwork = ('<div class="post-art" aria-hidden="true"><span>' + heading + '</span>'
                   '<svg viewBox="0 0 360 190" fill="none" stroke="currentColor" stroke-width="1.5">'
                   + illustrations[art['illustration']] + '</svg><small>'
                   + escape(art['caption']) + '</small></div>')
        cards.append(f'<a class="post-card" href="{path}"><article><div class="post-card-copy">'
                     f'<p class="post-meta"><span>{category}</span>{stamp}</p><h2>{title}</h2>'
                     f'<p class="post-summary">{summary}</p><span class="post-read">Read post</span>'
                     f'</div>{artwork}</article></a>')
        sections = ''.join('<section><h2>'+escape(section['heading'])+'</h2>'
                           + ''.join('<p>'+escape(p)+'</p>' for p in section['paragraphs'])+'</section>'
                           for section in post['sections'])
        main = (f'<main id="main" class="shell post-document"><a class="post-back" href="/posts/">All posts</a>'
                f'<article><header class="post-heading"><p class="post-meta"><span>{category}</span>{stamp}</p>'
                f'<h1>{title}</h1><p class="post-standfirst">{summary}</p><p class="post-byline">Easter Company</p></header>'
                f'<div class="post-prose"><p class="post-opening">{escape(post["introduction"])}</p>{sections}'
                f'{target}</div></article>'
                '<nav class="post-bottom" aria-label="Continue reading"><a href="/posts/">All posts</a>'
                '<a href="/learn/everything/">Explore Everything</a></nav></main>')
        pages[ROOT / 'site' / path.strip('/') / 'index.html'] = page(
            template, header, post['title'], post['summary'], path, main)
    main = ('<main id="main" class="shell posts-gallery"><header class="posts-intro">'
            '<p class="posts-eyebrow">From Easter Company</p><h1>Posts</h1>'
            '<p>Ideas, intentions, and progress.</p></header><section class="posts-grid" aria-label="Posts">'
            + ''.join(cards) + '</section></main>')
    pages[ROOT / 'site/posts/index.html'] = page(template, header, 'Posts',
        'Ideas, intentions, and progress from Easter Company.', '/posts/', main, kind='website')
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    changed = []
    for path, source in render_pages().items():
        if not path.exists() or path.read_text() != source:
            changed.append(str(path.relative_to(ROOT)))
            if not args.check:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(source)
    if args.check and changed:
        raise SystemExit('Posts need rendering: ' + ', '.join(changed))
    print(f'Posts: {len(changed)} page(s) ' + ('need updates' if args.check else 'updated'))


if __name__ == '__main__':
    main()
