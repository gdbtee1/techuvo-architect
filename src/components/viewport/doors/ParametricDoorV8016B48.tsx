import {
  Suspense,useEffect,useMemo,useRef,useState
} from "react";

import {useFrame} from "@react-three/fiber";
import {useTexture} from "@react-three/drei";
import * as THREE from "three";
import type {Opening} from "../../../types/architecture";

type Design = Exclude<
  NonNullable<Opening["doorDesignV48"]>,"legacy"
>;

type Finish = NonNullable<Opening["doorFinish"]>;

type Props = {
  design:Design;
  finish:Finish;
  width:number;
  height:number;
  position?:[number,number,number];
  rotation?:[number,number,number];
  scale?:number;
  initiallyOpen?:boolean;
  disableInteraction?:boolean;
  openingId?:string;
};

type Piece = {
  x:number;
  y:number;
  w:number;
  h:number;
  d:number;
  glass?:boolean;
  raisedPanel?:boolean;
};

export function doorPiecesV48(
  design:Design,w:number,h:number
):Piece[] {

  const depth = .045;

  if(design === "flush") {
    return [{x:0,y:0,w,h,d:depth}];
  }

  const stile = Math.min(.105,w*.17);
  const rail = Math.min(.13,h*.10);
  const insideW = w-2*stile;

  const parts:Piece[] = [
    {x:-(w-stile)/2,y:0,w:stile,h,d:depth},
    {x:(w-stile)/2,y:0,w:stile,h,d:depth},
    {x:0,y:(h-rail)/2,w:insideW,h:rail,d:depth},
    {x:0,y:-(h-rail)/2,w:insideW,h:rail,d:depth}
  ];

  if(design === "classic") {
    const panelW = (w-3*stile)/2;
    const panelH = (h-3*rail)/2;

    parts.push({
      x:0,y:0,w:insideW,h:rail,d:depth
    });

    for(const sy of [-1,1]) {
      const y = sy*(rail+panelH)/2;

      parts.push({
        x:0,y,w:stile,h:panelH,d:depth
      });

      for(const sx of [-1,1]) {
        parts.push({
          x:sx*(stile+panelW)/2,
          y,w:panelW,h:panelH,d:.025,raisedPanel:true
        });
      }
    }
  } else {
    parts.push({
      x:0,y:0,w:insideW,h:h-2*rail,
      d:design === "glazed" ? .008 : .028,
      glass:design === "glazed"
    });
  }

  return parts;
}

function DoorPiece({
  piece,material,width,height
}:{
  piece:Piece;
  material:THREE.MeshStandardMaterial;
  width:number;
  height:number;
}) {

  const {x,y,w,h,d,glass,raisedPanel} = piece;

  const geometry = useMemo(()=>{

    const g = new THREE.BoxGeometry(w,h,d);

    // Project the veneer continuously across the door face.
    // Keep the grain vertical instead of stretching it
    // separately over every panel and frame piece.

    const position = g.getAttribute("position");
    const normal = g.getAttribute("normal");
    const uv = g.getAttribute("uv");

    for(let i=0;i<position.count;i++) {
      if(Math.abs(normal.getZ(i))>.8) {
        uv.setXY(
          i,
          (position.getX(i)+x+width/2)/width,
          (position.getY(i)+y+height/2)/height
        );
      }
    }

    uv.needsUpdate = true;
    return g;

  },[x,y,w,h,d,width,height]);

  useEffect(()=>()=>geometry.dispose(),[geometry]);

  // TECHUVO_RAISED_DOOR_PROFILES_V48C
  // Sculpted panel with real sloped edges on both faces.

  const relief = useMemo(()=>{

    if(!raisedPanel || w<.12 || h<.12)return null;

    const bevel = Math.min(.028,w*.10,h*.10);

    const halfW = w/2-bevel-.012;
    const halfH = h/2-bevel-.012;

    const shape = new THREE.Shape();

    shape.moveTo(-halfW,-halfH);
    shape.lineTo(halfW,-halfH);
    shape.lineTo(halfW,halfH);
    shape.lineTo(-halfW,halfH);
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape,{
      depth:.022,
      bevelEnabled:true,
      bevelThickness:.022,
      bevelSize:bevel,
      bevelSegments:3,
      steps:1,
      curveSegments:1
    });

    g.translate(0,0,-.011);

    const position = g.getAttribute("position");
    const uv = g.getAttribute("uv");

    for(let i=0;i<position.count;i++) {
      uv.setXY(
        i,
        (position.getX(i)+x+width/2)/width,
        (position.getY(i)+y+height/2)/height
      );
    }

    uv.needsUpdate = true;

    return g;

  },[raisedPanel,w,h,x,y,width,height]);

  useEffect(()=>()=>relief?.dispose(),[relief]);

  return (
    <>
    <mesh
      geometry={geometry}
      position={[x,y,0]}
      material={glass ? undefined : material}
      castShadow={!glass}
      receiveShadow
    >
      {glass && <meshPhysicalMaterial
        color="#e8eff0"
        transparent
        opacity={.28}
        roughness={.12}
        metalness={0}
        depthWrite={false}
        side={THREE.DoubleSide}
      />}
    </mesh>

    {relief && <mesh
      geometry={relief}
      material={material}
      position={[x,y,0]}
      castShadow
      receiveShadow
    />}

    </>
  );
}

