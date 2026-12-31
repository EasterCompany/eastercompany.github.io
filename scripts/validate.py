from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.links=[]; self.assets=[]; self.tabs=[]; self.panels=set(); self.meta={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, f'Duplicate ID: {a["id"]}'
            self.ids.add(a['id'])
        if tag=='meta':
            key=a.get('property') or a.get('name')
            if key:self.meta.setdefault(key,[]).append(a.get('content',''))
        if tag=='a':self.links.append(a.get('href',''))
        if tag in ('img','script') and 'src' in a:self.assets.append(a['src'])
        if tag=='link' and a.get('rel') in ('stylesheet','icon'):self.assets.append(a['href'])
        if a.get('role')=='tab':self.tabs.append(a)
        if a.get('role')=='tabpanel':self.panels.add(a['id'])
p=Page();p.feed(Path('site/index.html').read_text())
for link in p.links:
    assert link, 'Empty link'
    if link.startswith('#'):assert link[1:] in p.ids, f'Missing anchor: {link}'
for asset in p.assets:
    if not urlsplit(asset).scheme:assert (Path('site') / asset.lstrip('/')).is_file(), f'Missing asset: {asset}'
assert {'beta-form','application-review','application-summary','signup','work-email'} <= p.ids
# THE TAB RULE ONLY APPLIES WHEN THE PAGE HAS TABS, and this assertion used to say so by
# assuming it always would: the What's in your e-server section was the page's only tab strip,
# and when it was removed (Owen, 2026-11-08) this line failed the deploy on a page that had
# nothing wrong with it. A validator that hard-codes a section is a second author of that
# section, so the rule is written as the thing it means: if there are tabs, exactly one is
# selected.
if p.tabs:
    for tab in p.tabs:
        assert tab.get('aria-controls') in p.panels, 'Missing tab panel'
        assert tab.get('aria-selected') in ('true','false'), 'Missing tab state'
    assert sum(t['aria-selected']=='true' for t in p.tabs)==1, 'More than one tab is selected'
# MICROSOFT'S PUBLISHER-DOMAIN PROOF. Azure fetches this exact path and compares the one
# applicationId, so a renamed file, a moved directory or a typo'd id is the whole
# verification failing - silently, with the refusal happening in a portal rather than here.
import json
association = Path('site/.well-known/microsoft-identity-association.json')
assert association.is_file(), 'Missing site/.well-known/microsoft-identity-association.json'
document = json.loads(association.read_text())
assert list(document) == ['associatedApplications'], document.keys()
assert document['associatedApplications'] == [
    {'applicationId': 'c3fc8a5e-4540-4691-aecc-14ebbb17b94e'}], document['associatedApplications']

print(f'Validated {len(p.links)} links, {len(p.assets)} asset references and beta signup anchors.')
print('Validated the Microsoft publisher-domain association for application c3fc8a5e.')

# SEARCH INDEXING IS A PROPERTY OF THE PAGE, NOT A SEARCH CONSOLE SETTING.
# Owen, 2026-11-17: Search Console reported all three address variants as "Excluded by
# noindex tag". The review noindex is gone; the homepage is the one indexable page, the
# account page stays out, and robots/sitemap/canonical agree on the origin.
home = Path('site/index.html').read_text()
assert 'name="robots" content="noindex' not in home, 'the homepage is no longer under review'
assert 'rel="canonical" href="https://easter.company/"' in home, 'the homepage needs its canonical origin'
assert 'property="og:url" content="https://easter.company/"' in home, 'og:url must match canonical'
account = Path('site/account/index.html').read_text()
assert 'name="robots" content="noindex' in account, 'the account page must not be indexed'
robots = Path('site/robots.txt')
assert robots.is_file(), 'robots.txt is missing'
robots_text = robots.read_text()
assert 'Sitemap: https://easter.company/sitemap.xml' in robots_text
assert 'Disallow: /account/' in robots_text
sitemap = Path('site/sitemap.xml')
assert sitemap.is_file(), 'sitemap.xml is missing'
assert '<loc>https://easter.company/</loc>' in sitemap.read_text()
print('Validated indexability: homepage canonical, account noindex, robots and sitemap.')
not_found = Path('site/404.html')
assert not_found.is_file(), 'a custom 404 page is missing'
assert 'name="robots" content="noindex' in not_found.read_text(), 'the 404 page must not be indexed'
print('Validated the custom 404 page is noindex.')
login = Path('site/login/index.html')
assert login.is_file(), 'the retired /login URL must keep a redirect page'
login_text = login.read_text()
assert 'http-equiv="refresh" content="0; url=/account/"' in login_text
assert 'rel="canonical" href="https://easter.company/account/"' in login_text
assert 'name="robots" content="noindex' in login_text
print('Validated /login redirects to the noindex account page.')
rates = Path('site/pricing/index.html').read_text()
assert 'rel="canonical" href="https://easter.company/pricing/"' in rates, 'the rates page needs its canonical URL'
assert '<loc>https://easter.company/pricing/</loc>' in sitemap.read_text()
for text in (home, rates):
    for block in __import__('re').findall(r'<!-- generated:([\w-]+) -->\s*<!-- /generated', text):
        raise AssertionError(f'the generated block {block} is empty')
print('Validated the rates page and the generated pricing blocks.')

# The menu configuration is the inventory of every public Learn More page.
learn_links = json.loads(Path('templates/header.json').read_text())['links']
for entry in learn_links:
    name = entry['label']
    slug = entry['href'].strip('/').split('/')[-1]
    route = f'/learn/{slug}/'
    source = Path(f'site{route}index.html').read_text()
    page = Page(); page.feed(source)
    assert f'<h1 id="story-name">{name}</h1>' in source
    assert f'rel="canonical" href="https://easter.company{route}"' in source
    assert f'<loc>https://easter.company{route}</loc>' in sitemap.read_text()
    assert 'name="robots" content="noindex' not in source
    for destination in learn_links:
        assert destination['href'] in page.links
    for link in page.links:
        if link.startswith('#'): assert link[1:] in page.ids, (route, link)
    for asset in page.assets:
        if not urlsplit(asset).scheme:
            assert (Path('site') / asset.lstrip('/')).is_file(), (route, asset)
print(f'Validated all {len(learn_links)} Learn More pages, navigation, canonicals and assets.')

# The pages for one kind of customer are found from the homepage, not from Learn More.
for slug in ('families', 'small-business'):
    source = Path(f'site/{slug}/index.html').read_text()
    page = Page(); page.feed(source)
    assert f'rel="canonical" href="https://easter.company/{slug}/"' in source and 'content="noindex' not in source
    assert f'<loc>https://easter.company/{slug}/</loc>' in sitemap.read_text()
    assert home.count(f'href="/{slug}/"') == 2, f'the homepage must link to /{slug}/ in its hero and footer'
    assert {'/#plans', '/#hero'} <= set(page.links) and 'id="plans"' in home
    for link in page.links:
        if link.startswith('#'): assert link[1:] in page.ids, (slug, link)
print('Validated the families and small business pages.')

# Use the same renderer for writing and checking; CI must not silently rewrite pages.
import subprocess, sys
subprocess.run([sys.executable, str(Path(__file__).with_name('render_headers.py')), '--check'], check=True)

subprocess.run([sys.executable, str(Path(__file__).with_name('render_posts.py')), '--check'], check=True)
for post_path in [Path('site/posts/index.html'), *Path('site/posts').glob('*/index.html')]:
    source = post_path.read_text()
    document = Page(); document.feed(source)
    route = '/' + str(post_path.parent.relative_to('site')) + '/'
    assert f'rel="canonical" href="https://easter.company{route}"' in source
    assert f'<loc>https://easter.company{route}</loc>' in sitemap.read_text()
    for asset in document.assets:
        if not urlsplit(asset).scheme: assert (Path('site') / asset.lstrip('/')).is_file(), asset
    for link in document.links:
        if link.startswith('#'): assert link[1:] in document.ids, link
        elif link.startswith('/'):
            target = Path('site') / urlsplit(link).path.lstrip('/')
            assert target.exists(), link
print('Validated Posts gallery and articles, assets, links and sitemap.')

# Preview crawlers read initial HTML without running the app or signing in.
import struct
previews = json.loads(Path('site/posts/previews/manifest.json').read_text())
assert len({item['image'] for item in previews}) == len(previews), 'Each page needs its own preview'
posts = {f"/posts/{post['slug']}/": post for post in json.loads(Path('site/posts/posts.json').read_text())}
for preview in previews:
    source = Path('site' + preview['path'] + 'index.html').read_text()
    document = Page(); document.feed(source)
    expected = {
        'og:title':preview['title'], 'og:description':preview['description'],
        'og:url':'https://easter.company'+preview['path'],
        'og:type':'article' if preview['path'] in posts else 'website',
        'og:site_name':'Easter Company',
        'og:image':'https://easter.company'+preview['image'],
        'og:image:type':'image/png', 'og:image:width':'1200', 'og:image:height':'630',
        'og:image:alt':preview['image_alt'], 'twitter:card':'summary_large_image',
        'twitter:title':preview['title'], 'twitter:description':preview['description'],
        'twitter:image':'https://easter.company'+preview['image'], 'twitter:image:alt':preview['image_alt']}
    for key, value in expected.items():
        assert document.meta.get(key) == [value], (preview['path'], key, document.meta.get(key))
    image = Path('site' + preview['image']).read_bytes()
    assert image[:8] == b'\x89PNG\r\n\x1a\n'
    assert struct.unpack('>II', image[16:24]) == (1200, 630), preview['image']
    assert len(image) < 5_000_000, preview['image']
    if preview['path'] in posts:
        schema = json.loads(__import__('re').search(r'<script type="application/ld\+json">(.*?)</script>',source).group(1))
        assert schema['headline'] == preview['title'] and schema['image'] == [expected['og:image']]
        assert schema['datePublished'] == posts[preview['path']]['date']
print('Validated article-specific Open Graph, large-image cards, PNGs and Article structured data.')

subprocess.run([sys.executable, str(Path(__file__).with_name('render_home.py')), '--check'], check=True)
assert 'id="member-hero"' in home and 'id="hero"' in home
assert home.count('class="discovery-slide"') == len(learn_links) + len(posts)
print('Validated member discovery inventory and homepage content generation.')

subprocess.run([sys.executable, str(Path(__file__).with_name("render_metadata.py")), "--check"], check=True)

# Every visitor page has complete, unambiguous social metadata. Articles retain
# their dedicated previews; embedded artwork is owned by its source project.
from render_metadata import ORIGIN, WIDE, SQUARE, route_for
shared_pages = 0
for path in sorted(Path('site').rglob('*.html')):
    route = route_for(path.resolve())
    if '/assets/' in route or (route.startswith('/posts/') and route != '/posts/'):
        continue
    source = path.read_text()
    document = Page(); document.feed(source)
    for key in ('description', 'robots', 'og:title', 'og:description', 'og:url',
                'og:type', 'og:site_name', 'twitter:card', 'twitter:title',
                'twitter:description', 'twitter:image', 'twitter:image:alt'):
        assert len(document.meta.get(key, [])) == 1 and document.meta[key][0].strip(), (route, key)
    assert document.meta['og:image'] == [ORIGIN + WIDE, ORIGIN + SQUARE], route
    assert document.meta['og:image:width'] == ['1200', '1200'], route
    assert document.meta['og:image:height'] == ['630', '1200'], route
    assert document.meta['og:image:type'] == ['image/jpeg', 'image/jpeg'], route
    assert document.meta['twitter:image'] == [ORIGIN + WIDE], route
    assert document.meta['og:description'] == document.meta['description'] == document.meta['twitter:description'], route
    canonical = __import__('re').findall(r'<link rel="canonical" href="([^"]+)">', source)
    assert canonical == document.meta['og:url'] == document.meta['twitter:url'], route
    if route.startswith(('/account/', '/login/', '/payment-method/')) or route == '/404.html':
        assert 'noindex' in document.meta['robots'][0], route
    else:
        assert document.meta['robots'] == ['index,follow,max-image-preview:large'], route
    shared_pages += 1
print(f'Validated complete shared preview metadata across {shared_pages} visitor pages.')
