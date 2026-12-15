import type {FloorColorAuditV8016B16} from "../../engine/lighting/floorColorAuditV8016B16";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { getPolyhavenMaterial } from "../../services/polyhavenMaterials";
import { getAmbientcgMaterial } from "../../services/ambientcgMaterials";
import {decorativeDetailRepeatV46,normalReliefFactorV46} from "../../engine/lighting/interiorFinishV46";

type Props = {
  assetId: string;
  provider?: "polyhaven" | "ambientcg";
  width: number;
  height: number;
  selected: boolean;
  side: THREE.Side;
  tint?: string;
  worldUV: boolean;
  floorAudit?:FloorColorAuditV8016B16;
};

const loader = new THREE.TextureLoader();
const cache = new Map<string, Promise<THREE.Texture>>();

function loadTexture(url: string): Promise<THREE.Texture> {
  const existing = cache.get(url);
  if (existing) return existing;

  const request: Promise<THREE.Texture> =
    new Promise<THREE.Texture>((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    }).catch((error: unknown) => {
      cache.delete(url);
      throw error;
    });

  cache.set(url, request);
  return request;
}

export default function OnlinePbrMaterial({
  assetId,
  provider = "polyhaven",
  width,
  height,
  selected,
  side,
  tint,
  worldUV,
  floorAudit="normal",
}: Props) {
  const [textures, setTextures] = useState<(THREE.Texture | null)[] | null>(null);
  const [failed, setFailed] = useState(false);


  useEffect(() => {
    let active = true;
    setTextures(null);
    setFailed(false);

    (provider === "ambientcg"
      ? getAmbientcgMaterial(assetId)
      : getPolyhavenMaterial(assetId))
      .then(async maps => {
        const color = await loadTexture(maps.color);

        const optional = await Promise.allSettled([
          loadTexture(maps.normal),
          loadTexture(maps.roughness),
        ]);

        const normal =
          optional[0].status === "fulfilled"
            ? optional[0].value
            : null;

        const roughness =
          optional[1].status === "fulfilled"
            ? optional[1].value
            : null;

        return [color, normal, roughness];
      })
      .then(result => {
        if (active) setTextures(result);
      })
      .catch(error => {
        if (active) setFailed(true);
        console.error(
          `Online PBR loading failed: ${provider}:${assetId}`,
          error
        );
      });

    return () => {
      active = false;
    };
  }, [assetId, provider]);

  const finishKey = `library:${provider}:${assetId}`;
  const detailRepeat = decorativeDetailRepeatV46(finishKey);
  const prepared = useMemo(() => {
    if (!textures) return null;

    return textures.map((source, index) => {
      if (!source) return null;
        const texture = source.clone();
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(
        worldUV ? detailRepeat : Math.max(0.1, width * detailRepeat),
        worldUV ? detailRepeat : Math.max(0.1, height * detailRepeat)
      );
      texture.anisotropy = 8;

      if (index === 0) {
        texture.colorSpace = THREE.SRGBColorSpace;
      }

      texture.needsUpdate = true;
      return texture;
    });
  }, [textures, width, height, worldUV, detailRepeat]);

  useEffect(() => {
    return () => {
      prepared?.forEach(texture => texture?.dispose());
    };
  }, [prepared]);

  if (!prepared) {
    return (
      <meshStandardMaterial
        color={failed ? "#ff00cc" : selected ? "#e8c58a" : tint || "#dddddd"}
        roughness={0.85}
        side={side}
      />
    );
  }

  if(floorAudit==="albedo")return <meshBasicMaterial color="#ffffff" map={prepared[0]} side={side} toneMapped={false} fog={false}/>;
  return (
    <meshStandardMaterial
      color={floorAudit==="neutral-tint"?"#ffffff":selected ? "#e8c58a" : tint || "#ffffff"}
      envMapIntensity={floorAudit==="no-env"?0:1}
      map={prepared[0]}
      normalMap={floorAudit==="no-normal"?null:prepared[1] ?? null}
      normalScale={new THREE.Vector2(0.65*normalReliefFactorV46(finishKey), 0.65*normalReliefFactorV46(finishKey))}
      roughnessMap={prepared[2] ?? null}
      roughness={1}
      metalness={0}
      side={side}
    />
  );
}
