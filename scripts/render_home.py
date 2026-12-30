"""Render public homepage discovery content from the Learn More and Posts sources."""
from pathlib import Path
import argparse
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def esc(value):
    return html.escape(str(value), quote=True)


def paragraph(source, cls):
    match = re.search(r'<p class="' + cls + r'">(.*?)</p>', source, re.S)
    return html.unescape(re.sub('<[^>]+>', '', match[1])) if match else ''



def hero_background(source):
    # Reuse the actual cinematic hero artwork and its existing stylesheet classes.
    hero = re.search(r'<section class="story-opening"[^>]*>.*?(<div class="story-orbits"[^>]*>.*?</div>)', source, re.S)
    if not hero:
        return ''
    classes = re.search(r'<body class="([^"]*)"', source)
    classes = esc(classes[1]) if classes else ''
    return f'<div class="discovery-story-backdrop {classes}" aria-hidden="true"><div class="story-opening">{hero[1]}</div></div>'


def render():
    nav = json.loads((ROOT / 'templates/header.json').read_text())
    icons = json.loads((ROOT / 'templates/navigation-icons.json').read_text())
    stories = {}
    for entry in nav['links']:
        source = (ROOT / 'site' / entry['href'].strip('/') / 'index.html').read_text()
        stories[entry['label']] = dict(entry, intro=paragraph(source, 'story-intro'),
            tagline=paragraph(source, 'story-tagline'), role=paragraph(source, 'story-kicker'), backdrop=hero_background(source))
    posts = sorted(json.loads((ROOT / 'site/posts/posts.json').read_text()),
                   key=lambda post: post['date'], reverse=True)
    posts.sort(key=lambda post: post.get('placement') == 'last')
    gallery = (ROOT / 'site/posts/index.html').read_text()

    def symbol(name):
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'

    def visual(entry):
        if entry.get('image'):
            return f'<div class="discovery-portrait"><img src="{entry["image"]}" alt="" width="398" height="398"></div>'
        if entry['label'] == 'Everyone':
            return '<div class="discovery-team">'+''.join(f'<img src="{s["image"]}" alt="" width="96" height="96">' for s in stories.values() if s.get('image'))+'</div>'
        return '<div class="discovery-symbol">'+symbol(entry['icon'])+'</div>'

    records = []
    order = ['Dexter', 'Everything', 'Everyone', 'e-app', 'e-server', 'e-cloud', 'Delta', 'Darwin', 'Diana', 'Dakota']
    order += [name for name in stories if name not in order]
    for index in range(max(len(order), len(posts))):
        if index < len(order):
            name = order[index]
            entry = stories[name]
            records.append(dict(category='Learn More · '+('AI' if entry['group']=='ai' else 'Software'),
                title=name, subtitle=entry['tagline'], summary=entry['intro'], href=entry['href'],
                action='Meet '+name if entry.get('image') else 'Explore '+name, visual=visual(entry), backdrop=entry['backdrop']))
        if index < len(posts):
            post = posts[index]
            href = f'/posts/{post["slug"]}/'
            card = re.search(r'<a class="post-card" href="'+re.escape(href)+r'">(.*?)</a>', gallery, re.S)[1]
            art = re.search(r'<svg.*?</svg>', card, re.S)[0]
            records.append(dict(category=post['category'], title=post['title'].removeprefix('Mission Statement: '),
                subtitle='', summary=post['summary'], href=href, action='Read the post',
                visual='<div class="discovery-illustration">'+art+'</div>',
                backdrop=hero_background((ROOT/'site'/href.strip('/')/'index.html').read_text())))
    slides=[]
    backgrounds={}
    for index, item in enumerate(records):
        key = f'story-{index}' if item['backdrop'] else 'default'
        backgrounds[key] = item['backdrop'] or (
            '<div class="discovery-default-background" aria-hidden="true">'
            '<iframe class="hero-loop discovery-default-loop" src="/assets/hero-loop.html#system-clean" loading="lazy" tabindex="-1" aria-hidden="true" title="Decorative workspace animation"></iframe>'
            '<div class="hero-veil"></div></div>')
        slides.append(f'<article class="discovery-slide" data-background="{key}" role="group" aria-roledescription="slide" aria-label="{index+1} of {len(records)}"'+(' hidden' if index else '')+'>'
            +f'<div class="discovery-copy"><p class="home-eyebrow">{esc(item["category"])}</p>'
            f'<h2>{esc(item["title"])}</h2>'
            +(f'<p class="discovery-subtitle">{esc(item["subtitle"])}</p>' if item['subtitle'] else '')
            +f'<p class="discovery-summary">{esc(item["summary"])}</p>'
            f'<a class="button home-primary" href="{item["href"]}">{esc(item["action"])}</a></div>'
            f'<div class="discovery-art" aria-hidden="true">{item["visual"]}</div></article>')
    artwork = ''.join(f'<div data-scene="{key}" hidden>{content}</div>'
                      for key, content in backgrounds.items())
    carousel = ('<section id="member-hero" class="home-discovery" hidden aria-labelledby="discovery-title">'
        '<div class="discovery-backgrounds" aria-hidden="true" inert>'+artwork+'</div><div class="shell">'
        '<header class="discovery-heading"><div><p class="home-eyebrow">Around Easter Company</p>'
        '<h1 id="discovery-title">A little more to explore.</h1></div><p>Meet the team, explore the software, and read what we’re working towards.</p></header>'
        '<div class="discovery-carousel" role="region" aria-roledescription="carousel" aria-label="Learn More and Posts" tabindex="0">'
        '<div class="discovery-stage">'+''.join(slides)+'</div>'
        '<footer class="discovery-controls"><p class="discovery-status" aria-live="polite" aria-atomic="true">1 / '+str(len(records))+'</p>'
        '<div><button type="button" data-carousel-prev aria-label="Previous feature">Previous</button>'
        '<button type="button" data-carousel-next aria-label="Next feature">Next</button></div></footer></div></div></section>')
    products = '<section class="section home-products" id="products" aria-labelledby="products-title"><div class="shell"><header class="section-head"><h2 id="products-title">Three parts.<br>One connected world.</h2><p>The app in your hands, the workspace behind it, and the Company services that connect them.</p></header><div class="home-product-grid">'
    copy={'e-app':'Your way in, from Windows, Linux or Android.', 'e-server':'The workspace for your agents, files, media and shared work.', 'e-cloud':'Shared accounts, access and services behind the experience.'}
    for name in ['e-app','e-server','e-cloud']:
        entry=stories[name]
        products+=f'<a class="home-product" href="{entry["href"]}">{symbol(entry["icon"])}<h3>{name}</h3><p>{copy[name]}</p><span>Explore {name}</span></a>'
    products+='</div></div></section>'
    team='<section class="section home-team" aria-labelledby="team-title"><div class="shell"><header class="section-head"><h2 id="team-title">A team with<br>different perspectives.</h2><p>Conversation, coordination, research, design and engineering. <a href="/learn/everyone/">See how they work together.</a></p></header><div class="home-agent-grid">'
    for entry in stories.values():
        if not entry.get('image'):continue
        team+=f'<a href="{entry["href"]}"><img src="{entry["image"]}" alt="" width="64" height="64" loading="lazy"><h3>{entry["label"]}</h3><p>{esc(entry["role"])}</p></a>'
    team+='</div></div></section>'
    journal='<section class="section home-journal" aria-labelledby="journal-title"><div class="shell"><header class="section-head"><h2 id="journal-title">Ideas we’re<br>building towards.</h2><p>Our intentions, in our own words. <a href="/posts/">All posts</a></p></header><div class="home-journal-grid">'
    for post in posts:
        journal+=f'<a href="/posts/{post["slug"]}/"><p class="home-eyebrow">{esc(post["category"])}</p><h3>{esc(post["title"].removeprefix("Mission Statement: "))}</h3><p>{esc(post["summary"])}</p><span>Read the post</span></a>'
    journal+='</div></div></section>'
    return {'home-discovery':carousel, 'home-overview':products+team, 'home-journal':journal}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    path=ROOT/'site/index.html';source=path.read_text()
    for name,content in render().items():
        pattern=r'<!-- generated:'+name+r' -->.*?<!-- /generated:'+name+r' -->'
        source,count=re.subn(pattern,lambda _:f'<!-- generated:{name} -->\n{content}\n<!-- /generated:{name} -->',source,flags=re.S)
        assert count==1,name
    if source!=path.read_text():
        if args.check:raise SystemExit('Homepage discovery content needs rendering')
        path.write_text(source)
    print('Validated homepage discovery content' if args.check else 'Rendered homepage discovery content')


if __name__=='__main__':main()
