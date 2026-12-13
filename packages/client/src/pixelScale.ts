const PIXEL_SCALES = [2, 3, 4] as const;

export function getPixelScale(width: number, height: number, search: string): number {
  const params = new URLSearchParams(search);
  if (params.get('ui') === 'legacy') return 1;

  const forced = params.get('s');
  if (forced && PIXEL_SCALES.includes(Number(forced) as (typeof PIXEL_SCALES)[number])) {
    return Number(forced);
  }

  const shortSide = Math.min(width, height);
  return shortSide < 720 ? 2 : shortSide < 960 ? 3 : 4;
}

export function getLogicalViewport(width: number, height: number, scale: number) {
  return {
    width: Math.ceil(width / scale),
    height: Math.ceil(height / scale),
  };
}
