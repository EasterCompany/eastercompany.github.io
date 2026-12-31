"""Normalize page-specific metadata and shared social artwork; preserve post articles."""
from pathlib import Path
from html import escape
from html.parser import HTMLParser
import argparse
import re

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://easter.company'
WIDE = '/assets/e-server-og-1200x630-4612e6596630.jpg'
SQUARE = '/assets/e-server-square-1200x1200-f172789d5bf8.jpg'
ALT = 'e-server by Easter Company: Your AI. Your machine. A private dedicated server with your own models, agents and media library.'
DESCRIPTIONS = {
 '/404.html': 'This page could not be found. Explore Easter Company’s private AI workspace, apps, pricing and agent team.',
 '/account/': 'Sign in to your Easter Company account to manage your profile, preferences and private e-server workspace.',
 '/account/servers/': 'Manage your e-server instances, plans, regions and payment settings, or choose a private cloud server for your workspace.',
 '/login/': 'Sign in to your Easter Company account to access your private workspace and manage your servers.',
 '/payment-method/saved/': 'Your payment method has been saved. Return to My Servers to manage your e-server billing.',
 '/payment-method/unchanged/': 'Your payment method was not changed. Return to My Servers to manage your e-server billing.',
 '/learn/dexter/': 'Meet Dexter, an Easter Company AI agent who helps you explore ideas, ask questions and turn a conversation into a clear next step.',
 '/learn/delta/': 'Meet Delta, an Easter Company AI agent who connects your brief to the work needed to build something you can use.',
 '/learn/darwin/': 'Meet Darwin, an Easter Company AI agent who questions assumptions, tests ideas and investigates how things work.',
 '/learn/diana/': 'Meet Diana, an Easter Company AI agent focused on design, clarity and the person using what your team creates.',
 '/learn/dakota/': 'Meet Dakota, an Easter Company AI agent who works on the systems, data and services behind your workspace.',
 '/learn/everyone/': 'Meet the Easter Company AI team and learn how people and agents share context, hand off work and respect access boundaries.',
}
TITLES = {
 '/learn/dexter/': 'Dexter: Ideas & Conversation | Easter Company',
 '/learn/delta/': 'Delta: Planning & Building | Easter Company',
 '/learn/darwin/': 'Darwin: Research & Investigation | Easter Company',
 '/learn/diana/': 'Diana: Design & Clarity | Easter Company',
 '/learn/dakota/': 'Dakota: Systems & Data | Easter Company',
 '/learn/everyone/': 'Meet Your AI Team | Easter Company',
 '/learn/everything/': 'Apps, Workspace & Cloud Services | Easter Company',
 '/learn/e-app/': 'e-app: Desktop & Android Client | Easter Company',
 '/learn/e-cloud/': 'e-cloud: Accounts & Shared Services | Easter Company',
 '/account/': 'Your Account | Easter Company',
 '/account/servers/': 'My Servers | Easter Company',
 '/posts/': 'Posts: Ideas, Intentions & Progress | Easter Company',
}

class Metadata(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True); self.meta={};self.title='';self.in_title=False
 def handle_starttag(self, tag, attrs):
  attrs=dict(attrs)
  if tag=='meta':self.meta[attrs.get('name',attrs.get('property',''))]=attrs.get('content','')
  if tag=='title':self.in_title=True
 def handle_endtag(self,tag):
  if tag=='title':self.in_title=False
 def handle_data(self,data):
  if self.in_title:self.title+=data

def route_for(path):
 relative=path.relative_to(ROOT/'site').as_posix()
 return '/'+relative[:-10] if relative.endswith('index.html') else '/'+relative

def normalize(source, route):
 head, body = re.split(r'</head\s*>',source,maxsplit=1,flags=re.I)
 parsed=Metadata();parsed.feed(head)
 title=TITLES.get(route,parsed.title)
 description=DESCRIPTIONS.get(route,parsed.meta.get('description',''))
 assert title and description, f'Missing title/description: {route}'
 canonical=ORIGIN+('/account/' if route=='/login/' else route)
 robots=parsed.meta.get('robots','index,follow')
 if 'noindex' not in robots:robots='index,follow,max-image-preview:large'
 # Remove only metadata owned here; keep charset, viewport, refresh and theme settings.
 def keep_meta(match):
  p=Metadata();p.feed(match.group())
  return '' if any(k in ('description','robots') or k.startswith(('og:','twitter:')) for k in p.meta) else match.group()
 head=re.sub(r'<meta\b[^>]*>',keep_meta,head,flags=re.I)
 head=re.sub(r'<link\b(?=[^>]*\brel=["\']canonical["\'])[^>]*>','',head,flags=re.I)
 head=re.sub(r'<title\b[^>]*>.*?</title>','',head,flags=re.I|re.S)
 head=re.sub(r'<!-- metadata:start -->.*?<!-- metadata:end -->','',head,flags=re.S)
 tags=[f'<title>{escape(title)}</title>',f'<meta name="description" content="{escape(description,quote=True)}">',f'<meta name="robots" content="{robots}">',f'<link rel="canonical" href="{canonical}">']
 social={'og:type':'website','og:site_name':'Easter Company','og:locale':'en_GB','og:title':title,'og:description':description,'og:url':canonical}
 tags += [f'<meta property="{k}" content="{escape(v,quote=True)}">' for k,v in social.items()]
 for image,height in ((WIDE,'630'),(SQUARE,'1200')):
  for k,v in {'og:image':ORIGIN+image,'og:image:secure_url':ORIGIN+image,'og:image:type':'image/jpeg','og:image:width':'1200','og:image:height':height,'og:image:alt':ALT}.items():
   tags.append(f'<meta property="{k}" content="{escape(v,quote=True)}">')
 for k,v in {'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:url':canonical,'twitter:image':ORIGIN+WIDE,'twitter:image:alt':ALT}.items():
  tags.append(f'<meta name="{k}" content="{escape(v,quote=True)}">')
 head=re.sub(r'\n[ \t]*\n+', '\n',head).rstrip()
 return head+'\n<!-- metadata:start -->\n'+'\n'.join(tags)+'\n<!-- metadata:end -->\n</head>'+body

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',action='store_true');args=parser.parse_args()
 changed=[]
 for path in sorted((ROOT/'site').rglob('*.html')):
  route=route_for(path)
  if '/assets/' in route or (route.startswith('/posts/') and route!='/posts/'):continue
  source=path.read_text();updated=normalize(source,route)
  if source!=updated:
   changed.append(route)
   if not args.check:path.write_text(updated)
 if args.check and changed:raise SystemExit('Metadata needs rendering: '+', '.join(changed))
 print(f'Metadata: {len(changed)} page(s) '+('need updates' if args.check else 'updated'))

if __name__=='__main__':main()
