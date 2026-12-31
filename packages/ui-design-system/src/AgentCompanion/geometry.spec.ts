import { describe, expect, it } from 'vitest';

import { projectCube } from './geometry';

const visibleSides = (turn: number, tilt: number) =>
  projectCube(turn, tilt, 0.5)
    .faces.filter((face) => face.visible)
    .map((face) => face.side);

describe('projectCube', () => {
  it('lays the face on the front and the logo on the back, upright and unmirrored', () => {
    const facing = projectCube(0, 0, 0.5);
    expect(visibleSides(0, 0)).toEqual(['front']);
    expect(facing.front).toBe('matrix(0.8500 0.0000 0.0000 0.8500 6.0000 6.0000)');
    expect(facing.back).toBeNull();

    const turnedAround = projectCube(180, 0, 0.5);
    expect(visibleSides(180, 0)).toEqual(['back']);
    expect(turnedAround.front).toBeNull();
    expect(turnedAround.back).toMatch(/^matrix\(0\.8500 -?0\.0000 -?0\.0000 0\.8500 6\.0000 6\.0000\)$/);
  });

  it('shows the side it turns away from and, tilted down, its top', () => {
    expect(visibleSides(12, -12)).toEqual(['front', 'left', 'top']);
    expect(visibleSides(-12, 12)).toEqual(['front', 'right', 'bottom']);
    expect(projectCube(0, 0, 0.5).outline.split(' ')).toHaveLength(4);
    expect(projectCube(12, -12, 0.5).outline.split(' ')).toHaveLength(6);
  });

  it.each([
    [-1, 0],
    [0, 0],
    [0.5, 17],
  ])('turns softness %s into an edge radius of %s', (softness, radius) => {
    expect(projectCube(0, 0, softness).radius).toBe(radius);
  });

  it('stops short of a ball, which would leave nothing to outline', () => {
    const cube = projectCube(0, 0, 3);

    expect(cube.radius).toBeLessThan(34);
    expect(cube.outline.split(' ')).toHaveLength(4);
  });
});
