-- La pulsera no publica el gasto del día: solo mide las kcal de cada sesión de
-- deporte. El «total» era una estimación de Harris–Benedict con peso y altura
-- fijos que se pintaba como si fuera medido (2508 kcal con 146 de ejercicio
-- real, medido el 2026-11-29). Pasa a ser opcional: NULL es «no medido» y la
-- caja no lo pinta, en vez de un cero o un invento.
ALTER TABLE reloj_dias ALTER COLUMN kcal_total DROP NOT NULL;
ALTER TABLE reloj_dias ALTER COLUMN kcal_total DROP DEFAULT;
