import {resolveLightingStudioV45}
  from "../../../engine/lighting/lightingStudioV8016B45";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {useEffect} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import type {SiteConfigV74} from '../../../engine/site/siteModelV74';
import {resolvedSiteVisualsV75} from '../../../engine/site/siteVisualsV75';
import {fogDensityV772,skyLightingV772,skyLocalAssetV772} from '../../../engine/lighting/skyPolicyV772';

/** V77.2 is the sole owner of scene background, fog and OUTDOOR reflections.
 * EnvironmentManager owns land only; V45's RoomEnvironment probe is studio-only.
 * Sky and fog are separate effects so the haze slider never reloads textures.
 */
export default function SkyAtmosphereV772({site,realistic,reflections}: {
  site:SiteConfigV74;realistic:boolean;reflections:boolean;
}) {
  const scene=useThree(state=>state.scene);
  const gl=useThree(state=>state.gl);

  // TECHUVO_NEUTRAL_ENVIRONMENT_V8016B21
  const environmentParamsV21 =
    new URLSearchParams(window.location.search);

  const neutralEnvironmentV21 =
    environmentParamsV21.get("environmentAudit") === "neutral";

  const requestedIntensityV21 = Number(
    environmentParamsV21.get("probeIntensity") ?? "0.65"
  );

  const probeIntensityV21 = Number.isFinite(requestedIntensityV21)
    ? Math.max(0, Math.min(2, requestedIntensityV21))
    : 0.65;
  const settings=resolvedSiteVisualsV75(site.visualsV75);
  const sky=settings.skyPresetV772 ?? 'partly-cloudy';
  const source=settings.skyAssetSourceV772 ?? 'bundled';
  const haze=settings.skyHazeV772 ?? 20;
  const biome=site.preset;

  // TECHUVO_ENVIRONMENT_ISOLATION_V8016B20
  const productionLightingV47 = resolveLightingStudioV45(
    settings.lightingStudioV45
  );

  const environmentModeV47 =
    environmentParamsV21.get("environmentAudit");

  const disableEnvironmentAudit =
    environmentModeV47 === "off" ||
    (
      environmentModeV47 === null &&
      productionLightingV47.neutral
    );


  // Color-background fallback is immediately visible even before the image finishes loading.
  useEffect(()=>{
    let live=true;
    let ownedTexture:THREE.Texture|null=null;

    let neutralTarget:THREE.WebGLRenderTarget|null=null;

    if(neutralEnvironmentV21){
      const room=new RoomEnvironment();
      const pmrem=new THREE.PMREMGenerator(gl);

      neutralTarget=pmrem.fromScene(room,0.04);

      pmrem.dispose();
      room.dispose();
    }
    const previousBackground=scene.background;
    const previousEnvironment=scene.environment;
    const previousIntensity=scene.environmentIntensity;
    const skyColor=biome==='studio'?'#f6f5f0':skyLightingV772(sky).horizonColor;
    const fallback=new THREE.Color(skyColor);
    scene.background=fallback;
    if(biome!=='studio')scene.environment=null;

    if(!realistic||biome==='studio'){
      neutralTarget?.dispose();
      return ()=>{
        live=false;
        if(scene.background===fallback)scene.background=previousBackground;
        if(biome!=='studio'&&scene.environment===null)scene.environment=previousEnvironment;
        if(biome!=='studio')scene.environmentIntensity=previousIntensity;
      };
    }

    const base=import.meta.env.BASE_URL;
    const bundleUrl=base+skyLocalAssetV772(sky,'bundled');
    const apply=(texture:THREE.Texture,isHdr:boolean)=>{
      if(!live){texture.dispose();return;}
      texture.mapping=THREE.EquirectangularReflectionMapping;
      if(!isHdr)texture.colorSpace=THREE.SRGBColorSpace;
      texture.needsUpdate=true;
      ownedTexture=texture;
      scene.background=texture;
      if(neutralEnvironmentV21 && neutralTarget){
        scene.environment=neutralTarget.texture;
        scene.environmentIntensity=probeIntensityV21;
      } else if(disableEnvironmentAudit){
        scene.environment=null;
        scene.environmentIntensity=0;
      } else if(reflections){
        scene.environment=texture;
        scene.environmentIntensity=isHdr ? 0.46 : 0.68;
      }
    };
    const loadBundled=()=>{
      if(!live)return;
      new THREE.TextureLoader().load(bundleUrl,t=>apply(t,false),undefined,()=>{
        if(live)scene.background=fallback;
      });
    };
    if(source==='hdri'){
      // Only loads the HDR decoder if the site requests an optional local .hdr file.
      void import('three/addons/loaders/RGBELoader.js').then(({RGBELoader})=>{
        if(!live)return;
        new RGBELoader().load(base+skyLocalAssetV772(sky,'hdri'),t=>apply(t,true),undefined,loadBundled);
      }).catch(loadBundled);
    } else loadBundled();

    return ()=>{
      live=false;
      if(scene.background===ownedTexture||scene.background===fallback)scene.background=previousBackground;
      if(
        scene.environment===ownedTexture ||
        (neutralTarget && scene.environment===neutralTarget.texture)
      )scene.environment=previousEnvironment;

      neutralTarget?.dispose();
      scene.environmentIntensity=previousIntensity;
      ownedTexture?.dispose();
    };
  },[scene,gl,biome,sky,source,realistic,reflections,disableEnvironmentAudit,neutralEnvironmentV21,probeIntensityV21]);

  // Fog can change at slider frequency without creating/discarding sky textures.
  useEffect(()=>{
    const prior=scene.fog;
    const skyColor=biome==='studio'?'#f6f5f0':skyLightingV772(sky).horizonColor;
    const density=fogDensityV772(biome,haze);
    const owned=density>0?new THREE.FogExp2(skyColor,density):null;
    scene.fog=owned;
    return ()=>{
      if(scene.fog===owned)scene.fog=prior;
    };
  },[scene,biome,sky,haze]);
  return null;
}
