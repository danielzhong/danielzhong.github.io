// Offline only. Reuse the finished drawings and timing of the full-size films.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const source = join(import.meta.dirname, '../loops');
const mobile = join(import.meta.dirname, '../mobile');
mkdirSync(mobile, { recursive: true });

for (const file of readdirSync(source)) {
  if (!file.endsWith('.mp4')) continue;
  execFileSync(process.env.FFMPEG || 'ffmpeg', [
    '-loglevel', 'error', '-i', join(source, file), '-an',
    '-vf', 'scale=500:530:flags=lanczos', '-pix_fmt', 'yuv420p',
    '-c:v', 'libx264', '-threads', '3', '-preset', 'slow', '-crf', '24',
    '-g', '360', '-movflags', '+faststart', '-y', join(mobile, file),
  ], { stdio: 'inherit' });
}
