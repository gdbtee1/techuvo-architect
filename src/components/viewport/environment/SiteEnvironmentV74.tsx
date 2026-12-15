import type {SiteDisplayModeV75} from '../../../engine/site/siteVisualsV75';
import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { RigidBody, TrimeshCollider } from '@react-three/rapier';
import { EnvironmentManagerV74 } from '../../../engine/site/EnvironmentManagerV74';
import { sitePlanWallsV74, type SiteConfigV74 } from '../../../engine/site/siteModelV74';
import {compileTerrainSurfaceV8016A} from '../../../engine/site/terrainSurfaceV8016A';
import type { FloorPlan } from '../../../types/architecture';

/** One exterior physics surface sharing the exact rendered triangle buffers.
 * The established structural slab and stair colliders remain authoritative.
 */
export default function SiteEnvironmentV74({site,plan,displayModeV75}:{site:SiteConfigV74;plan:FloorPlan;displayModeV75:SiteDisplayModeV75}) {
  const scene=useThree(s=>s.scene);
  const manager=useRef<EnvironmentManagerV74|null>(null);
  const walls=useMemo(()=>sitePlanWallsV74(plan),[plan.walls,plan.levels,plan.roof]);
  const terrain=useMemo(()=>compileTerrainSurfaceV8016A(site,plan),[site,plan]);
  const colliderKey=useMemo(()=>Array.from(terrain.vertices).join(','),[terrain]);
  useEffect(()=>{
    const instance=new EnvironmentManagerV74(scene);
    manager.current=instance;
    return ()=>{instance.dispose();if(manager.current===instance)manager.current=null;};
  },[scene]);
  useEffect(()=>{manager.current?.setSite(site,walls,displayModeV75,terrain);},[site,walls,displayModeV75,terrain]);
  return <RigidBody type="fixed" colliders={false}>
    {terrain.indices.length>0&&<TrimeshCollider key={colliderKey} args={[terrain.vertices,terrain.indices]}/>}
  </RigidBody>;
}
