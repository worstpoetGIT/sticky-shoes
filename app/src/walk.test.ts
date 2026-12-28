import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANG, DIVES, DONE, drawnAt, filmAt, letterAt, START, STUCK, TEXTURE, TRIANGLES, walkAt } from './walk.ts';
import { PIECES } from './walkPieces.ts';

test('when his foot lands he stands exactly as in the icon', () => {
  const first = filmAt(0);
  assert.equal(first.length, TEXTURE.length);
  assert.equal(Math.max(...TRIANGLES), first.length - 1);
  // Moved from the picture with the pieces back to where each was cut out
  const own = Object.entries(PIECES).filter(([name]) => /^b(Coat|Head|Front|Back|ShoeFront|ShoeBack|Arm)$/.test(name)).map(([, piece]) => piece);
  assert.equal(own.length, 7);
  const near = first.filter((point, index) => own.some(({ x, y, left, top, fine }) => Math.hypot((TEXTURE[index].x - left) / fine + x - point.x, (TEXTURE[index].y - top) / fine + y - point.y) < 1));
  assert.ok(near.length >= 2 * 34 + 3 * 81 + 2 * 4, `${near.length}`);
});

test('twenty-four drawings a second, each of them whole, and the shoe that sticks stays where it is', () => {
  const drawings = new Set<number>();
  for (let t = START; t <= DONE; t += 1000 / 120) {
    drawings.add(Math.round(drawnAt(t)));
    assert.ok(filmAt(t).every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)), `${t}`);
  }
  assert.ok(Math.abs(drawings.size - ((DONE - START) / 1000) * 24) < 3, `${drawings.size}`);
  const down = (t: number) => walkAt(t).bFront.ankle.x - walkAt(t).gum.x;
  for (let t = STUCK + 20; t < BANG - 30; t += 20) assert.ok(Math.abs(down(t) - down(STUCK + 20)) < 9, `${t}: ${down(t) - down(STUCK + 20)}`);
});

test('a shoe on the ground does not slide', () => {
  // Where the front shoe of the second person is on the ground, while the eye goes along
  const at = (t: number) => walkAt(t).bFront.ankle.x - walkAt(t).gum.x;
  for (let t = 20; t < 220; t += 20) assert.ok(Math.abs(at(t) - at(0)) < 2, `${t}: ${at(t) - at(0)}`);
});

test('the name is not there before, and stands before the camera goes into it', () => {
  for (let own = 0; own < 6; own++) {
    assert.equal(letterAt(BANG, own).high, 0);
    assert.ok(Math.abs(letterAt(DIVES, own).high - 1) < 0.03 && Math.abs(letterAt(DIVES, own).skew) < 0.02);
  }
});
