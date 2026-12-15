import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {configureAoPassV775,type AoTierV775} from '../lighting/aoPolicyV775';
import {planRenderCaptureV774,type RenderExportPresetV774} from './renderQualityV774';
export type RenderCaptureV74Options = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  title?: string;
  width?: number;
  height?: number;
  presetV774?: RenderExportPresetV774;
  /** Use the live V77.1 SSAO policy for a matching offscreen PNG. */
  ambientOcclusionV775?: boolean;
  aoTierV775?: AoTierV775;
  /** Optional external capture renderer. Normally left unset to preserve the existing offscreen path. */
  renderFrame?: (renderer:THREE.WebGLRenderer, scene:THREE.Scene,camera:THREE.Camera,target:THREE.WebGLRenderTarget)=>void;
};
/**
 * High quality offscreen screenshot with GPU MSAA and bounded supersampling.
 * Does not resize the active R3F Canvas or change the live camera. Does not
 * capture the screen-space SSAO composer; capture AO is a separate future task.
 */
export async function captureRenderV74(options:RenderCaptureV74Options):Promise<Blob> {
  const {renderer,scene,camera,renderFrame}=options;
  const preset=options.presetV774??'detailed';
  // Legacy V74 callers can request explicit dimensions without being forced
  // through a V77.4 preset with a higher texture-size requirement.
  const custom=options.width!==undefined||options.height!==undefined;
  const plan=custom?null:planRenderCaptureV774(preset,renderer.capabilities.maxTextureSize);
  const width=options.width??plan?.outputWidth??2560;
  const height=options.height??plan?.outputHeight??1440;
  const renderWidth=custom?width:plan!.renderWidth;
  const renderHeight=custom?height:plan!.renderHeight;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<100||height<100||
     width>4096||height>4096||renderWidth*renderHeight>8_700_000||
     renderWidth>renderer.capabilities.maxTextureSize||renderHeight>renderer.capabilities.maxTextureSize){
    throw new Error('Capture resolution exceeds the supported GPU safety budget.');
  }
  const target=new THREE.WebGLRenderTarget(renderWidth,renderHeight,{
    depthBuffer:true,stencilBuffer:false,samples:custom?2:plan!.samples,
  });
  // OutputPass supplies display-referred sRGB when AO is active.
  // Avoid an additional render-target encoding pass during GPU readback.
  target.texture.colorSpace=options.ambientOcclusionV775?THREE.NoColorSpace:renderer.outputColorSpace;
  const previousTarget=renderer.getRenderTarget();
  const previousViewport=renderer.getViewport(new THREE.Vector4());
  const previousScissor=renderer.getScissor(new THREE.Vector4());
  const previousScissorTest=renderer.getScissorTest();
  const previousAutoClear=renderer.autoClear;
  const captureCamera=camera.clone();
  if(captureCamera instanceof THREE.PerspectiveCamera){
    captureCamera.aspect=width/height;captureCamera.updateProjectionMatrix();
  }else if(captureCamera instanceof THREE.OrthographicCamera){
    const vertical=captureCamera.top-captureCamera.bottom;
    const h=vertical/2;
    captureCamera.left=-h*width/height;captureCamera.right=h*width/height;
    captureCamera.updateProjectionMatrix();
  }
  // Clone carries local transform; make sure no stale parent matrix is used.
  captureCamera.position.copy(camera.getWorldPosition(new THREE.Vector3()));
  captureCamera.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion()));
  captureCamera.scale.set(1,1,1);
  captureCamera.updateMatrixWorld(true);
  const pixels=new Uint8Array(renderWidth*renderHeight*4);
  let composer:EffectComposer|null=null;
  let aoPass:SSAOPass|null=null;
  let outputPass:OutputPass|null=null;
  try{
    renderer.setViewport(0,0,renderWidth,renderHeight);
    renderer.setScissorTest(false);
    renderer.autoClear=true;
    if(options.ambientOcclusionV775){
      if(renderFrame)throw new Error('Custom renderFrame and SSAO capture cannot be combined.');
      // Isolated capture composer; the interactive composer remains untouched.
      // No screen draw: OutputPass writes into the composer's readBuffer.
      composer=new EffectComposer(renderer,target);
      composer.renderToScreen=false;
      composer.setPixelRatio(1);
      composer.setSize(renderWidth,renderHeight);
      composer.addPass(new RenderPass(scene,captureCamera));
      aoPass=new SSAOPass(scene,captureCamera,renderWidth,renderHeight);
      configureAoPassV775(aoPass,options.aoTierV775??'final');
      composer.addPass(aoPass);
      outputPass=new OutputPass();
      composer.addPass(outputPass);
      composer.render(0);
      renderer.readRenderTargetPixels(composer.readBuffer,0,0,renderWidth,renderHeight,pixels);
    }else{
      renderer.setRenderTarget(target);
      renderer.clear(true,true,true);
      if(renderFrame)renderFrame(renderer,scene,captureCamera,target);
      else renderer.render(scene,captureCamera);
      renderer.readRenderTargetPixels(target,0,0,renderWidth,renderHeight,pixels);
    }
  }finally{
    // No capture-time camera, viewport or postprocessing state leaks into R3F.
    renderer.setRenderTarget(previousTarget);
    renderer.setViewport(previousViewport);
    renderer.setScissor(previousScissor);
    renderer.setScissorTest(previousScissorTest);
    renderer.autoClear=previousAutoClear;
    if(aoPass)aoPass.dispose();
    if(outputPass)outputPass.dispose();
    if(composer)composer.dispose();
    else target.dispose();
  }
  // GPU readback is bottom-up. Present to a temporary canvas, then downsample
  // using browser image smoothing. Watermark text is drawn at final resolution.
  const fullCanvas=document.createElement('canvas');
  fullCanvas.width=renderWidth;fullCanvas.height=renderHeight;
  const fullCtx=fullCanvas.getContext('2d');
  if(!fullCtx)throw new Error('2D canvas unavailable for export.');
  const flipped=new Uint8ClampedArray(pixels.length);
  const stride=renderWidth*4;
  for(let row=0;row<renderHeight;row++){
    flipped.set(pixels.subarray(row*stride,(row+1)*stride),(renderHeight-1-row)*stride);
  }
  fullCtx.putImageData(new ImageData(flipped,renderWidth,renderHeight),0,0);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('2D canvas unavailable for PNG encoding.');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(fullCanvas,0,0,width,height);
  if(options.title?.trim()){
    const text=options.title.trim().slice(0,120);
    const fontPx=Math.max(18,Math.round(width*0.012));
    ctx.font=`500 ${fontPx}px sans-serif`;
    const pad=fontPx*0.7;
    const tw=ctx.measureText(text).width;
    const x=width-tw-pad*2-28,y=height-fontPx-pad*2-28;
    ctx.fillStyle='rgba(255,255,255,0.86)';ctx.fillRect(x,y,tw+pad*2,fontPx+pad*2);
    ctx.fillStyle='#253036';ctx.fillText(text,x+pad,y+fontPx+pad*0.25);
  }
  return new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG encoding failed.')),'image/png');
  });
}

/** Enforce render entitlements on a server only, after a successful upload. */
export interface RenderEntitlementGatewayV74 {
  authorize(projectId:string,requestId:string):Promise<{grantId:string}>;
  save(projectId:string,png:Blob,metadata:{requestId:string;title:string}):Promise<{renderId:string}>;
  commit(grantId:string,renderId:string):Promise<void>;
  release(grantId:string):Promise<void>;
}
export async function captureAndSaveRenderV74(
  projectId:string,requestId:string,options:RenderCaptureV74Options,gateway:RenderEntitlementGatewayV74,
):Promise<{renderId:string;png:Blob}>{
  const grant=await gateway.authorize(projectId,requestId);
  let committed=false;
  try{
    const png=await captureRenderV74(options);
    const saved=await gateway.save(projectId,png,{requestId,title:options.title??''});
    await gateway.commit(grant.grantId,saved.renderId);
    committed=true;
    return {renderId:saved.renderId,png};
  }finally{
    if(!committed)await gateway.release(grant.grantId).catch(()=>undefined);
  }
}
