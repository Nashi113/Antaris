const CLAW = { impact: 0.72, reach: 1.95, halfAngle: Math.PI * 0.33 };

export const ROOMS = [
  {
    name: 'Gerbang Retak',
    exitX: 0,
    wallPillars: [-4, 4],
    thresholdX: 0,
    enemy: { name: 'Skeleton', hp: 3, scale: 1, speed: 2.8, windupDistance: 1.48, recovery: 0.64, claw: CLAW },
  },
  {
    name: 'Lorong Penjaga',
    exitX: 4,
    wallPillars: [-4, 0],
    thresholdX: 4,
    enemy: { name: 'Penjaga Gerbang', hp: 4, scale: 1.13, speed: 3.2, windupDistance: 1.58, recovery: 0.72, claw: { ...CLAW, impact: 0.67, reach: 2.12 } },
  },
  {
    name: 'Ruang Komandan',
    exitX: null,
    wallPillars: [-8, 0, 8],
    thresholdX: 0,
    enemy: { name: 'Komandan Skeleton', hp: 5, scale: 1.42, speed: 2.55, windupDistance: 1.82, recovery: 0.92, claw: { impact: 0.88, reach: 2.68, halfAngle: Math.PI * 0.40 } },
  },
];
