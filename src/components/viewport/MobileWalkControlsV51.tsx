
import {useEffect,useRef,useState} from "react";
import type {PointerEvent} from "react";
import "./MobileWalkControlsV51.css";

function send(x:number,y:number){
  window.dispatchEvent(new CustomEvent(
    "techuvo:touch-walk-v51",
    {detail:{kind:"move",x,y}}
  ));
}

export default function MobileWalkControlsV51(){
  const pointer=useRef<number|null>(null);
  const [knob,setKnob]=useState({x:0,y:0});

  useEffect(()=>{
    const reset=()=>{
      pointer.current=null;
      send(0,0);
    };

    window.addEventListener("blur",reset);

    return ()=>{
      window.removeEventListener("blur",reset);
      reset();
    };
  },[]);

  function move(event:PointerEvent<HTMLDivElement>){
    const rect=event.currentTarget.getBoundingClientRect();

    let x=(event.clientX-rect.left-rect.width/2)/(rect.width*.35);
    let y=(event.clientY-rect.top-rect.height/2)/(rect.height*.35);

    const length=Math.hypot(x,y);

    if(length>1){
      x/=length;
      y/=length;
    }

    setKnob({x:x*23,y:y*23});
    send(x,y);
  }

  function stop(event:PointerEvent<HTMLDivElement>){
    if(pointer.current!==event.pointerId)return;
    pointer.current=null;
    setKnob({x:0,y:0});
    send(0,0);
  }

  return <div className="techuvo-touch-nav-v51">
    <div
      className="techuvo-touch-joystick-v51"
      aria-label="Movement joystick"
      onPointerDown={event=>{
        if(pointer.current!==null)return;
        event.preventDefault();
        pointer.current=event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event=>{
        if(pointer.current===event.pointerId)move(event);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      <div className="techuvo-touch-knob-v51"
        style={{
          transform:`translate(${knob.x}px,${knob.y}px)`
        }}
      />
    </div>
  </div>;
}
