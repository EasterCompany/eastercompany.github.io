# Company-wide legal documents

The authoritative Privacy Policy and Terms of Service belong to this corporate
site, not the launcher or Minecraft site. Owner correction: 28 December 2026.

- Privacy: https://easter.company/legal/privacy/
- Terms: https://easter.company/legal/terms/
- Sources: site/legal/privacy/index.html and site/legal/terms/index.html
- Layout: site/legal/legal.css; uses the existing household theme and local fonts.

Both pages use the same header markup, styles, account control and platform-download
menu as `/pricing/`. Keep its Android template and install dialog in step too.
`tests/test_legal_pages.py` guards that parity. Legal CSS must not override the shared
header. The signed-in account theme is supplied by the same account-corporate module.

Both pages are public without sign-in or JavaScript. The launcher site's former
URLs retain noindex forwarding pages and visible fallback links; its footers point
directly here. This is one policy pair, not two separately maintained copies.
The launcher opens these HTTPS links externally through its existing native link
boundary. Google Play and OAuth console registrations should use the URLs above.
Changing these static pages does not edit those external registrations.

Owen explicitly approved deployment on 28 December 2026 after reviewing the draft
and correcting its hosting destination. Publish the prepared documents with their
28 December 2026 effective/updated dates. This supersedes the earlier publication
hold. Future material changes still require the notice described in the documents.
This move changes document hosting, not app or backend implementation.

Checks: python3 scripts/validate.py; python3 -m unittest discover -s tests -p
"test_legal_pages.py". The launcher repository's tests/legal-browser.mjs exercises
links and forwarding against local previews on 18100 (launcher) and 18101 (this
site), and tests/desktop/legal.electron.mjs checks external navigation with an
isolated test profile. No production account or person's browser is used.

## Account-wide revision — 28 December 2026

Owen requested one Privacy Policy and one Terms of Service for Company accounts
and all products, including e-server, e-app desktop/Android, the launcher and games.
The facts below were supplied by Owen in this session. This is a document-only
revision, not an audit or implementation of the security and lifecycle behaviour.

- Minimum age 13; do not impose an unnecessary blanket 18+ rule. Local consent,
  contracting and parental-authorisation requirements still apply. Do not describe
  age 13 as a universal legal permission or as Minecraft's universal minimum age.
- AWS currently powers all instances. Additional encryption and access controls
  protect instance content. Do not promise that compromise is impossible or claim
  verified end-to-end encryption, inaccessible keys, or a specific key architecture.
- No customer content used by Easter Company for model training. Private temporary
  cloud compute may serve a model too large for the instance. This is distinct from
  optional OpenAI-backed Agent: Diana, disabled by default. Diana receives a user's
  interactions only after intentional engagement, plus data they specifically allow.
  Do not invent OpenAI retention or training guarantees on OpenAI's behalf.
- Live calls/security/user feeds are not permanently recorded; text and audio
  messages are stored. Minecraft gameplay recording remains a distinct feature.
- Instance deletion is cancellable for 24 hours, then permanent through the service.
  Outstanding charges are billed and unused monthly time is forfeited, subject to
  mandatory law. Do not extend this to independently saved copies, external-provider
  records or accounting records, or invent an infrastructure-backup erasure deadline.
- Charges are for hosted capacity and specified additional compute; software on top
  is additional/free. No transfer of ownership of physical AWS hardware is implied.
  Minecraft store purchases are virtual items. No discretionary refunds; statutory
  remedies and withdrawal rights remain. Agreement alone does not waive those rights.
- **Account deletion:** Owen subsequently instructed us to treat the feature as
  supported for this revision, stating it will be implemented by the end of the day.
  Deletion automatically purges Company-held personal data linked to the account;
  e-server instance content is not automatically deleted with the account. The pages
  retain an exception for legally required records and preserve statutory rights over
  retained instance content. No location for a deletion button or unverified API is
  invented. These are owner-supplied product facts, not implementation verification.
  Before using this policy for Play submission, verify the shipped account-deletion
  mechanism and required in-app and external request paths. The text alone does not
  demonstrate that Google Play's deletion requirements are met.

Existing technical account/diagnostic descriptions and retention periods were
carried forward from the previous pages, not re-audited. New business policies and
security claims above are based on the owner's statements, not independently tested.
The existing Scotland governing-law clause and Company mailboxes are retained.
SEO source entries are updated alongside the HTML so regeneration preserves scope.

Legal references consulted: FTC COPPA FAQ; ICO erasure guidance; GOV.UK online and
distance-selling guidance; Google Play account-deletion requirements. The documents
preserve mandatory rights rather than treating contractual acceptance as universal
consent. No app, backend, account or billing behaviour is changed by this revision.

Validation for this revision: site validator and SEO check pass; Python suite
149 tests OK (one skip); npm 452 tests pass; legal Electron navigation journey
passes. Existing legal-browser.mjs stops at its old hard-coded gold footer-colour
assertion because the current light theme uses purple. The frontend reviewer
separately checked both documents in light and dark themes at 320, 390 and 1440px:
all contents anchors resolve, no horizontal overflow, sampled light-theme contrast
at least 4.97:1. Scoped light-theme fixes in legal.css correct pre-existing pale
text on a light background. Frontend sign-off granted; no legal or backend audit
is implied. Owen approved publication on 28 December 2026; the earlier publication hold is
superseded. The published effective/updated dates are 28 December 2026.
