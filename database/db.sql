-- MedPrep profile/Auth alignment migration
-- Apply only to the correct Supabase project after reviewing the target schema.
-- Preserves existing rows. Does not weaken the profiles.id -> auth.users.id foreign key.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'account_status'
  ) THEN
    CREATE TYPE public.account_status AS ENUM ('ACTIVE', 'SUSPENDED', 'PENDING', 'ARCHIVED');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'MedPrep Candidate',
  phone TEXT,
  avatar_path TEXT,
  preferred_interface_language TEXT NOT NULL DEFAULT 'en',
  status public.account_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS avatar_path TEXT,
  ADD COLUMN IF NOT EXISTS preferred_interface_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS status public.account_status NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.profiles
SET full_name = COALESCE(NULLIF(BTRIM(full_name), ''), 'MedPrep Candidate'),
    preferred_interface_language = COALESCE(NULLIF(preferred_interface_language, ''), 'en'),
    updated_at = COALESCE(updated_at, now())
WHERE full_name IS NULL OR BTRIM(full_name) = ''
   OR preferred_interface_language IS NULL OR preferred_interface_language = ''
   OR updated_at IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN full_name SET DEFAULT 'MedPrep Candidate',
  ALTER COLUMN full_name SET NOT NULL,
  ALTER COLUMN preferred_interface_language SET DEFAULT 'en',
  ALTER COLUMN preferred_interface_language SET NOT NULL,
  ALTER COLUMN status SET DEFAULT 'ACTIVE',
  ALTER COLUMN status SET NOT NULL;

-- Verify UUID type and ensure the Auth foreign key exists; never remove this relationship.
DO $$
DECLARE
  id_type TEXT;
  has_auth_fk BOOLEAN;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod)
  INTO id_type
  FROM pg_attribute a
  WHERE a.attrelid = 'public.profiles'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  IF id_type <> 'uuid' THEN
    RAISE EXCEPTION 'public.profiles.id must be UUID; found %', id_type;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint c
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.profiles'::regclass
      AND c.confrelid = 'auth.users'::regclass
      AND c.conkey = ARRAY[
        (SELECT attnum FROM pg_attribute
         WHERE attrelid = 'public.profiles'::regclass AND attname = 'id')
      ]::smallint[]
      AND c.confkey = ARRAY[
        (SELECT attnum FROM pg_attribute
         WHERE attrelid = 'auth.users'::regclass AND attname = 'id')
      ]::smallint[]
  ) INTO has_auth_fk;

  IF NOT has_auth_fk THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_id_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create/update the profile automatically from the real Supabase Auth user record.
CREATE OR REPLACE FUNCTION public.handle_new_user_provisioning()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, avatar_path, status)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(BTRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'MedPrep Candidate'),
    NULLIF(NEW.raw_user_meta_data->>'phone', ''),
    NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''),
    'ACTIVE'::public.account_status
  )
  ON CONFLICT (id) DO UPDATE
  SET
    full_name = CASE
      WHEN EXCLUDED.full_name <> 'MedPrep Candidate' THEN EXCLUDED.full_name
      ELSE public.profiles.full_name
    END,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    avatar_path = COALESCE(EXCLUDED.avatar_path, public.profiles.avatar_path),
    updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user_provisioning();

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Post-migration diagnostics:
-- SELECT column_name, data_type, udt_name
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'profiles'
-- ORDER BY ordinal_position;
--
-- SELECT u.id, u.email
-- FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
-- WHERE p.id IS NULL;
