-- Un día de reloj: lo que la pulsera trae de sueño y calorías, ya resumido.
-- La clave es (usuario, día, dispositivo): volver a sincronizar el mismo día
-- sobrescribe la fila, así que el recolector puede reintentar sin duplicar.
CREATE TABLE reloj_dias (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    /* Minutos dormidos de la sesión que terminó ese día. */
    dormido_min INTEGER NOT NULL DEFAULT 0 CHECK (dormido_min BETWEEN 0 AND 1440),
    /* kcal del día repartidas: las del ejercicio salen medidas del resumen de
     * entrenamiento; el total es una estimación a partir de las muestras. */
    kcal_ejercicio REAL NOT NULL DEFAULT 0 CHECK (kcal_ejercicio >= 0),
    kcal_total REAL NOT NULL DEFAULT 0 CHECK (kcal_total >= 0),
    pasos INTEGER NOT NULL DEFAULT 0 CHECK (pasos >= 0),
    pulso_reposo INTEGER,
    /* De dónde salió la fila: hoy solo la Mi Band 6. Distingue dispositivos si
     * algún día hay más de uno, sin mezclar sus resúmenes en el mismo día. */
    dispositivo TEXT NOT NULL,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, fecha, dispositivo)
);

-- La caja pide días hacia atrás de un usuario: el índice de la clave ya sirve
-- para el prefijo (user_id), pero ordenar por fecha DESC se evita con este.
CREATE INDEX idx_reloj_dias_fecha ON reloj_dias(user_id, fecha DESC);
