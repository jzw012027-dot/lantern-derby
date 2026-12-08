// Boot: read the URL (?shot=…&seed=… for screenshots, plain for play), build the match
// and the renderer, and run the frame loop. In shot mode the staged scene is drawn
// without the clock running, so a screenshot is the same every time.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { Renderer } from './render.js';
import { makeRandom } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');
const rng = makeRandom(seed);
const sounds = new SoundBank();
const renderer = new Renderer(ctx, makeRandom(seed * 31 + 5));
const input = new Input(canvas);

addEventListener('keydown', () => sounds.unlock(), { once: false });
canvas.addEventListener('mousedown', () => sounds.unlock());

if (shot) {
  const match = stageShot(shot, rng);
  renderer.draw(match, input);
  // Keep the staged frame on screen (the crowd still sways) for the screenshot.
  const still = () => {
    renderer.draw(match, input);
    requestAnimationFrame(still);
  };
  requestAnimationFrame(still);
} else {
  const match = new Match(rng, sounds);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    match.step(dt, input);
    renderer.draw(match, input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
