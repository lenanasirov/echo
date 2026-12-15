USE echo;

-- Mood IDs (issue #55). Run once.
--
-- Echoes used to save their mood as it was shown, such as "😊 Happy".
-- They now save the mood's ID (see server/src/services/moodRules.js), and
-- the app shows its emoji and label, so both can change without touching
-- saved Echoes. This converts the 4 moods the app offered before. Any
-- other value is left as it is and still shown.
--
-- Preview what changes:
--   SELECT mood, COUNT(*) FROM memories GROUP BY mood;
UPDATE memories
SET mood = CASE mood
    WHEN '😊 Happy' THEN 'happy'
    WHEN '🌙 Nostalgic' THEN 'nostalgic'
    WHEN '🔥 Energetic' THEN 'energetic'
    WHEN '💙 Calm' THEN 'calm'
END
WHERE mood IN ('😊 Happy', '🌙 Nostalgic', '🔥 Energetic', '💙 Calm');
