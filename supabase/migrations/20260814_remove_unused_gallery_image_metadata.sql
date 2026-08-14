alter table public.gallery_images
  drop column if exists storage_bucket,
  drop column if exists original_filename;