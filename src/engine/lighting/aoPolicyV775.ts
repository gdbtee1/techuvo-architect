/** V77.5: identical SSAO radius/distance policy in live and exported renders. */
export type AoTierV775 = 'preview' | 'final';
export const AO_PARAMS_V775 = Object.freeze({
  preview: Object.freeze({kernelRadius:3,minDistance:0.006,maxDistance:0.045}),
  final: Object.freeze({kernelRadius:5,minDistance:0.006,maxDistance:0.055}),
});
/** Structural type avoids coupling the render engine to React components. */
export function configureAoPassV775(pass:{kernelRadius:number;minDistance:number;maxDistance:number},tier:AoTierV775):void {
  const settings=AO_PARAMS_V775[tier];
  if(!settings)throw new Error('Unknown ambient occlusion tier.');
  pass.kernelRadius=settings.kernelRadius;
  pass.minDistance=settings.minDistance;
  pass.maxDistance=settings.maxDistance;
}