type LeafProps = {
  design:Design;
  finish:Finish;
  width:number;
  height:number;
};

function LeafGeometry({
  design,width,height,material
}:LeafProps & {
  material:THREE.MeshStandardMaterial
}) {

  const pieces = useMemo(
    ()=>doorPiecesV48(design,width,height),
    [design,width,height]
  );

  return <>
    {pieces.map((piece,i)=>(
      <DoorPiece key={i} piece={piece}
        material={material}
        width={width}
        height={height}/>
    ))}
  </>;
}

function PaintedLeaf(props:LeafProps) {

  const colors:Record<Finish,string> = {
    original:"#eeeae2",
    white:"#eeeae2",
    oak:"#b99c78",
    "oak-dark":"#745b47",
    charcoal:"#34383b",
    sage:"#859881"
  };

  const material = useMemo(
    ()=>new THREE.MeshStandardMaterial({
      color:colors[props.finish],
      roughness:.63,
      metalness:0
    }),
    [props.finish]
  );

  useEffect(()=>()=>material.dispose(),[material]);

  return <LeafGeometry {...props} material={material}/>;
}

function WoodLeaf(props:LeafProps) {

  const base = import.meta.env.BASE_URL+
    "materials/doors/oak-veneer/";

  const textures = useTexture([
    base+"color.jpg",
    base+"normal.jpg",
    base+"roughness.jpg"
  ]);

  const material = useMemo(()=>{

    if(textures[0].colorSpace !== THREE.SRGBColorSpace) {
      textures[0].colorSpace = THREE.SRGBColorSpace;
      textures[0].needsUpdate = true;
    }

    return new THREE.MeshStandardMaterial({
      color:props.finish === "oak-dark"
        ? "#79634d" : "#ffffff",
      map:textures[0],
      normalMap:textures[1],
      normalScale:new THREE.Vector2(.22,.22),
      roughnessMap:textures[2],
      roughness:.72,
      metalness:0,
      envMapIntensity:.65
    });

  },[textures,props.finish]);

  useEffect(()=>()=>material.dispose(),[material]);

  return <LeafGeometry {...props} material={material}/>;
}

function Hardware({width,height}:{
  width:number;
  height:number;
}) {

  const x = width/2-.075;
  const y = Math.min(.98,height*.52)-height/2;

  return <group>

    {[-1,1].map(side=>(
      <group key={side} position={[x,y,side*.035]}>

        <mesh rotation={[Math.PI/2,0,0]}>
          <cylinderGeometry args={[.026,.026,.012,16]}/>
          <meshStandardMaterial
            color="#aab0b4" metalness={.42} roughness={.32}/>
        </mesh>

        <mesh position={[-.045,0,side*.021]}>
          <boxGeometry args={[.115,.024,.025]}/>
          <meshStandardMaterial
            color="#b8bec0" metalness={.42} roughness={.32}/>
        </mesh>

      </group>
    ))}

    {[-1,0,1].map(i=>(
      <mesh key={i} position={[
        -width/2,i*height*.36,0
      ]}>
        <cylinderGeometry args={[.008,.008,.085,12]}/>
        <meshStandardMaterial
          color="#90999e" metalness={.35} roughness={.45}/>
      </mesh>
    ))}

  </group>;
}

export default function ParametricDoorV8016B48({
  design,finish,width,height,
  position=[0,0,0],
  rotation=[0,0,0],
  scale=1,
  initiallyOpen=false,
  openingId,
  disableInteraction=false
}:Props) {

  const [open,setOpen] = useState(initiallyOpen);

  useEffect(()=>{
    if(!openingId)return;

    const handler = (event:Event)=>{
      const detail = (event as CustomEvent<{
        id:string
      }>).detail;

      if(detail?.id===openingId){
        setOpen(previous=>!previous);
      }
    };

    window.addEventListener(
      "techuvo:toggle-door-v57",handler
    );

    return ()=>window.removeEventListener(
      "techuvo:toggle-door-v57",handler
    );

  },[openingId]);

  const pivot = useRef<THREE.Group>(null);

  const w = width-.024;
  const h = height-.024;
  const wood = finish === "oak" || finish === "oak-dark";

  const leafProps = {
    design,finish,width:w,height:h
  };

  useFrame((_,delta)=>{
    if(!pivot.current)return;

    pivot.current.rotation.y = THREE.MathUtils.damp(
      pivot.current.rotation.y,
      open ? -Math.PI/2 : 0,
      6,delta
    );
  });

  return <group
    position={position}
    rotation={rotation}
    scale={scale}
    onClick={event=>{
      if(disableInteraction)return;
      event.stopPropagation();
      setOpen(previous=>!previous);
    }}
  >

    <group ref={pivot} position={[-w/2,.012,0]}>

      <group position={[w/2,h/2,0]}>

        {wood
          ? <Suspense fallback={<PaintedLeaf {...leafProps}/>}>
              <WoodLeaf {...leafProps}/>
            </Suspense>
          : <PaintedLeaf {...leafProps}/>
        }

        <Hardware width={w} height={h}/>

      </group>

    </group>

  </group>;
}
