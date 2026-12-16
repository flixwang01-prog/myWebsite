import { createDioramaApp } from './dioramaApp.js';

const app = createDioramaApp({ mode: 'cinema' });
const playOverlay = document.getElementById('play-overlay');

if (app.isRecord) {
  if (playOverlay) playOverlay.remove();
  app.recordShowcase({ uploadToServer: true }).catch((err) => {
    console.error('RECORD_ERR:' + err.message);
  });
} else if (app.hasStaticTime) {
  if (playOverlay) playOverlay.remove();
} else if (playOverlay) {
  let started = false;
  async function startCinema() {
    if (started) return;
    started = true;
    playOverlay.classList.add('hidden');
    await app.audioEngine.start();
  }
  playOverlay.addEventListener('click', startCinema);

  window.addEventListener('keydown', async (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!started) {
        await startCinema();
      } else if (app.audioEngine.isPlaying()) {
        await app.audioEngine.pause();
      } else {
        await app.audioEngine.start();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      started = true;
      playOverlay.classList.add('hidden');
      app.resetCinema();
    } else if (e.key === 'e' || e.key === 'E') {
      started = true;
      playOverlay.classList.add('hidden');
      await app.recordShowcase({ downloadBlob: true });
    } else if (e.key === 'o' || e.key === 'O') {
      window.location.href = './index.html';
    }
  });
}
