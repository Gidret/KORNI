export const rendering = {
  maxDpr: 1.75,
  antialias: true,
  cullMargin: 0.4,
  glow: {
    brightness: 1,
    core: '#ffffff',
    halo: '#688eff',
    inner: '#b2cfff',
    outer: '#386cff',
    falloff: ['#4159f992', '#133fee39', '#0619c600'],
  },
  // Коэффициенты общие для вершинного шейдера, Canvas и светящихся точек.
  projection: {
    POINTER_TILT: 0.12,
    SWAY: 0.075,
    TURN: 2.4,
    DEPTH: 0.38,
    VERTICAL: 0.14,
    PULL: 0.095,
    FALLOFF: 48,
    DRIFT_X: 0.0033,
    DRIFT_Y: 0.0038,
  },
  // Линейные множители базового стекла, кромки и движущегося блика.
  material: {
    GLASS_COLOR: [0.055, 0.18, 0.64],
    EDGE_COLOR: [0.45, 0.64, 1],
    GLINT_COLOR: [0.79, 0.84, 1],
  },
  crownStart: 4,
}
