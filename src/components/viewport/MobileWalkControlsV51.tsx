
import {useEffect, useRef, useState} from "react";
import type {PointerEvent} from "react";
import "./MobileWalkControlsV51.css";

function send(kind:"move"|"look", x:number, y:number) {
  window.dispatchEvent(new CustomEvent(
    "techuvo:touch-walk-v51",
    {detail:{kind,x,y}}
  ));
}

export default function MobileWalkControlsV51() {
  const movementPointer = useRef<number|null>(null);
  const lookPointer = useRef<number|null>(null);
  const lastLook = useRef({x:0,y:0});
  const [knob,setKnob] = useState({x:0,y:0});

  useEffect(() => {
    const reset = () => {
      movementPointer.current = null;
      lookPointer.current = null;
      send("move",0,0);
    };
    window.addEventListener("blur",reset);
    return () => {
      window.removeEventListener("blur",reset);
      reset();
    };
  },[]);

  function move(event:PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();

    let x = (event.clientX-rect.left-rect.width/2)/(rect.width*.36);
    let y = (event.clientY-rect.top-rect.height/2)/(rect.height*.36);

    const length = Math.hypot(x,y);

    if(length>1) {
      x/=length;
      y/=length;
    }

    setKnob({x:x*30,y:y*30});
    send("move",x,y);
  }

  function stop(event:PointerEvent<HTMLDivElement>) {
    if(movementPointer.current!==event.pointerId)return;
    movementPointer.current=null;
    setKnob({x:0,y:0});
    send("move",0,0);
  }

  function stopLook(event:PointerEvent<HTMLDivElement>) {
    if(lookPointer.current===event.pointerId) {
      lookPointer.current=null;
    }
  }

  return <div className="techuvo-touch-nav-v51">
    <div
      className="techuvo-touch-joystick-v51"
      aria-label="Walking joystick"
      onPointerDown={event=>{
        if(movementPointer.current!==null)return;
        event.preventDefault();
        movementPointer.current=event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event=>{
        if(movementPointer.current===event.pointerId)move(event);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      <span>Move</span>
      <div className="techuvo-touch-knob-v51"
        style={{transform:`translate(${knob.x}px,${knob.y}px)`}}/>
    </div>

    <div
      className="techuvo-touch-look-v51"
      aria-label="Drag to look around"
      onPointerDown={event=>{
        if(lookPointer.current!==null)return;
        event.preventDefault();
        lookPointer.current=event.pointerId;
        lastLook.current={x:event.clientX,y:event.clientY};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event=>{
        if(lookPointer.current!==event.pointerId)return;
        send("look",
          (event.clientX-lastLook.current.x)*1.5,
          (event.clientY-lastLook.current.y)*1.5
        );
        lastLook.current={x:event.clientX,y:event.clientY};
      }}
      onPointerUp={stopLook}
      onPointerCancel={stopLook}
      onLostPointerCapture={stopLook}
    >
      <span>Drag to look</span>
      <strong>✥</strong>
    </div>
  </div>;
}
