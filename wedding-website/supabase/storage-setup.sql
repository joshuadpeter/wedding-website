-- Create the storage bucket for wedding photos
-- Run this in the Supabase SQL Editor

-- 1. Create a public storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('wedding-photos', 'wedding-photos', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Allow authenticated users (admin) to upload files
CREATE POLICY "Authenticated users can upload photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'wedding-photos');

-- 3. Allow authenticated users to update/replace files
CREATE POLICY "Authenticated users can update photos"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'wedding-photos');

-- 4. Allow authenticated users to delete photos
CREATE POLICY "Authenticated users can delete photos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'wedding-photos');

-- 5. Allow public read access (so the homepage can display photos)
CREATE POLICY "Public can view wedding photos"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'wedding-photos');
