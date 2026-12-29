"""Guard the corporate policy destination, public readability and local assets."""
import re
import unittest
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1] / 'site'

class Document(HTMLParser):
    def __init__(self, text):
        super().__init__(); self.ids = set(); self.links = []; self.assets = []
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            if a['id'] in self.ids: raise AssertionError('duplicate id: ' + a['id'])
            self.ids.add(a['id'])
        if tag == 'a': self.links.append(a.get('href', ''))
        if tag in ('img', 'script') and a.get('src'): self.assets.append(a['src'])
        if tag == 'link' and a.get('rel') in ('stylesheet', 'icon'): self.assets.append(a['href'])

class CompanyLegalTests(unittest.TestCase):
    def test_documents_are_public_dated_and_use_the_corporate_origin(self):
        for name, title in [('privacy', 'Privacy Policy'), ('terms', 'Terms of Service')]:
            text = (SITE / 'legal' / name / 'index.html').read_text()
            document = Document(text)
            self.assertIn('<h1>' + title + '</h1>', text)
            self.assertIn('rel="canonical" href="https://easter.company/legal/' + name + '/"', text)
            self.assertRegex(text, r'Effective <time datetime="\d{4}-\d{2}-\d{2}">')
            self.assertIn('mailto:contact@easter.company', document.links)
            self.assertIn('../' + ('terms' if name == 'privacy' else 'privacy') + '/', document.links)
            self.assertNotIn('http-equiv="refresh"', text)
            self.assertNotIn('easterDesktop', text)
            self.assertNotIn('launcher.easter.company/legal/', text)
            self.assertNotIn('src="../../downloads.js"', text)
            for href in document.links:
                if href.startswith('#'): self.assertIn(href[1:], document.ids)
            for asset in document.assets:
                self.assertFalse(urlsplit(asset).scheme, 'legal rendering must not depend on remote assets')
                target = SITE / asset.lstrip('/') if asset.startswith('/') else SITE / 'legal' / name / asset
                self.assertTrue(target.is_file(), str(target))

    def test_legal_pages_use_the_shared_pricing_header_and_controls(self):
        pricing = (SITE / 'pricing/index.html').read_text()
        header = re.search(r'<header class="site-header ec-header"[^>]*>.*?</header>', pricing, re.S)[0]
        template = re.search(r'<template id="android-download-options">.*?</template>', pricing, re.S)[0]
        dialog = re.search(r'<dialog class="eserver-install".*?</dialog>', pricing, re.S)[0]
        shared_styles = re.findall(r'<link rel="stylesheet"[^>]*>', pricing)
        for name in ('privacy', 'terms'):
            text = (SITE / 'legal' / name / 'index.html').read_text()
            self.assertIn(header, text)
            self.assertIn(template, text)
            self.assertIn(dialog, text)
            for style in shared_styles: self.assertIn(style, text)
            for script in ('eserver-downloads.js', 'download-menu.js', 'account-corporate.mjs'):
                self.assertIn('src="/' + script + '"', text)
        css = (SITE / 'legal/legal.css').read_text()
        self.assertNotRegex(css, r'(?m)^\.site-header[ {]')

    def test_documents_are_discoverable_from_corporate_pages_and_sitemap(self):
        for name in ('privacy', 'terms'):
            target = '/legal/' + name + '/'
            for page in ('index.html', 'pricing/index.html', 'account/index.html'):
                self.assertIn('href="' + target + '"', (SITE / page).read_text(), page)
            self.assertIn('<loc>https://easter.company' + target + '</loc>', (SITE / 'sitemap.xml').read_text())

if __name__ == '__main__': unittest.main()
