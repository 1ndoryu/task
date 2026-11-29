-- Vuelta atrás: los NULL pasan a cero antes de exigir el NOT NULL otra vez.
UPDATE reloj_dias SET kcal_total = 0 WHERE kcal_total IS NULL;
ALTER TABLE reloj_dias ALTER COLUMN kcal_total SET DEFAULT 0;
ALTER TABLE reloj_dias ALTER COLUMN kcal_total SET NOT NULL;
