-- Einmalig (0.8.0): Spalte „created" für die Neu-Markierung im Line-up.
ALTER TABLE acts ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
UPDATE acts SET created = CASE WHEN created_by = 'welle1' THEN 1762732800000 ELSE updated END;
