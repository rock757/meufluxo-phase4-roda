-- Run on the intended Neon production database before enabling the Kit bridge.
-- Old rows stay NULL and are not eligible for automatic tagging.
ALTER TABLE public.ilimitado_waitlist
  ADD COLUMN IF NOT EXISTS kit_sync_status text
  CHECK (kit_sync_status IN ('pending', 'tagged', 'suppressed'));
