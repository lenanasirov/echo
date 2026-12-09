USE echo;

-- Cycles created before #33 have shifted started_at and ends_at (issue #37).
--
-- The browser sent their times as UTC text, and MySQL (time_zone SYSTEM)
-- saved that text as local time. They therefore read earlier than the real
-- times by the UTC offset: 3 hours in Israeli summer time, 2 in winter.
-- Cycles created by the server since #33 are correct.
--
-- A cycle's ID is cycle-<milliseconds of its real start>, so a shifted
-- cycle is one whose started_at doesn't match its ID. Running this again
-- changes nothing.
--
-- The fix reads each shifted time as local wall-clock text and saves that
-- text as UTC: the exact reverse of the original mistake, including
-- summer-time changes.
--
-- ends_at is kept for every cycle that already has a successor. The app
-- (the browser before #33, the server since) read the saved ends_at and
-- started the next cycle after it, so that is when the cycle really ended.
-- Only a shifted cycle that is still current gets its ends_at fixed too.
--
-- Preview the cycles that will change:
--
--   SELECT
--       c.id,
--       c.started_at,
--       c.ends_at,
--       (CAST(SUBSTRING(c.id, 7) AS UNSIGNED)
--           - UNIX_TIMESTAMP(c.started_at) * 1000) / 3600000 AS shift_hours,
--       EXISTS (
--           SELECT 1 FROM echo_cycles s WHERE s.previous_cycle_id = c.id
--       ) AS keeps_ends_at
--   FROM echo_cycles c
--   WHERE c.id REGEXP '^cycle-[0-9]+$'
--     AND UNIX_TIMESTAMP(c.started_at) * 1000
--         <> CAST(SUBSTRING(c.id, 7) AS UNSIGNED)
--   ORDER BY c.started_at;

CREATE TEMPORARY TABLE echo_cycle_time_fixes (
    id VARCHAR(100) PRIMARY KEY,
    started_at_utc CHAR(26) NOT NULL,
    ends_at_utc CHAR(26) NULL
);

-- Read the shifted times as local wall-clock text.
INSERT INTO echo_cycle_time_fixes (id, started_at_utc, ends_at_utc)
SELECT
    c.id,
    DATE_FORMAT(c.started_at, '%Y-%m-%d %H:%i:%s.%f'),
    CASE
        WHEN EXISTS (
            SELECT 1 FROM echo_cycles s WHERE s.previous_cycle_id = c.id
        ) THEN NULL
        ELSE DATE_FORMAT(c.ends_at, '%Y-%m-%d %H:%i:%s.%f')
    END
FROM echo_cycles c
WHERE c.id REGEXP '^cycle-[0-9]+$'
  AND UNIX_TIMESTAMP(c.started_at) * 1000
      <> CAST(SUBSTRING(c.id, 7) AS UNSIGNED);

-- Save that text as UTC.
SET @echo_previous_time_zone = @@session.time_zone;
SET time_zone = '+00:00';

UPDATE echo_cycles c
JOIN echo_cycle_time_fixes f ON f.id = c.id
SET
    c.started_at = f.started_at_utc,
    c.ends_at = COALESCE(f.ends_at_utc, c.ends_at);

SET time_zone = @echo_previous_time_zone;

DROP TEMPORARY TABLE echo_cycle_time_fixes;
