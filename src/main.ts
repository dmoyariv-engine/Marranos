import './ui/style.css';
import { App } from './game/app';

const wait = document.querySelector('#espera');

/** Mensaje a pantalla completa cuando no se puede ni empezar. */
function stop(title: string, text: string): void {
  const box = document.createElement('div'), t = document.createElement('h1'), p = document.createElement('p');
  box.className = 'sinluz'; t.textContent = title; p.textContent = text; box.append(t, p);
  wait?.remove(); document.body.append(box);
}

const probe = (): boolean => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

if (!probe()) stop('Hace falta una tarjeta gráfica', 'Este navegador no tiene WebGL 2 o lo tiene apagado. Prueba con una versión reciente de Chrome, Edge, Firefox o Safari y con la aceleración por hardware activada.');
else {
  const app = new App(document.querySelector('#lienzo')!, document.querySelector('#ui')!);
  (window as unknown as { app: App }).app = app;
  // Lo llama la app de Android al pulsar «atrás». Devuelve false en la portada: ahí toca salir.
  (window as unknown as { marranosAtras: () => boolean }).marranosAtras = () => { if (document.querySelector('.portada') && !document.querySelector('.velo')) return false; app.input.goBack(); return true; };
  app.boot().catch((e: unknown) => { console.error(e); stop('No arranca', `Algo ha fallado al montar el decorado: ${String((e as Error)?.message ?? e)}. Recarga la página para intentarlo otra vez.`); });
}
