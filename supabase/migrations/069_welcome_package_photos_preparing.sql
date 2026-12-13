-- Welcome Package update (Dec 2026)
-- 1. Photos: a public "welcome-photos" bucket for the photos in the package
--    (shown on the public /welcome page, so they open by direct link). Only
--    admins can upload, replace, delete or list them.
-- 2. The saved package (if it was ever saved) gets the two content updates
--    that the built-in version now has. Nothing else in it changes:
--    a. the "Your own project portal" card mentions the schedule and change orders
--       (only if that card still has its original wording);
--    b. a "Preparing your home" section before the closing contact box
--       (only if the package doesn't already have one).
-- Safe to run more than once.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('welcome-photos', 'welcome-photos', true, 10485760, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = true, file_size_limit = 10485760, allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "welcome-photos: admin read"   ON storage.objects;
DROP POLICY IF EXISTS "welcome-photos: admin upload" ON storage.objects;
DROP POLICY IF EXISTS "welcome-photos: admin update" ON storage.objects;
DROP POLICY IF EXISTS "welcome-photos: admin delete" ON storage.objects;
CREATE POLICY "welcome-photos: admin read"   ON storage.objects FOR SELECT USING      (bucket_id = 'welcome-photos' AND get_user_role() = 'admin');
CREATE POLICY "welcome-photos: admin upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'welcome-photos' AND get_user_role() = 'admin');
CREATE POLICY "welcome-photos: admin update" ON storage.objects FOR UPDATE USING      (bucket_id = 'welcome-photos' AND get_user_role() = 'admin');
CREATE POLICY "welcome-photos: admin delete" ON storage.objects FOR DELETE USING      (bucket_id = 'welcome-photos' AND get_user_role() = 'admin');

-- 2a. Portal card wording.
UPDATE public.welcome_package
SET content = replace(content::text,
  'One place for your project: phases and progress updates, a progress photo gallery, design selections to approve, messages, and proposals and agreements to review and sign electronically.',
  'One place for your project: your schedule, phases and progress updates, a progress photo gallery, design selections and change orders to approve, messages, and proposals and agreements to review and sign electronically.')::jsonb
WHERE id = 'default';

-- 2b. "Preparing your home", inserted before the last section (the contact box).
UPDATE public.welcome_package
SET content = jsonb_insert(content, '{sections,-1}',
  $sec${"kind":"cards","newPage":true,"eyebrow":"Before We Start","title":"Preparing your home","intro":"A few simple steps before day one make the work faster, safer and easier to live with. We will walk through them with you at the pre-construction meeting.","items":[{"title":"Clear the work area","text":"Please remove furniture, décor, wall hangings, valuables and personal items from the rooms we are working in and from shelves on shared walls. We protect floors, finishes and the path in and out of the work area."},{"title":"Access & keys","text":"Let us know how the crew will get in each day (key, lockbox or door code), your alarm instructions, and anyone else who may be home during working hours."},{"title":"Pets & children","text":"For everyone’s safety, keep pets and children away from the work area and secure pets during working hours. Doors may be open while materials are carried in."},{"title":"Parking, deliveries & dumpster","text":"We need room in the driveway or street for work vehicles, material deliveries and, on larger projects, a dumpster or trailer. If your HOA requires approval or notices, tell us early so we can include them."},{"title":"Working hours","text":"Our crews generally work weekdays during daytime hours. We confirm the schedule with you before work starts, and any weekend work is agreed in advance."},{"title":"Living through the remodel","text":"For a kitchen remodel, set up a temporary kitchen with a microwave, coffee maker and the basics. For a bathroom remodel, plan to use another bathroom. We tell you ahead of time if water or power will be turned off."},{"title":"Dust & noise","text":"We use dust barriers, floor protection and daily cleanup, but some dust and noise come with any remodel. Close nearby vents and doors, and consider moving electronics and delicate items out of adjoining rooms."},{"title":"Questions & emergencies","text":"Use the messages in your project portal for questions, and we will answer promptly. If something urgent happens, such as a leak or a security problem, call us right away at the number below."}]}$sec$::jsonb || jsonb_build_object('id', gen_random_uuid()::text))
WHERE id = 'default'
  AND jsonb_typeof(content->'sections') = 'array'
  AND jsonb_array_length(content->'sections') > 0
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(content->'sections') x WHERE x->>'title' = 'Preparing your home');

NOTIFY pgrst, 'reload schema';
