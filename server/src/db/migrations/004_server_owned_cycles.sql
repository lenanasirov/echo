USE echo;

-- Echo cycles are now created only by the server (issue #32).
-- Each cycle can have at most one successor, so two requests rotating at
-- the same moment cannot split the cycle.
--
-- Before running, check that no cycle already has two successors:
--
--   SELECT previous_cycle_id, COUNT(*) AS successors
--   FROM echo_cycles
--   WHERE previous_cycle_id IS NOT NULL
--   GROUP BY previous_cycle_id
--   HAVING successors > 1;
--
-- If that returns rows, keep the successor that has memories (or the
-- earliest one) and point the other's previous_cycle_id elsewhere or
-- delete it before running this migration.
ALTER TABLE echo_cycles
    ADD UNIQUE KEY uq_echo_cycles_previous_cycle (previous_cycle_id);
