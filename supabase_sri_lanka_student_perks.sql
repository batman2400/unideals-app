-- Student offers that work from Sri Lanka and were not already listed.
-- Run once in the Supabase SQL editor.
-- Skips any provider name that is already in student_perks.
-- No offer codes are stored. Students claim on the provider's page.

INSERT INTO public.student_perks (
  provider_name,
  category,
  summary,
  eligibility,
  claim_steps,
  official_url,
  availability,
  last_verified_on,
  is_active,
  sort_order
)
SELECT
  v.provider_name,
  v.category,
  v.summary,
  v.eligibility,
  v.claim_steps,
  v.official_url,
  v.availability,
  v.last_verified_on,
  v.is_active,
  v.sort_order
FROM (
  VALUES
  ('Apple Music Student', 'Music', 'Discounted Apple Music for verified university students, for up to four years.', 'You need to be enrolled at a degree-granting university. Apple checks this through SheerID with a school email or an enrolment document. The Apple Account country has to be Sri Lanka, and the account needs a payment method.', 'Open Apple Music and choose the Student plan.
Verify your student status when Apple asks.
Subscribe with your Apple Account.
Re-verify once a year to keep the student price.', 'https://support.apple.com/en-lk/106008', 'Sri Lanka.', DATE '2026-11-28', true, 91),
  ('Perplexity Education Pro', 'AI', 'Perplexity Pro at the education price of $10 a month.', 'Current students and educators. Verify with a university email, or with a student document if the email is not recognised. The discount applies only when you subscribe on perplexity.ai.', 'Open the student page and sign in.
Choose Education Pro and verify your student status.
Subscribe on the website. App Store and Google Play bills do not take this price.', 'https://www.perplexity.ai/students', 'Worldwide, including Sri Lanka.', DATE '2026-11-28', true, 92),
  ('Figma Education', 'Design', 'Figma Professional free for verified higher-education students, for one year at a time.', 'A current higher-education student applying with a school email. Figma checks this through SheerID. Some universities are not recognised, and Figma only offers this in regions it supports.', 'Create a Figma account with your school email.
Apply on the Figma Education page and finish verification.
Reapply each year while you are still enrolled.', 'https://www.figma.com/education/apply', 'Sri Lanka, when Figma recognises the university.', DATE '2026-11-28', true, 93),
  ('Unity Student', 'Software', 'The Unity Student plan: the Unity Pro editor, free for one year while you are enrolled.', 'Students aged 16 or older at an accredited school. Unity checks enrolment through SheerID.', 'Open the Unity Student plan page and sign in.
Verify your enrolment.
Install the editor with the student license.
Renew each year while you are still enrolled.', 'https://unity.com/products/unity-student', 'Worldwide, including Sri Lanka, when SheerID recognises the school.', DATE '2026-11-28', true, 94),
  ('TryHackMe', 'Security', '20% off TryHackMe Premium on the annual plan.', 'University and higher-education students. TryHackMe checks student status at checkout. The discount is on annual Premium.', 'Open the student page and check eligibility.
Verify your student status.
Choose annual Premium. The discount is applied at checkout.', 'https://tryhackme.com/students', 'Worldwide, including Sri Lanka.', DATE '2026-11-28', true, 95),
  ('Hack The Box Academy', 'Security', 'HTB Academy student plan at $10 a month, covering modules through Tier II.', 'Students at a university or institute. Add a school email. If that domain is not already approved, HTB support has to validate it. A current student ID works when the school does not issue email.', 'Add your school email on your Hack The Box account.
Open Academy plans and choose the Student plan.
If the plan stays locked, ask HTB support to validate the university. Include the school name, country, and email.', 'https://help.hackthebox.com/en/articles/13465244-getting-the-student-subscription', 'Worldwide, including Sri Lanka, after the university domain is approved.', DATE '2026-11-28', true, 96),
  ('SAP Learning Hub', 'Learning', 'SAP Learning Hub, student edition, free for a year: courses, live sessions, cloud practice systems, and two certification attempts.', 'Current university students and faculty. An old school email is not enough. SAP may ask for a student ID.', 'Create an SAP Universal ID with your university email.
Apply for the free student edition.
Wait for verification, then confirm the email SAP sends.
Access lasts 12 months and can be renewed while you are enrolled.', 'https://learning.sap.com/free-student-edition', 'Worldwide, including Sri Lanka.', DATE '2026-11-28', true, 97)
) AS v(
  provider_name,
  category,
  summary,
  eligibility,
  claim_steps,
  official_url,
  availability,
  last_verified_on,
  is_active,
  sort_order
)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.student_perks existing
  WHERE existing.provider_name = v.provider_name
);
