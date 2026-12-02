# play-store

Google Play Console submission material: listing copy, compliance answers, and the required graphic assets.

## Contents

| File / dir | Purpose |
| --- | --- |
| `listing-copy.txt` | Text to paste into Play Console: app name, short description (80 chars max), full description, store listing URLs, category (Lifestyle or Shopping), countries (Sri Lanka), target audience (13+), ads (No), reviewer-access note, Data safety answers, permission justifications (camera, photos, notifications), screenshot guidance, device catalog guidance. |
| `icon-512.png` | 512x512 RGB store icon, no transparency (generated). |
| `feature-graphic.png` | 1024x500 RGB feature graphic (generated). |
| `make_assets.py` | Pillow script that regenerates both images: `icon-512.png` is `assets/icon.png` flattened on white and resized to 512; `feature-graphic.png` is a green gradient with a rounded white card containing `assets/splash-icon.png`, plus the text "Uni Deals" and "Verified student discounts in Sri Lanka". |

## Key behaviors / dependencies

- `make_assets.py` reads `../assets/icon.png` and `../assets/splash-icon.png`; requires Pillow; uses Segoe UI / Arial fonts from `C:/Windows/Fonts` (falls back to PIL default font).
- `listing-copy.txt` names data processors Supabase, Firebase/Google, Expo; collected data: email/name, university/student status, student ID photos, device IDs/push token, partner deals and inquiries.
- Reviewers need a verified student account and a partner account (reveal and scanner flows).
- No screenshots are stored here; `listing-copy.txt` specifies at least 2 phone screenshots (~1080x1920) captured from an EAS `preview` APK on a test device (not the web app; do not upload the `preview` APK to Play — submit the `production` AAB). Phones only; exclude Android TV, Wear, Auto, and tablets for v1.
- Contact/privacy/terms/delete-account URLs and a support email appear in `listing-copy.txt`; no secrets or env vars.

## Conventions / gotchas

- [`../scripts/make_app_brand.py`](../scripts/make_app_brand.py) also writes `icon-512.png` and `feature-graphic.png` here with updated two-color logo artwork; running either script overwrites the other's output.
- `listing-copy.txt` requires permission justifications to match in-app prompts.

## Related

- Parent: [../README.md](../README.md)
- [../assets/README.md](../assets/README.md)
- [../app-store/README.md](../app-store/README.md)
- [../scripts/README.md](../scripts/README.md)
- [../md/README.md](../md/README.md)
