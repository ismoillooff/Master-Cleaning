"""
Puts the real contact details on the site, replacing the seed placeholders.

    .venv/bin/python manage.py shell < scripts/set_ads_phone.py

── WHY THIS IS A SCRIPT AND NOT A MIGRATION ─────────────────────────────────
`SiteSettings` is editorial content: the client owns it and edits it from
/admin/settings. A migration that rewrote it would silently undo whatever they
set the next time the database was rebuilt from migrations. This is a one-off
correction to a row that still held the demo seed, run deliberately, and it is
idempotent — running it twice writes nothing the second time.

── WHY THE PHONE NUMBER IS THE POINT ────────────────────────────────────────
Google Ads matches the number on the landing page against the number on the ad.
A mismatch gets call extensions disapproved and leaves the "Call Lead | Ads |
60s" conversion with nothing to attribute. This row is the single source of
truth for both mastercleaning.uz and master-cleaning.uz — they read the same
Django — so this is the only place the number has to be right.

── WHY `phone_secondary` IS CLEARED RATHER THAN SET ─────────────────────────
There is one contact number now. Writing the same number into both fields would
render it twice in the footer, which reads as a mistake; leaving the old landline
would leave a number the ads do not point at. Empty is the honest state, and the
footer already skips the second line when the field is blank.

── EMAIL IS DELIBERATELY NOT TOUCHED ────────────────────────────────────────
`info@cleanmaster.uz` is still the seeded address and is very likely wrong for
mastercleaning.uz, but nobody has said what should replace it, and guessing at
an address that may or may not receive mail is worse than leaving it visible.
"""

from apps.settings_app.models import SiteSettings

CONTACT = {
    # The number in the Google Ads account. It has to be this one, everywhere.
    "phone_primary": "+998 33 588 11 11",
    "phone_secondary": "",
    "telegram_url": "https://t.me/ssba007",
    "instagram_url": "https://www.instagram.com/master_cleaning.uz/",
    "youtube_url": "https://www.youtube.com/@asliddinjabborov-w6i",
}

row = SiteSettings.objects.first()

if row is None:
    print("no SiteSettings row — nothing to update")
else:
    changed = []
    for field, value in CONTACT.items():
        current = getattr(row, field)
        print(f"  {field}: {current!r}", end="")
        if current == value:
            print("  (already correct)")
            continue
        setattr(row, field, value)
        changed.append(field)
        print(f"  ->  {value!r}")

    if not changed:
        print("\nnothing to write")
    else:
        # full_clean so `validate_external_url` gets a say before this lands,
        # rather than a bad link reaching the footer of two live sites.
        row.full_clean(exclude=[f.name for f in row._meta.fields if f.name not in changed])
        row.save(update_fields=changed)
        row.refresh_from_db()
        print(f"\nwrote {len(changed)} field(s): {', '.join(changed)}")
        print(f"phone_primary is now {row.phone_primary!r}")
