import { useEffect, useMemo } from 'react';
import {
  createAsphaltTexture,
  createBrickTextures,
  createChainLinkTexture,
  createInteriorCeramicTextures,
  createOchreEarthTextures,
  createPalmTrunkTextures,
  createRoofTileTextures,
  createSmoothConcreteTextures,
  createVenezuelaFlagTexture,
  createWashedPebbleTextures,
  createWoodSoffitTextures,
} from './proceduralTextures';

let cachedTextures: ReturnType<typeof buildAllTextures> | null = null;
let refCount = 0;

function buildAllTextures() {
  return {
    brick: createBrickTextures(4.2, 2.4),
    roofTile: createRoofTileTextures(9, 4.5),
    woodSoffit: createWoodSoffitTextures(6, 3),
    pebble: createWashedPebbleTextures(1.2, 8),
    earth: createOchreEarthTextures(4.5, 4.5),
    concrete: createSmoothConcreteTextures(3, 2),
    ceramic: createInteriorCeramicTextures(14, 14),
    asphalt: createAsphaltTexture(2, 10),
    chainLink: createChainLinkTexture(18, 1.2),
    flag: createVenezuelaFlagTexture(),
    palmTrunk: createPalmTrunkTextures(),
  };
}

export function useSceneTextures() {
  const textures = useMemo(() => {
    if (!cachedTextures) {
      cachedTextures = buildAllTextures();
    }
    return cachedTextures;
  }, []);

  useEffect(() => {
    refCount += 1;
    return () => {
      refCount -= 1;
      if (refCount <= 0 && cachedTextures) {
        Object.values(cachedTextures).forEach((item) => {
          if ('dispose' in item && typeof item.dispose === 'function') {
            item.dispose();
          } else if (item && typeof item === 'object') {
            Object.values(item).forEach((sub) => {
              if (sub && typeof sub.dispose === 'function') sub.dispose();
            });
          }
        });
        cachedTextures = null;
      }
    };
  }, []);

  return textures;
}
