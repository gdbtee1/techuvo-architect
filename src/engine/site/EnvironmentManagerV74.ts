/** Techuvo V74 site renderer. One owner, one disposable Group; no building meshes or colliders here.
 *  A React Three Fiber adapter owns this instance and updates when project.site changes.
 *  Do NOT place this group inside a transform that moves the building.
 */
import * as THREE from 'three';
import type {TerrainSurfaceV8016A} from './terrainSurfaceV8016A';
import {resolvedSiteVisualsV75,siteDisplayFlagsV75,type SiteDisplayModeV75} from './siteVisualsV75';
import {TREE_ASSETS_V75, GROUND_TEXTURES_V75, siteAssetUrlV75} from './siteAssetCatalogV75';
import {perimeterTreeCountV752,perimeterTreePlacementsV752,parcelCornerPositionsV752,siteApronBandPatchesV752} from './siteScaleV752';
import { clampSiteQualityV74, siteDimensionsV74, type SiteConfigV74, type SitePresetV74, groundExclusionV74, type PlanWallV74, type GroundExclusionV74 } from './siteModelV74';

type Palette = { ground: string; distant: string; sky: string; fog: number; grass: string };
const PALETTES: Record<SitePresetV74, Palette> = {
  pasture:  { ground: '#788b55', distant: '#7d9568', sky: '#bed7e2', fog: 0.0062, grass: '#788b55' },
  woodland: { ground: '#55784c', distant: '#617a58', sky: '#b4c9c3', fog: 0.0065, grass: '#55784c' },
  farm:     { ground: '#776549', distant: '#887454', sky: '#c9d8df', fog: 0.0063, grass: '#776549' },
  suburban: { ground: '#819e6d', distant: '#91a688', sky: '#d1dfe7', fog: 0.0063, grass: '#819e6d' },
  studio:   { ground: '#f6f5f0', distant: '#f6f5f0', sky: '#f6f5f0', fog: 0,      grass: '#f6f5f0' },
};
function randomGenerator(seed: number) {
  let s = (seed | 0) || 14729;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
}
function makeMaterial(color: string, roughness = 1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}
export class EnvironmentManagerV74 {
  readonly context = new THREE.Group();
  private scene: THREE.Scene;
  private resources: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  private disposed = false;
  private generation = 0;
  config: SiteConfigV74 | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.context.name = 'techuvo:site-context-v74';
    this.context.userData.techuvoSiteContext = true;
    scene.add(this.context);
  }
  private own<T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(item: T): T {
    if (!this.resources.includes(item)) this.resources.push(item);
    return item;
  }
  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, position: [number,number,number], shadow = false) {
    const mesh = new THREE.Mesh(this.own(geometry), this.own(material));
    mesh.position.set(...position);
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    this.context.add(mesh);
    return mesh;
  }
  private clearContents() {
    this.generation++;
    this.context.clear();
    for (const item of this.resources) item.dispose();
    this.resources.length = 0;
  }

  setSite(raw: SiteConfigV74, walls: PlanWallV74[] = [], mode: SiteDisplayModeV75 = 'presentation', terrain?:TerrainSurfaceV8016A) {
    if (this.disposed) throw new Error('EnvironmentManagerV74 has been disposed.');
    const config = clampSiteQualityV74(raw);
    this.clearContents();
    this.config = config;
    const theme = PALETTES[config.preset];
    const { width, depth } = siteDimensionsV74(config.acreage, config.aspectRatio);
    const exclusion = groundExclusionV74(walls,config.building);
    // V77.2: SkyAtmosphereV772 is the only scene background / fog / reflection owner.
    this.makePropertySurface(config, width, depth, theme, exclusion,terrain);
    // Legacy rectangular apron would draw an artificial outline around courtyards.
    if(!terrain)this.makePadApronV752(config,exclusion);
    if (config.preset !== 'studio') this.makeOuterTerrain(config, width, depth, theme);
    if (siteDisplayFlagsV75(mode, config.boundaryVisible, resolvedSiteVisualsV75(config.visualsV75).boundaryInPresentation).boundary) this.makeBoundary(config, width, depth);
    const random = randomGenerator(config.seed);
    if (config.preset === 'pasture') {
      this.makeTrees(config, width, depth, random, 90, 'mixed');
      this.makeFence(config, width, depth);
      this.makeRoad(config, width, depth, '#8b887c', 'gravel', exclusion);
    } else if (config.preset === 'woodland') {
      this.makeTrees(config, width, depth, random, 400, 'wooded');
      this.makeRoad(config, width, depth, '#8d8069', 'gravel', exclusion);
    } else if (config.preset === 'farm') {
      this.makeCropRows(config, width, depth);
      this.makeSilos(config, width, depth);
      this.makeRoad(config, width, depth, '#846d55', 'gravel', exclusion);
    } else if (config.preset === 'suburban') {
      this.makeSuburb(config, width, depth);
    }
    if(config.preset!=='studio') {
      const cues=resolvedSiteVisualsV75(config.visualsV75);
      if(cues.perimeterScaleTreesV752 && config.acreage>=2)
        this.makeTrees(config,width,depth,random,perimeterTreeCountV752(config.acreage),'perimeter',exclusion);
      if(cues.cornerMarkersV752 && config.acreage>=5) this.makeParcelScaleMarkersV752(config);
    }
    this.context.userData.displayModeV75 = mode;
    this.context.userData.preset = config.preset;
    this.context.userData.acreage = config.acreage;
    this.context.userData.areaSqM = width * depth;
    this.context.userData.dimensionsMeters = { width, depth };
    this.context.position.set(0, 0, 0); // Site coordinates are absolute; never inherit building transform.
  }


  /** Visual-only perimeter blend. Never adds a structural slab or Rapier collider.
   * Three progressively fainter bands soften the ground around the AABB cutout.
   * Their outer edges are clipped to the lot, and none enter the exclusion.
   */
  private makePadApronV752(config:SiteConfigV74,exclusion:GroundExclusionV74|null){
    const visual=resolvedSiteVisualsV75(config.visualsV75);
    if(config.preset==='studio'||!exclusion)return;
    const choice=visual.padTransitionV752??'auto';
    if(choice==='none')return;
    const requested: 'grass'|'gravel'|'soil'|'concrete' = choice==='auto'
      ? ({pasture:'gravel',woodland:'grass',farm:'soil',suburban:'grass',studio:'grass'} as const)[config.preset]
      : choice;
    const color={grass:'#8a9971',gravel:'#b0a189',soil:'#97836a',concrete:'#aeb6b5'}[requested];
    const total=visual.padTransitionWidthV752??2.4;
    const alpha=[0.35,0.18,0.065];
    for(let layer=0;layer<3;layer++){
      const start=layer*total/3,end=(layer+1)*total/3;
      const patches=siteApronBandPatchesV752(config,exclusion,start,end);
      if(!patches.length)continue;
      const material=this.own(new THREE.MeshStandardMaterial({
        color,roughness:0.99,metalness:0,transparent:true,opacity:alpha[layer],
        depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
      }));
      for(const [index,patch] of patches.entries()){
        const geo=this.own(new THREE.PlaneGeometry(patch.width,patch.depth));
        geo.rotateX(-Math.PI/2);
        const mesh=new THREE.Mesh(geo,material);
        mesh.position.set(patch.x,config.terrainY+0.012+layer*0.0005,patch.z);
        mesh.receiveShadow=false;
        mesh.name=`techuvo:visual-only-pad-apron:${layer}:${index}`;
        this.context.add(mesh);
      }
    }
  }

  private makeParcelScaleMarkersV752(config:SiteConfigV74){
    const pts=parcelCornerPositionsV752(config);
    const positions=pts.map(([x,z])=>({x,y:config.terrainY+1.4,z}));
    this.addInstances('techuvo:parcel-corner-survey-posts',new THREE.CylinderGeometry(0.055,0.075,2.8,5),
      makeMaterial('#e9ece7'),positions);
    this.addInstances('techuvo:parcel-corner-survey-caps',new THREE.BoxGeometry(0.55,0.22,0.55),
      makeMaterial('#d1d5c6'),pts.map(([x,z])=>({x,y:config.terrainY+2.82,z})));
  }

  private makeProceduralGroundMaterial(config: SiteConfigV74, _width:number, _depth:number, baseColor:string) {
    // Fallback PBR material until licensed tileable diffuse/normal/roughness textures are supplied.
    // Generates one 64x64 repeating color tile rather than hundreds of grass meshes.
    const size=64, bytes=new Uint8Array(size*size*4);
    const random=randomGenerator(config.seed ^ 0x5fecc1);
    const hex=new THREE.Color(baseColor).getHex();
    const c=[(hex>>16)&255,(hex>>8)&255,hex&255];
    for(let i=0;i<size*size;i++) {
      const variation=(random()-0.5)*24;
      bytes[i*4]=Math.max(0,Math.min(255,c[0]+variation));
      bytes[i*4+1]=Math.max(0,Math.min(255,c[1]+variation));
      bytes[i*4+2]=Math.max(0,Math.min(255,c[2]+variation));
      bytes[i*4+3]=255;
    }
    const tile=this.own(new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat));
    tile.colorSpace=THREE.SRGBColorSpace;
    tile.wrapS=THREE.RepeatWrapping;tile.wrapT=THREE.RepeatWrapping;
    // ShapeGeometry UV coordinates are already in meters; 3 m per tile.
    tile.repeat.set(1/3,1/3);
    tile.magFilter=THREE.LinearFilter;tile.minFilter=THREE.LinearMipmapLinearFilter;
    tile.generateMipmaps=true;tile.needsUpdate=true;
    return new THREE.MeshStandardMaterial({map:tile,roughness:0.98,metalness:0});
  }
  /** A planar rectangle with a rectangular house exclusion; no grass beneath stair wells.
   * Uses 1 draw call per material without a heavyweight CSG boolean operation.
   */
  private flatGeometry(width:number,depth:number,config:SiteConfigV74,exclusion:GroundExclusionV74|null) {
    const shape=new THREE.Shape();
    shape.moveTo(-width/2,-depth/2);shape.lineTo(width/2,-depth/2);
    shape.lineTo(width/2,depth/2);shape.lineTo(-width/2,depth/2);shape.closePath();
    if(exclusion) {
      const padX=config.center.x,padZ=config.center.z;
      const x1=Math.max(-width/2+0.10,exclusion.minX-padX);
      const x2=Math.min(width/2-0.10,exclusion.maxX-padX);
      const z1=Math.max(-depth/2+0.10,exclusion.minZ-padZ);
      const z2=Math.min(depth/2-0.10,exclusion.maxZ-padZ);
      if(x2-x1>0.1 && z2-z1>0.1) {
        const hole=new THREE.Path();
        hole.moveTo(x1,-z1);hole.lineTo(x1,-z2);hole.lineTo(x2,-z2);
        hole.lineTo(x2,-z1);hole.closePath();shape.holes.push(hole);
      }
    }
    const geo=new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI/2);
    return geo;
  }
  private makePropertySurface(config:SiteConfigV74,width:number,depth:number,theme:Palette,exclusion:GroundExclusionV74|null,terrain?:TerrainSurfaceV8016A) {
    const material=config.preset==='studio'
      ? new THREE.MeshStandardMaterial({color:theme.ground,roughness:1,metalness:0})
      : this.makeProceduralGroundMaterial(config,width,depth,theme.ground);
    let geometry:THREE.BufferGeometry;
    if(terrain){
      geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(terrain.vertices,3));
      geometry.setIndex(new THREE.BufferAttribute(terrain.indices,1));
      const uv=new Float32Array(terrain.vertices.length/3*2);
      for(let i=0;i<terrain.vertices.length/3;i++){uv[i*2]=terrain.vertices[i*3];uv[i*2+1]=-terrain.vertices[i*3+2];}
      geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      geometry.computeVertexNormals();
    }else geometry=this.flatGeometry(width,depth,config,exclusion);
    const pad=this.mesh(geometry,material,terrain?[0,0,0]:[config.center.x,config.terrainY,config.center.z]);
    pad.name='techuvo:property-surface';
    if (config.preset !== 'studio') this.attachScannedMaterialV75(pad, config);
    if(config.preset==='studio'&&!terrain) {
      const d=Math.max(200,depth),w=Math.max(200,width);
      const base=this.mesh(this.flatGeometry(w,d,config,exclusion),
        new THREE.MeshStandardMaterial({color:theme.sky,roughness:1}),
        [config.center.x,config.terrainY-0.025,config.center.z]);
      base.name='techuvo:studio-ground-base';
    }
  }
  private makeOuterTerrain(config:SiteConfigV74,width:number,depth:number,theme:Palette) {
    // Four patches exclude the entire buildable lot, preventing a hidden horizon
    // mesh from showing through stairs, holes or the property's terrain exclusion.
    const radius=Math.max(1200,width*6,depth*6);
    const patches=[
      {w:radius-width/2,d:2*radius,x:-radius/2-width/4,z:0},
      {w:radius-width/2,d:2*radius,x:radius/2+width/4,z:0},
      {w:width,d:radius-depth/2,x:0,z:-radius/2-depth/4},
      {w:width,d:radius-depth/2,x:0,z:radius/2+depth/4},
    ];
    for(const [index,p] of patches.entries()) {
      const geo=new THREE.PlaneGeometry(p.w,p.d,18,18);
      geo.rotateX(-Math.PI/2);
      const attr=geo.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<attr.count;i++) {
        const x=attr.getX(i)+p.x,z=attr.getZ(i)+p.z;
        const dx=Math.max(0,Math.abs(x)-width/2);
        const dz=Math.max(0,Math.abs(z)-depth/2);
        const distance=Math.max(dx,dz);
        const rise=Math.min(1,Math.max(0,(distance-12)/160));
        const hills=Math.sin(x*.012)*Math.cos(z*.009)*2.3 + Math.sin(x*.003+z*.006)*3.4;
        attr.setY(i,-0.07+hills*rise);
      }
      geo.computeVertexNormals();
      const mesh=this.mesh(geo,this.makeProceduralGroundMaterial(config,p.w,p.d,theme.distant),
        [config.center.x+p.x,config.terrainY,config.center.z+p.z]);
      mesh.name=`techuvo:outer-terrain:${index}`;
      mesh.receiveShadow=false;
    }
  }
  /** Optional licensed scanned texture override. The previous procedural map stays
   * visible until all requested maps load; missing files never blank the terrain.
   * Guard asynchronous results across preset switching and component unmounts.
   */
  private attachScannedMaterialV75(pad:THREE.Mesh, config:SiteConfigV74) {
    const visual=resolvedSiteVisualsV75(config.visualsV75);
    if (!visual.scannedPbr) return;
    const finish=visual.groundFinish === 'auto'
      ? (config.preset === 'farm' ? 'soil' : config.preset === 'woodland' ? 'forest-floor' : 'grass')
      : visual.groundFinish;
    const info=GROUND_TEXTURES_V75[finish];
    const token=this.generation;
    const loader=new THREE.TextureLoader();
    const base=import.meta.env.BASE_URL;
    const load=(path:string):Promise<THREE.Texture>=>new Promise((resolve,reject)=>{
      loader.load(siteAssetUrlV75(path,base),resolve,undefined,reject);
    });
    // Wait for every map, and dispose partial successes on any missing file.
    void Promise.allSettled([
      load(info.color), info.normal ? load(info.normal) : Promise.resolve(null),
      info.roughness ? load(info.roughness) : Promise.resolve(null),
    ]).then(results=>{
      const successful=results.filter((r):r is PromiseFulfilledResult<THREE.Texture|null>=>r.status==='fulfilled');
      const textures=successful.map(r=>r.value).filter((v):v is THREE.Texture=>v!==null);
      if(results.some(r=>r.status==='rejected')||this.disposed||token!==this.generation){
        textures.forEach(t=>t.dispose());return;
      }
      const [color,normal,roughness]=results.map(r=>(r as PromiseFulfilledResult<THREE.Texture|null>).value);
      if(!color)return;
      // ShapeGeometry UVs are measured in meters. Do not multiply by lot dimensions.
      for(const tex of textures){
        tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
        tex.repeat.set(1/info.tileMeters,1/info.tileMeters);
        tex.anisotropy=8;
        tex.needsUpdate=true;
        this.own(tex);
      }
      color.colorSpace=THREE.SRGBColorSpace;
      color.needsUpdate=true;
      const material=pad.material as THREE.MeshStandardMaterial;
      if(material.map && material.map!==color){
        // Old procedural DataTexture was owned and is cleaned up during the next update.
      }
      material.map=color;
      material.normalMap=normal;
      material.normalScale=new THREE.Vector2(0.35,0.35);
      material.roughnessMap=roughness;
      material.roughness=0.97;
      material.needsUpdate=true;
    });
  }

  private loadTreeGlbV75(species:'pine'|'oak'|'birch',positions:{x:number;y:number;z:number;sx:number;sy:number;sz:number;ry:number}[],fallback:THREE.Group) {
    const asset=TREE_ASSETS_V75.find(v=>v.species===species);
    if(!asset||!positions.length)return;
    const token=this.generation;
    const url=siteAssetUrlV75(asset.relativeUrl,import.meta.env.BASE_URL);
    // Lazy import: no GLTF decoder or tree data is needed in drafting-only projects.
    void import('three/addons/loaders/GLTFLoader.js').then(async ({GLTFLoader})=>{
      const loader=new GLTFLoader();
      const gltf=await loader.loadAsync(url);
      if(this.disposed||token!==this.generation)return;
      gltf.scene.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(gltf.scene);
      const height=box.max.y-box.min.y;
      if(!Number.isFinite(height)||height<0.01)return;
      const center=new THREE.Vector3();box.getCenter(center);
      const root=new THREE.Group();root.name=`techuvo:loaded-${species}-tree-instances`;
      const parts:THREE.Mesh[]=[];
      gltf.scene.traverse(obj=>{if(obj instanceof THREE.Mesh)parts.push(obj);});
      if(!parts.length)return;
      const temp=new THREE.Object3D();
      for(const part of parts){
        // Bake node transforms into the imported part's local geometry, then center
        // to the tree base. Every occurrence remains one instanced draw per submesh.
        const geom=this.own(part.geometry.clone());
        geom.applyMatrix4(part.matrixWorld);
        geom.translate(-center.x,-box.min.y,-center.z);
        const material=Array.isArray(part.material)?part.material.map(m=>this.own(m.clone())):this.own(part.material.clone());
        const instances=new THREE.InstancedMesh(geom,material,positions.length);
        instances.name=`techuvo:glb-${species}-${part.name||'part'}`;
        instances.castShadow=false;instances.receiveShadow=false;
        for(let i=0;i<positions.length;i++){
          const pos=positions[i],factor=asset.heightMeters/height;
          temp.position.set(pos.x,pos.y,pos.z);
          temp.rotation.set(0,pos.ry,0);
          temp.scale.set(pos.sx*factor,pos.sy*factor,pos.sz*factor);
          temp.updateMatrix();instances.setMatrixAt(i,temp.matrix);
        }
        instances.instanceMatrix.needsUpdate=true;
        instances.computeBoundingSphere();root.add(instances);
      }
      if(this.disposed||token!==this.generation)return;
      this.context.add(root);
      fallback.visible=false;
      this.context.userData.loadedTreeSpecies=[...(this.context.userData.loadedTreeSpecies??[]),species];
    }).catch(()=>{
      // Missing /public/assets/site/trees/*.glb: keep the optimized procedural tree.
    });
  }

  private makeBoundary(config: SiteConfigV74, width: number, depth: number) {
    const cx = config.center.x, cz = config.center.z, y = config.terrainY + 0.035;
    const points = [
      new THREE.Vector3(cx-width/2,y,cz-depth/2), new THREE.Vector3(cx+width/2,y,cz-depth/2),
      new THREE.Vector3(cx+width/2,y,cz+depth/2), new THREE.Vector3(cx-width/2,y,cz+depth/2),
    ];
    const line = new THREE.LineLoop(this.own(new THREE.BufferGeometry().setFromPoints(points)),
      this.own(new THREE.LineDashedMaterial({ color:'#edf6ee', dashSize: 1.3, gapSize: 0.7, depthWrite:false })));
    line.name = 'techuvo:property-line';
    line.computeLineDistances();
    this.context.add(line);
  }

  private addInstances(name: string, geo: THREE.BufferGeometry, mat: THREE.Material,
    objects: { x: number; y: number; z: number; sx?:number; sy?:number; sz?:number; ry?:number }[],
    castShadow = false, parent: THREE.Group = this.context) {
    if (!objects.length) return;
    const mesh = new THREE.InstancedMesh(this.own(geo), this.own(mat), objects.length);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    const temp = new THREE.Object3D();
    objects.forEach((o, i) => {
      temp.position.set(o.x,o.y,o.z);
      temp.rotation.set(0,o.ry ?? 0,0);
      temp.scale.set(o.sx??1,o.sy??1,o.sz??1);
      temp.updateMatrix();
      mesh.setMatrixAt(i,temp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }

  /** Deterministic species-grouped vegetation. One or a few instanced meshes per
   * species; optional GLBs swap in asynchronously while cones never disappear on 404.
   */
  private makeTrees(config: SiteConfigV74, width: number, depth: number,
    random: () => number, requested: number, type:'mixed'|'wooded'|'perimeter',exclusion:GroundExclusionV74|null=null) {
    const visual=resolvedSiteVisualsV75(config.visualsV75);
    const qualityMultiplier=config.sceneryQuality === 'high' ? 1.25 : config.sceneryQuality === 'low' ? 0.35 : 1;
    const total=Math.round(requested*qualityMultiplier*visual.treeDensity/65);
    const species:('pine'|'oak'|'birch')[]= visual.treeCollection==='evergreen' ? ['pine'] :
      visual.treeCollection==='deciduous' ? ['oak','birch'] : ['pine','oak','birch'];
    const placements:Record<'pine'|'oak'|'birch',{x:number;y:number;z:number;sx:number;sy:number;sz:number;ry:number}[]>={pine:[],oak:[],birch:[]};
    if(type==='perimeter'){
      // Uses the same GLB registry and instancing path as all other site trees.
      const edgeTrees=perimeterTreePlacementsV752(config,exclusion,total);
      for(const tree of edgeTrees)placements[species[Math.floor(random()*species.length)]].push(tree);
    } else {
      const outer=Math.max(width,depth)*(type==='wooded'?1.9:4.2)+80;
      for(let tries=0,placed=0;tries<total*50&&placed<total;tries++) {
        const angle=random()*Math.PI*2;
        const radius=Math.max(width,depth)*0.54+14+random()*outer;
        const x=config.center.x+Math.cos(angle)*radius;
        const z=config.center.z+Math.sin(angle)*radius;
        if(Math.abs(x-config.center.x)<width/2+9 && Math.abs(z-config.center.z)<depth/2+9)continue;
        const v=0.8+random()*0.6;
        placements[species[Math.floor(random()*species.length)]].push({x,y:config.terrainY+0.2,z,sx:v,sy:v,sz:v,ry:random()*Math.PI*2});
        placed++;
      }
    }
    for(const name of species){
      const points=placements[name];if(!points.length)continue;
      const fallback=new THREE.Group();fallback.name=`techuvo:procedural-${name}-trees`;
      this.context.add(fallback);
      const trunks=points.map(p=>({...p,y:p.y+2.4*p.sy}));
      this.addInstances(`techuvo:${name}-trunks`,new THREE.CylinderGeometry(name==='birch'?0.19:0.33,0.48,4.8,6),
        makeMaterial(name==='birch'?'#a8aca1':'#665340'),trunks,false,fallback);
      if(name==='pine'){
        const canopy=points.map(p=>({...p,y:p.y+7.2*p.sy}));
        this.addInstances('techuvo:pine-needles',new THREE.ConeGeometry(2.7,8.5,7),
          makeMaterial('#35664f'),canopy,false,fallback);
        this.addInstances('techuvo:pine-top',new THREE.ConeGeometry(1.8,5.8,7),
          makeMaterial('#49785b'),points.map(p=>({...p,y:p.y+9.2*p.sy})),false,fallback);
      } else {
        const canopy=points.flatMap(p=>[
          {...p,x:p.x-1.6*p.sx,y:p.y+6.3*p.sy,z:p.z+.4*p.sz,sx:2.0*p.sx,sy:2.3*p.sy,sz:1.9*p.sz},
          {...p,x:p.x+1.5*p.sx,y:p.y+6.6*p.sy,z:p.z-.6*p.sz,sx:2.1*p.sx,sy:2.2*p.sy,sz:2.0*p.sz},
          {...p,y:p.y+8.0*p.sy,sx:2.1*p.sx,sy:2.0*p.sy,sz:2.0*p.sz},
        ]);
        this.addInstances(`techuvo:${name}-foliage`,new THREE.IcosahedronGeometry(1,1),
          makeMaterial(name==='oak'?'#507747':'#679163'),canopy,false,fallback);
      }
      if(visual.treeAssetSource==='glb')this.loadTreeGlbV75(name,points,fallback);
    }
  }

  private makeFence(config: SiteConfigV74, width: number, depth: number) {
    const center = config.center, y = config.terrainY;
    const edges = [
      {a:[center.x-width/2,center.z-depth/2],b:[center.x+width/2,center.z-depth/2]},
      {a:[center.x+width/2,center.z-depth/2],b:[center.x+width/2,center.z+depth/2]},
      {a:[center.x+width/2,center.z+depth/2],b:[center.x-width/2,center.z+depth/2]},
      {a:[center.x-width/2,center.z+depth/2],b:[center.x-width/2,center.z-depth/2]},
    ];
    const posts: {x:number;y:number;z:number}[] = [];
    const rails: {x:number;y:number;z:number;ry:number;sx:number}[] = [];
    for(const edge of edges) {
      const dx=edge.b[0]-edge.a[0],dz=edge.b[1]-edge.a[1],dist=Math.hypot(dx,dz);
      const steps=Math.max(1,Math.min(240,Math.ceil(dist/4.5))),segment=dist/steps;
      for(let i=0;i<steps;i++) {
        const t=i/steps, t2=(i+0.5)/steps;
        posts.push({x:edge.a[0]+dx*t, y:y+0.65, z:edge.a[1]+dz*t});
        for(const height of [0.56,1.0]) rails.push({ x:edge.a[0]+dx*t2,y:y+height,
          z:edge.a[1]+dz*t2,ry:-Math.atan2(dz,dx),sx:segment });
      }
    }
    this.addInstances('techuvo:instanced-fence-posts',new THREE.BoxGeometry(0.16,1.3,0.16),makeMaterial('#a89275'),posts);
    this.addInstances('techuvo:instanced-fence-rails',new THREE.BoxGeometry(1,0.12,0.10),makeMaterial('#ac9778'),rails);
  }

  private makeRoad(config:SiteConfigV74,width:number,depth:number,color:string,kind:'gravel'|'asphalt',
    exclusion:GroundExclusionV74|null) {
    // Driveway terminates at the building exclusion, never runs through stairs
    // or the ground-floor slab. Entrance door connection comes in later phase.
    const roadWidth=Math.max(3.5,Math.min(5,width/6));
    const {x,z}=config.center,edge=config.frontEdge;
    let cx=x,cz=z,w=roadWidth,d=roadWidth;
    if(edge==='south') {
      const far=z+depth/2,near=Math.min(far-0.1,exclusion?.maxZ??z);
      d=Math.max(0,far-near);cz=(far+near)/2;
    } else if(edge==='north') {
      const far=z-depth/2,near=Math.max(far+0.1,exclusion?.minZ??z);
      d=Math.max(0,near-far);cz=(far+near)/2;
    } else if(edge==='east') {
      const far=x+width/2,near=Math.min(far-0.1,exclusion?.maxX??x);
      w=Math.max(0,far-near);cx=(far+near)/2;d=roadWidth;
    } else {
      const far=x-width/2,near=Math.max(far+0.1,exclusion?.minX??x);
      w=Math.max(0,near-far);cx=(far+near)/2;d=roadWidth;
    }
    if(w<0.15||d<0.15)return;
    const strip=this.mesh(new THREE.PlaneGeometry(w,d),makeMaterial(color,kind==='gravel'?1:0.85),
      [cx,config.terrainY+0.017,cz]);
    strip.rotation.x=-Math.PI/2;
    strip.name='techuvo:driveway-visual-placeholder';
  }

  private makeCropRows(config:SiteConfigV74,width:number,_depth:number) {
    const rows:{x:number;y:number;z:number;sx:number;sz:number}[]=[];
    const count=Math.min(220,Math.max(40,Math.round(width/1.5)*3));
    const outerX=width/2+60;
    for(let i=0;i<count;i++) {
      const offset=(i-(count-1)/2)*1.9;
      for(const side of [-1,1]) rows.push({
        x:config.center.x+side*outerX+offset*0.28,
        y:config.terrainY+0.04,z:config.center.z+offset,
        sx:1,sz:1,
      });
    }
    this.addInstances('techuvo:instanced-crop-rows',new THREE.BoxGeometry(0.85,0.08,55),
      makeMaterial('#71964d'),rows);
  }
  private makeSilos(config:SiteConfigV74,width:number,depth:number) {
    const x=config.center.x+width/2+105,z=config.center.z-depth/2-125;
    for(let i=0;i<3;i++) {
      const silo=this.mesh(new THREE.CylinderGeometry(3.2,3.2,13,10),
        new THREE.MeshStandardMaterial({color:'#abb1b2',roughness:0.65,metalness:0.28}),
        [x+i*10,config.terrainY+6.5,z],true);
      silo.name='techuvo:farm-silo';
      this.mesh(new THREE.ConeGeometry(3.6,2.3,10),makeMaterial('#818a8d'),
        [x+i*10,config.terrainY+14.2,z],true);
    }
  }
  private makeSuburb(config:SiteConfigV74,width:number,depth:number) {
    const y=config.terrainY;
    const south=config.frontEdge==='south';
    const frontZ=config.center.z+(south?1:-1)*(depth/2+6);
    const road=this.mesh(new THREE.PlaneGeometry(Math.max(width+95,150),12),
      makeMaterial('#5c666e',0.95),[config.center.x,y+0.04,frontZ]);
    road.rotation.x=-Math.PI/2;road.name='techuvo:suburban-street';
    const walk=this.mesh(new THREE.BoxGeometry(Math.max(width+95,150),0.14,1.75),
      makeMaterial('#dad8d0'),[config.center.x,y+0.1,frontZ+(south?-7.1:7.1)]);
    walk.name='techuvo:sidewalk';
    for(const side of [-1,1]) {
      const houseX=config.center.x+side*(width/2+23);
      const houseZ=config.center.z-depth*0.07;
      const house=this.mesh(new THREE.BoxGeometry(13,6,13),makeMaterial('#b8c0c0'),
        [houseX,y+3,houseZ]);
      house.name='techuvo:neighbor-massing';
      const roof=this.mesh(new THREE.ConeGeometry(10.5,3.5,4),makeMaterial('#6c777c'),
        [houseX,y+7.5,houseZ]);roof.rotation.y=Math.PI/4;
    }
  }
  dispose() {
    if(this.disposed) return;
    this.disposed=true;
    this.clearContents();
    this.scene.remove(this.context);
  }
}
