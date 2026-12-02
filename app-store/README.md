# app-store

Apple App Store Connect submission material: listing copy, privacy and review answers, and iPhone screenshots.

## Contents

| File / dir | Purpose |
| --- | --- |
| `listing-copy.txt` | Text to paste into App Store Connect: name, subtitle ("Student discounts in Sri Lanka", 30 chars), promotional text, description, keywords, URLs (support, marketing, privacy), copyright, categories (Lifestyle primary, Shopping secondary), pricing (free, Sri Lanka only for v1), age rating guidance (expected 13+, not Kids Category), App Privacy answers, App Review notes, screenshot shot list. |
| `screenshots/iphone-6.5/` | Five PNGs: `01-home`, `02-deals`, `03-events`, `04-student-id`, `05-partner-portal`. |

## Key behaviors / dependencies

- App Review notes in `listing-copy.txt` state login is required; they contain placeholders (`<email>`, `<password>`, `<deal name>`) for the demo student, partner login, and a live Online deal. Fill them in App Store Connect, not in this file.
- Reviewer partner path described: Partner login → Scanner → scan a 10-minute in-store ticket QR generated on a live In-Store `/deal/[id]` screen from the student account (note: `listing-copy.txt` says "Tickets", though the app has no separate Tickets tab).
- App Privacy list: name, email, student ID photos, customer support, partner deal content, user ID, device ID (Expo/APNs push token), university/student status; all marked linked to user, not tracking, not sold.
- Account-deletion URL and support email are listed in the description; no env vars or secrets.

## Conventions / gotchas

- Screenshot mismatch: `listing-copy.txt` specifies 8 iPhone 6.9" shots (1320x2868 or 1290x2796) captured from TestFlight, whereas `screenshots/iphone-6.5/` currently holds 5 images.
- Do not reuse Android screenshots; no iPad set (`supportsTablet` is false per the copy).

## Related

- Parent: [../README.md](../README.md)
- [../play-store/README.md](../play-store/README.md)
- [../scripts/README.md](../scripts/README.md)
- [../md/README.md](../md/README.md)
