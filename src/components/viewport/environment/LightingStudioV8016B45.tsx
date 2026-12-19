import {
  PRESETS_V45,
  resolveLightingStudioV45,
  type LightingStudioV45,
  type LightingPresetV45,
  type DaylightModeV45
} from "../../../engine/lighting/lightingStudioV8016B45";

import type {
  SiteVisualSettingsV75
} from "../../../engine/site/siteVisualsV75";

type Props = {
  visuals: SiteVisualSettingsV75;
  onChange:(changes:Partial<SiteVisualSettingsV75>)=>void;
};

const labelStyle = {
  display:"grid",
  gap:5,
  fontSize:11,
  color:"#45616a",
  fontWeight:600
} as const;

const inputStyle = {
  width:"100%",
  padding:8,
  background:"#fff",
  color:"#24444b",
  border:"1px solid #bdcdd0",
  boxSizing:"border-box"
} as const;

export default function LightingStudioV8016B45({
  visuals,onChange
}:Props) {

  const saved = visuals.lightingStudioV45;
  const current = resolveLightingStudioV45(saved);

  function update(patch:Partial<LightingStudioV45>) {
    onChange({
      lightingStudioV45:{
        ...current,...patch,preset:"custom"
      }
    });
  }

  function choosePreset(value:string) {
    if(value === "original") {
      onChange({lightingStudioV45:undefined});
      return;
    }

    if(value === "custom") {
      update({});
      return;
    }

    const key = value as Exclude<LightingPresetV45,"custom">;
    const preset = PRESETS_V45[key];

    if(!preset) return;

    onChange({
      lightingStudioV45:{...preset},
      skyPresetV772:key === "warm" ? "golden-hour" :
        key === "diffuse" ? "overcast" : "partly-cloudy"
    });
  }

  const ranges = [
    {key:"diffuseFill",label:"Interior ambient fill",min:0,max:2,step:.05},
    {key:"roomPower",label:"Room light power",min:0,max:2,step:.05},
    {key:"daylightPower",label:"Window daylight strength",min:0,max:3,step:.05},
    {key:"sunPower",label:"Sunlight intensity",min:0,max:2,step:.05},
    {key:"exposureScale",label:"Camera exposure",min:.6,max:1.5,step:.05}
  ] as const;

  return (
    <details open style={{
      border:"1px solid #bfd1d0",
      padding:10,
      background:"#f4f9f8"
    }}>

      <summary style={{
        cursor:"pointer",fontWeight:750,
        fontSize:13,color:"#244e48"
      }}>Lighting Studio</summary>

      <div style={{display:"grid",gap:12,marginTop:12}}>

        <label style={labelStyle}>Lighting preset
          <select
            style={inputStyle}
            value={saved ? current.preset : "original"}
            onChange={e=>choosePreset(e.target.value)}
          >
            <option value="original">Default / URL settings</option>
            <option value="natural">Natural daylight</option>
            <option value="warm">Warm daylight</option>
            <option value="diffuse">Soft diffuse</option>
            <option value="cinematic">Cinematic interior</option>
            <option value="custom">Custom</option>
          </select>
        </label>

        <label style={labelStyle}>Window lighting
          <select
            style={inputStyle}
            value={current.daylightMode}
            onChange={e=>update({
              daylightMode:e.target.value as DaylightModeV45
            })}
          >
            <option value="off">Off</option>
            <option value="window">Window spotlight</option>
            <option value="area">Soft area daylight</option>
          </select>
        </label>

        <label style={{display:"flex",gap:7,fontSize:11}}>
          <input type="checkbox" checked={current.neutral}
            onChange={e=>update({neutral:e.target.checked})}/>
          Neutral light colors
        </label>

        <label style={{display:"flex",gap:7,fontSize:11}}>
          <input type="checkbox" checked={current.roomOnly}
            onChange={e=>update({roomOnly:e.target.checked})}/>
          Room-aware window lighting
        </label>

        {ranges.map(range=>(
          <label key={range.key} style={labelStyle}>
            <span style={{
              display:"flex",justifyContent:"space-between"
            }}>
              {range.label}
              <strong>{current[range.key].toFixed(2)}</strong>
            </span>

            <input type="range"
              style={{width:"100%",accentColor:"#286458"}}
              min={range.min}
              max={range.max}
              step={range.step}
              value={current[range.key]}
              onChange={e=>update({
                [range.key]:Number(e.target.value)
              })}
            />
          </label>
        ))}

        <div style={{fontSize:10,color:"#647e80"}}>
          Lighting appearance is independent of Balanced
          and Cinema graphics quality. Room lighting is
          available in Explore.
        </div>

      </div>
    </details>
  );
}
