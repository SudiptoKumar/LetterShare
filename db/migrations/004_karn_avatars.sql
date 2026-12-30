-- Karn supplied avatar set (40 SVG, ids 41-80 in lib/avatars.ts).
-- Map the first motif ids forward so saved choices keep an avatar.
UPDATE profiles
SET avatar_id = CASE avatar_id
    WHEN 'lotus' THEN '42-tisha'
    WHEN 'shapla' THEN '50-aisha'
    WHEN 'fish' THEN '47-nafiz'
    WHEN 'boat' THEN '65-jubayer'
    WHEN 'paddy' THEN '73-sakibul'
    WHEN 'kolka' THEN '60-farzana'
    WHEN 'sun' THEN '41-zayan'
    WHEN 'moon' THEN '72-sanaya'
    WHEN 'letter' THEN '44-anika'
    WHEN 'stamp' THEN '79-akash'
    WHEN 'wax' THEN '52-lamia'
    WHEN 'nakshi' THEN '80-prisha'
    ELSE avatar_id
  END
WHERE avatar_id IN ('lotus', 'shapla', 'fish', 'boat', 'paddy', 'kolka', 'sun', 'moon', 'letter', 'stamp', 'wax', 'nakshi');
