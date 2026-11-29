/* Resolvedor de las pruebas: `node --test` no adivina la extensión de un
 * import relativo (`./fechas`), y el código no la lleva porque Vite no la
 * necesita. Este enganche la añade cuando el archivo existe, sin tocar los
 * imports del código. Se registra desde `package.json` con `--import`. */
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTENSIONES = ['.ts', '.tsx', '.json'];

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const relativo = especificador.startsWith('.');
    const sinExtension = !/\.(ts|tsx|js|mjs|json)$/.test(especificador);
    if (relativo && sinExtension && contexto.parentURL) {
      const carpeta = dirname(fileURLToPath(contexto.parentURL));
      for (const extension of EXTENSIONES) {
        const candidato = resolve(carpeta, `${especificador}${extension}`);
        if (existsSync(candidato)) {
          return { url: pathToFileURL(candidato).href, shortCircuit: true };
        }
      }
    }
    return siguiente(especificador, contexto);
  },
});
