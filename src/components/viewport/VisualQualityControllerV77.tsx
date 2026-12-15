import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { AmbientOcclusionV45 } from './LightingRealismV45';
import type { VisualQualityV77 } from '../../engine/lighting/visualQualityV77';

/** The only screen-space AO owner. Never mount another composer in Residential3D. */
export default function VisualQualityControllerV77({quality}:{quality:Readonly<VisualQualityV77>}) {
  const {gl} = useThree();
  useEffect(()=>{
    const prior = gl.toneMappingExposure;
    gl.toneMappingExposure = quality.exposure;
    return () => { gl.toneMappingExposure = prior; };
  },[gl,quality.exposure]);
  return <AmbientOcclusionV45 enabled={quality.ambientOcclusion} tierV77={quality.aoTier} />;
}
