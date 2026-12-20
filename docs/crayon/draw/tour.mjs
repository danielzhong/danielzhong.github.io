// A silent, loopable edit of the same films used by the homepage.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { durations, fps, lead } from './film.js';

const shots = [
  ['home', 4.5],
  ['home-about', lead.home / fps],
  ['about', 0, 2.25],
  ['about-work'],
  ['work'],
  ['work-contact'],
  ['contact', 0, 2.5],
  ['contact-home', lead.contact / fps],
  ['home', 0, 4.5]
];
const inputs = [...new Set(shots.map(([name]) => name))];
const cuts = shots.map(([name, start = 0, end], i) => {
  const from = Math.round(start * fps);
  const to = end === undefined ? durations[name] : Math.round(end * fps);
  return `[${inputs.indexOf(name)}:v]trim=start_frame=${from}:end_frame=${to},setpts=PTS-STARTPTS[s${i}]`;
});
cuts.push(shots.map((_, i) => `[s${i}]`).join('') + `concat=n=${shots.length}:v=1:a=0[film]`);

execFileSync(process.env.FFMPEG || 'ffmpeg', [
  '-loglevel', 'error', '-y',
  ...inputs.flatMap(name => ['-threads', '2', '-i', `loops/${name}.mp4`]),
  '-filter_complex', cuts.join(';'), '-map', '[film]', '-an',
  '-r', String(fps), '-c:v', 'libx264', '-crf', '18', '-preset', 'fast',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'tour.mp4'
], { cwd: join(import.meta.dirname, '..'), stdio: 'inherit' });
