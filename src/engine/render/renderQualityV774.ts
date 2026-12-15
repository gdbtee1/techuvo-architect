/** V77.4 local export presets. No billing, backend uploads, or project geometry changes. */
export type RenderExportPresetV774 = 'standard' | 'detailed' | 'ultra';
export interface RenderCapturePlanV774 {
  preset: RenderExportPresetV774;
  outputWidth: number;
  outputHeight: number;
  renderWidth: number;
  renderHeight: number;
  samples: number;
}
const PRESETS: Readonly<Record<RenderExportPresetV774,{width:number;height:number;scale:number;samples:number}>> = {
  standard: {width:1920,height:1080,scale:1.5,samples:2},
  detailed: {width:2560,height:1440,scale:1.4,samples:4},
  ultra:    {width:3840,height:2160,scale:1,samples:2},
};
export const DEFAULT_RENDER_PRESET_V774:RenderExportPresetV774='detailed';
/** Limit render-target memory and catch unsupported low-end GPUs before allocating. */
export function planRenderCaptureV774(preset:RenderExportPresetV774,maxTextureSize=4096):RenderCapturePlanV774 {
  const item=PRESETS[preset];
  if(!item) throw new Error('Unknown render export preset.');
  const width=Math.round(item.width*item.scale);
  const height=Math.round(item.height*item.scale);
  if(!Number.isInteger(maxTextureSize)||maxTextureSize<1)throw new Error('Invalid GPU texture limit.');
  if(width>maxTextureSize||height>maxTextureSize) {
    throw new Error(`This GPU supports up to ${maxTextureSize}px textures. Choose a smaller export size.`);
  }
  if(width*height>8_700_000)throw new Error('Render pixel budget exceeded.');
  return {preset,outputWidth:item.width,outputHeight:item.height,renderWidth:width,renderHeight:height,samples:item.samples};
}
