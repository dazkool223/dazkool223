import type { ComponentType } from "react";
import DoodlyFigure from "./DoodlyFigure";
import HarmoniumFigure from "./HarmoniumFigure";
import JigsawFigure from "./JigsawFigure";
import PatchmeFigure from "./PatchmeFigure";
import UtilityFigure from "./UtilityFigure";

/** Project figures, keyed by experiment name in data.ts. */
export const figures: Record<string, ComponentType> = {
  patchme: PatchmeFigure,
  doodly: DoodlyFigure,
  utility: UtilityFigure,
  harmonium: HarmoniumFigure,
  jigsaw: JigsawFigure,
};
