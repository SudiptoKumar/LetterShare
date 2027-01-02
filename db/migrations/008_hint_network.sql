-- Detailed sender-consented hint fields from ip-api.com at send time.
-- IP address, latitude, longitude and postcode are never stored.
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_hint_meta_coarse_only;
ALTER TABLE letters ADD CONSTRAINT letters_hint_meta_coarse_only CHECK (
  hint_meta IS NULL
  OR (jsonb_typeof(hint_meta) = 'object'
      AND hint_meta - 'deviceClass' - 'networkType' - 'coarseArea'
                    - 'country' - 'region' - 'city' - 'isp' - 'org'
                    - 'timezone' - 'mobile' - 'proxy' - 'hosting' = '{}'::jsonb)
);
