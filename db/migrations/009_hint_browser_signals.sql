-- Automatic browser hint signals + address fields, sender-consented.
-- IP address, latitude and longitude are never stored.
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_hint_meta_coarse_only;
ALTER TABLE letters ADD CONSTRAINT letters_hint_meta_coarse_only CHECK (
  hint_meta IS NULL
  OR (jsonb_typeof(hint_meta) = 'object'
      AND hint_meta - 'deviceClass' - 'phonePlatform' - 'openedFrom' - 'sentAt'
                    - 'batteryPercent' - 'batteryCharging' - 'screenMode'
                    - 'writingSeconds' - 'erasedCount'
                    - 'networkType' - 'coarseArea'
                    - 'country' - 'region' - 'district' - 'city' - 'postcode'
                    - 'isp' - 'org' - 'timezone' - 'mobile' - 'proxy' - 'hosting' = '{}'::jsonb)
);
