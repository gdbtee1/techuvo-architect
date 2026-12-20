// TECHUVO_TEMPLATE_EXTERIOR_FEATURES_V76_1 — scene provenance + editable exterior platforms
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { FloorPlan } from '../../types/architecture';
import { getPlatformSizeV76 } from '../../engine/exterior/outdoorPlatformsV76';
import DirectExteriorHandlesV803 from './DirectExteriorHandlesV803';
import {defaultSiteV74,sitePlanWallsV74,siteDimensionsV74} from '../../engine/site/siteModelV74';
import { useArchitectStore } from '../../store/useArchitectStore';

export default function TemplateExteriorFeatures3D({plan,showSelection,selectable,directEditable=false}:{plan:FloorPlan;showSelection:boolean;selectable:boolean;directEditable?:boolean}) {
  const selectedId=useArchitectStore(s=>s.selectedOutdoorPlatformIdV76);
  const select=useArchitectStore(s=>s.selectOutdoorPlatformV76);
  const slabs=plan.outdoorSlabs??[];
  const site=plan.siteV74??defaultSiteV74(sitePlanWallsV74(plan));
  const dims=siteDimensionsV74(site.acreage,site.aspectRatio);
  const lot={center:site.center,width:dims.width,depth:dims.depth};
  return <group name="techuvo-outdoor-platforms-v76">
    {slabs.map(slab=>{
      // Legacy rendering accepts the same minimum dimensions as the previous renderer.
      const {x,z,width,depth}=getPlatformSizeV76(slab);
      if(!(width>0.2&&depth>0.2&&Number.isFinite(width)&&Number.isFinite(depth)))return null;
      const [[x0,z0],[x1,z1]]=slab.bounds;
      const elevation=Number.isFinite(slab.elevation)?slab.elevation:0;
      const thickness=slab.thickness??0.11;
      const stone=slab.material.includes('stone')||slab.material.includes('pavers');
      // Maintain old template colors so no existing authored exterior finish is silently changed.
      const color=slab.material==='asphalt'?'#45484a':slab.material==='brick-pavers'?'#9d6050':slab.material.includes('gravel')?'#9c9990':stone?'#b9afa2':
        slab.material.includes('concrete')?'#96999b':'#9c8064';
      const posts=slab.covered&&slab.columns;
      const xPosts=posts?[x0+0.18,x1-0.18]:[];
      const selected=selectedId===slab.id;
      return <group key={slab.id} name={`exterior-platform:${slab.id}`} userData={{type:'exterior-platform',id:slab.id,origin:slab.authoredV76?'user':'template'}}
        onClick={selectable?e=>{e.stopPropagation();select(slab.id);}:undefined}>
        <mesh position={[x,elevation+thickness/2,z]} castShadow receiveShadow>
          <boxGeometry args={[width,thickness,depth]}/>
          <meshStandardMaterial color={color} roughness={slab.material.includes('wood') ? .82 : .92}/>
        </mesh>
        {/* Show geometry ownership while editing without affecting captured renders unless selected. */}
        {selected&&directEditable&&slab.authoredV76&&<DirectExteriorHandlesV803 platform={slab} lot={lot}/>}
        {selected&&showSelection&&<mesh userData={{techuvoHideFromCapture:true}} position={[x,elevation+thickness/2,z]}>
          <boxGeometry args={[width+0.015,thickness+0.02,depth+0.015]}/>
          <meshBasicMaterial color="#00c7d6" wireframe transparent opacity={0.8} depthTest={false}/>
        </mesh>}
        {slab.covered&&<mesh position={[x,elevation+3.17,z]} castShadow receiveShadow>
          <boxGeometry args={[width,.18,depth]}/>
          <meshStandardMaterial color="#565b60" roughness={.6} metalness={.3}/>
        </mesh>}
        {posts&&xPosts.map((postX,i)=><mesh key={`outer-post-${i}`} position={[postX,elevation+1.57,z0+0.16]} castShadow receiveShadow>
          <boxGeometry args={[.17,3.05,.17]}/>
          <meshStandardMaterial color={stone?'#bcb8b2':'#8c7964'} roughness={.7}/>
        </mesh>)}
        {/* Only newly created V76 platforms gain physics. Older template bodies remain unchanged. */}
        {slab.authoredV76&&<RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[width/2,thickness/2,depth/2]} position={[x,elevation+thickness/2,z]}/>
        </RigidBody>}
        {/* Deck substructure is a lightweight geometry preview, not engineered structural design. */}
        {slab.authoredV76&&slab.kind==='deck'&&elevation>0.25&&
          [x0+.15,x1-.15].flatMap(px=>[z0+.15,z1-.15].map(pz=><mesh
            key={`deck-support-${px}-${pz}`} position={[px,elevation/2,pz]} castShadow receiveShadow>
            <boxGeometry args={[0.15,Math.max(0.1,elevation),0.15]}/>
            <meshStandardMaterial color="#6d5b47" roughness={0.9}/>
          </mesh>))}
      </group>;
    })}
  </group>;
}
