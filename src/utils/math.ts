export const clamp = (x: number) => Math.max(0, Math.min(1, x))
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f
export const num = (n: number) => String(n).padStart(2, '0')
