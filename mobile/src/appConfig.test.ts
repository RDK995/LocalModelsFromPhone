import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLogo, makeIcon, makeSplash } from '../scripts/make-brand-images';

const root = join(import.meta.dir, '..');
const expo = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

const read = (rel: string) => new Uint8Array(readFileSync(join(root, rel)));

describe('app.json branding (FR57, FR58)', () => {
  test('app is named Ken-GPT', () => {
    expect(expo.name).toBe('Ken-GPT');
  });

  test('icon and splash image are bundled PNG files', () => {
    const icon: string = expo.icon;
    const splash: string = expo.splash.image;
    for (const rel of [icon, splash]) {
      expect(rel.startsWith('./')).toBe(true);
      expect(existsSync(join(root, rel))).toBe(true);
      expect(Array.from(read(rel).subarray(0, 8))).toEqual(SIG);
    }
    expect(expo.splash.resizeMode).toBe('contain');
  });

  test('icon is 1024x1024', () => {
    const b = read(expo.icon);
    const v = new DataView(b.buffer);
    expect(v.getUint32(16)).toBe(1024);
    expect(v.getUint32(20)).toBe(1024);
  });

  test('logo geometry: white stem, teal background, rounded corner transparent', () => {
    const size = 120;
    const px = (d: Uint8Array, x: number, y: number) => Array.from(d.subarray((y * size + x) * 4, (y * size + x) * 4 + 4));
    const full = drawLogo(size, false);
    const round = drawLogo(size, true);
    expect(px(full, 38, 60)).toEqual([255, 255, 255, 255]);
    expect(px(full, 100, 60)).toEqual([0x0f, 0x76, 0x6e, 255]);
    expect(px(full, 0, 0)[3]).toBe(255);
    expect(px(round, 0, 0)[3]).toBe(0);
    expect(px(round, 38, 60)).toEqual([255, 255, 255, 255]);
  });

  test('committed images equal the generator output', () => {
    expect(Buffer.from(read(expo.icon)).equals(Buffer.from(makeIcon()))).toBe(true);
    expect(Buffer.from(read(expo.splash.image)).equals(Buffer.from(makeSplash()))).toBe(true);
  });
});
