import { useEffect, type MutableRefObject } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { captureRenderV74 } from '../../../engine/render/captureRenderV74';
import type {RenderExportPresetV774} from '../../../engine/render/renderQualityV774';
import type {VisualQualityV77} from '../../../engine/lighting/visualQualityV77';
import { useArchitectStore } from '../../../store/useArchitectStore';
/** Offscreen capture never includes the drafting grid or property line.
 * Visible helpers are restored even if the capture or PNG encoding fails.
 */
export default function RenderCaptureBridgeV74({callbackRef,exportPresetV774,qualityV77}:{callbackRef:MutableRefObject<null|(()=>Promise<Blob>)>;exportPresetV774:RenderExportPresetV774;qualityV77:Readonly<VisualQualityV77>}) {
  const {gl,scene,camera}=useThree();
  useEffect(()=>{
    const callback=async()=>{
      const hidden: {object:THREE.Object3D;visible:boolean}[]=[];
      scene.traverse(object=>{
        if(object instanceof THREE.GridHelper || object instanceof THREE.AxesHelper || object.name==='techuvo:property-line' || object.userData.techuvoHideFromCapture===true){
          hidden.push({object,visible:object.visible});object.visible=false;
        }
      });
      try {
        return await captureRenderV74({renderer:gl,scene,camera,
          title:useArchitectStore.getState().plan.name,presetV774:exportPresetV774,
          ambientOcclusionV775:qualityV77.ambientOcclusion,aoTierV775:qualityV77.aoTier});
      } finally {
        for(const entry of hidden)entry.object.visible=entry.visible;
      }
    };
    callbackRef.current=callback;
    return ()=>{if(callbackRef.current===callback)callbackRef.current=null;};
  },[gl,scene,camera,callbackRef,exportPresetV774,qualityV77.ambientOcclusion,qualityV77.aoTier]);
  return null;
}
