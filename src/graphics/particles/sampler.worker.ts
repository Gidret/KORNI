import { sampleSVG, type Shape } from './SVGSampler'

self.onmessage = (e: MessageEvent<Shape>) => {
  const cloud = sampleSVG(e.data, new OffscreenCanvas(1, 1))
  self.postMessage(cloud, { transfer: [cloud.x.buffer, cloud.y.buffer, cloud.seed.buffer] })
}
