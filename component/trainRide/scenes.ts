// The landscapes crossed by the train, as they are described in the story.
// Every value is either a number or a colour so that two neighbouring
// landscapes can be blended into each other.

export type PlantKind =
  | "pine"
  | "bare"
  | "birch"
  | "leafy"
  | "burnt"
  | "tower"
  | "house"
  | "bush";

export type LandmarkKind =
  | "montreal"
  | "cnTower"
  | "station"
  | "cabin"
  | "barn"
  | "silos"
  | "containers"
  | "neonBridge"
  | "waterfall"
  | "freight"
  | "deer"
  | "coyote"
  | "bear"
  | "people"
  | "amish"
  | "ambulance"
  | "runners"
  | "plane";

export type Landmark = {
  kind: LandmarkKind;
  /** Position inside the landscape, from 0 (entering) to 1 (leaving). */
  at: number;
};

export type Scene = {
  /** 0: the day before, 5: the epilogue, null: after the trip. */
  day: number | null;
  label: { fr: string; en: string };
  skyTop: string;
  skyLow: string;
  /** Multiplies every colour of the ground: white by day, blue at night. */
  light: string;
  /** 0 by day, 1 when windows, stars and headlights are on. */
  night: number;
  clouds: number;
  sunY: number;
  sun: string;
  /** Horizon: height, from rounded hills (0) to sharp peaks (1), snow line. */
  farHeight: number;
  farSharp: number;
  farSnow: number;
  far: string;
  midHeight: number;
  mid: string;
  ground: string;
  front: string;
  /** 0: no water, 1: wide lake between the horizon and the track. */
  water: number;
  waterColor: string;
  ice: number;
  /** Trees and buildings of the middle distance, then of the trackside. */
  midPlants: [PlantKind, number][];
  plants: [PlantKind, number][];
  /** Grass and flowers in front of the track. */
  flowers: number;
  /** Roses and tulips among the grass: only at the end, after the winter. */
  blooming?: boolean;
  landmarks: Landmark[];
};

const SKIES = {
  day: { skyTop: "#8FCBE0", skyLow: "#E4F3F1", light: "#FFFFFF", night: 0, clouds: 0.7, sunY: 26, sun: "#FFF3B8" },
  clear: { skyTop: "#6DB9E3", skyLow: "#D8F0F6", light: "#FFFFFF", night: 0, clouds: 0.35, sunY: 22, sun: "#FFF3B8" },
  pale: { skyTop: "#B5D3D8", skyLow: "#EFF1E6", light: "#F3F6F6", night: 0, clouds: 1, sunY: 40, sun: "#FFFBE6" },
  dawn: { skyTop: "#A9C4E0", skyLow: "#FBD9C4", light: "#F6E6E2", night: 0.15, clouds: 0.5, sunY: 72, sun: "#FFE1A8" },
  sunset: { skyTop: "#8E6FB0", skyLow: "#FFB070", light: "#FBD3BF", night: 0.3, clouds: 0.5, sunY: 82, sun: "#FFE08A" },
  dusk: { skyTop: "#4C4C8C", skyLow: "#DB93D4", light: "#A48BB8", night: 0.6, clouds: 0.3, sunY: 108, sun: "#FFC27A" },
  night: { skyTop: "#0B1533", skyLow: "#2A3A6E", light: "#5563A0", night: 1, clouds: 0.1, sunY: 125, sun: "#FFC27A" },
};

const LANDS = {
  boreal: {
    farHeight: 26, farSharp: 0, farSnow: 0, far: "#7FA39B",
    midHeight: 14, mid: "#4F7D6C", ground: "#8D9A62", front: "#6F8050",
    water: 0, waterColor: "#7FB4CC", ice: 0,
    midPlants: [["pine", 0.75]] as [PlantKind, number][],
    plants: [["pine", 0.35], ["bare", 0.3]] as [PlantKind, number][],
    flowers: 0.25, landmarks: [] as Landmark[],
  },
  city: {
    farHeight: 16, farSharp: 0, farSnow: 0, far: "#93A9B4",
    midHeight: 5, mid: "#7E939B", ground: "#A3AFA9", front: "#8C9A95",
    water: 0, waterColor: "#7FB4CC", ice: 0,
    midPlants: [["tower", 0.95]] as [PlantKind, number][],
    plants: [["leafy", 0.12]] as [PlantKind, number][],
    flowers: 0, landmarks: [] as Landmark[],
  },
  prairie: {
    farHeight: 5, farSharp: 0, farSnow: 0, far: "#C2B67F",
    midHeight: 4, mid: "#CFBC78", ground: "#DEC682", front: "#C9AC63",
    water: 0, waterColor: "#8FBAD0", ice: 0,
    midPlants: [] as [PlantKind, number][],
    plants: [["bush", 0.16]] as [PlantKind, number][],
    flowers: 0.8, landmarks: [] as Landmark[],
  },
  rockies: {
    farHeight: 84, farSharp: 1, farSnow: 1, far: "#7C8FA3",
    midHeight: 22, mid: "#3F6E63", ground: "#7F9A5E", front: "#65834C",
    water: 0, waterColor: "#2FB39A", ice: 0,
    midPlants: [["pine", 0.85]] as [PlantKind, number][],
    plants: [["pine", 0.5]] as [PlantKind, number][],
    flowers: 0.3, landmarks: [] as Landmark[],
  },
  coast: {
    farHeight: 58, farSharp: 0.75, farSnow: 0.5, far: "#7E97AC",
    midHeight: 8, mid: "#5C8A78", ground: "#8DB86A", front: "#6FA254",
    water: 0.8, waterColor: "#4E9CC2", ice: 0,
    midPlants: [["tower", 0.45], ["leafy", 0.35]] as [PlantKind, number][],
    plants: [["leafy", 0.45]] as [PlantKind, number][],
    flowers: 1, blooming: true, landmarks: [] as Landmark[],
  },
};

const scene = (
  day: number | null,
  fr: string,
  en: string,
  sky: keyof typeof SKIES,
  land: keyof typeof LANDS,
  overrides: Partial<Scene> = {},
): Scene => ({ day, label: { fr, en }, ...SKIES[sky], ...LANDS[land], ...overrides });

const SCENES_DATA = {
  // Day 0 and 1
  montreal: scene(0, "Départ de Montréal", "Leaving Montreal", "day", "city", {
    farHeight: 34, far: "#7FA58C", midPlants: [["tower", 0.6], ["leafy", 0.3]],
    plants: [["leafy", 0.35], ["house", 0.12]], ground: "#9DB27A", front: "#7F9A62",
    landmarks: [{ kind: "montreal", at: 0.8 }],
  }),
  corridor: scene(0, "Coucher de soleil vers Toronto", "Sunset on the way to Toronto", "sunset", "boreal", {
    farHeight: 10, midHeight: 6, midPlants: [["leafy", 0.35]], plants: [["leafy", 0.2], ["bush", 0.2]],
    ground: "#A9B56A", landmarks: [{ kind: "barn", at: 0.5 }],
  }),
  torontoNight: scene(0, "Toronto, la nuit", "Toronto by night", "night", "city", {
    landmarks: [{ kind: "cnTower", at: 0.55 }],
  }),
  torontoDay: scene(1, "Gare de Toronto, sous les gratte-ciels", "Toronto station, under the skyscrapers", "clear", "city", {
    landmarks: [
      { kind: "cnTower", at: 0.2 }, { kind: "people", at: 0.12 },
      { kind: "station", at: 0.45 }, { kind: "people", at: 0.5 },
    ],
  }),
  suburbs: scene(1, "Périphérie de Toronto, à 20 km/h", "Toronto's outskirts, at 20 km/h", "clear", "city", {
    midPlants: [["leafy", 0.45], ["tower", 0.12]], plants: [["house", 0.4], ["leafy", 0.25]],
    ground: "#A6BC7C", front: "#86A062", mid: "#86A57F", flowers: 0.3,
  }),
  ontario: scene(1, "En route à travers l’Ontario", "Crossing Ontario", "day", "boreal", {
    midPlants: [["leafy", 0.3], ["pine", 0.45]], plants: [["bare", 0.2], ["pine", 0.2], ["leafy", 0.1]],
  }),
  nowhere: scene(1, "Premier arrêt, au milieu de l’inconnu", "First stop, in the middle of nowhere", "pale", "boreal", {
    midPlants: [["bare", 0.25], ["pine", 0.2]], plants: [["bush", 0.15]], ground: "#B3AD83", front: "#968E66", mid: "#8C9A80",
    landmarks: [{ kind: "cabin", at: 0.4 }, { kind: "people", at: 0.5 }],
  }),
  forest: scene(1, "Pins verts et arbres sans feuilles", "Green pines and leafless trees", "pale", "boreal", {
    plants: [["pine", 0.45], ["bare", 0.45]],
  }),
  lakes: scene(1, "Lacs à peine dégelés", "Barely thawed lakes", "pale", "boreal", {
    water: 1, waterColor: "#86B3C6", ice: 1, plants: [["bare", 0.15], ["bush", 0.2]],
  }),
  houses: scene(1, "Maisons le long de la voie", "Houses along the track", "dawn", "boreal", {
    plants: [["house", 0.45], ["pine", 0.2], ["bare", 0.1]],
  }),
  sunset: scene(1, "Le bouquet final", "The grand finale", "sunset", "boreal", {
    water: 0.7, waterColor: "#F2A98C", plants: [["pine", 0.2]],
  }),
  night1: scene(1, "Première nuit à bord", "First night on board", "night", "boreal", {
    plants: [["pine", 0.4]],
  }),
  // Day 2
  morning1: scene(2, "Lente progression vers l’Ouest", "Slow progress westward", "dawn", "boreal", {
    water: 0.3, waterColor: "#B9C9D6", plants: [["pine", 0.3], ["bare", 0.2]],
  }),
  amish: scene(2, "Arrêt en gare, 11 h 30", "Station stop, 11:30 AM", "clear", "boreal", {
    plants: [["pine", 0.15], ["house", 0.12]],
    landmarks: [{ kind: "people", at: 0.22 }, { kind: "cabin", at: 0.35 }, { kind: "amish", at: 0.5 }],
  }),
  lakeland: scene(2, "Forêts marécageuses et lacs gelés", "Marshy forests and frozen lakes", "day", "boreal", {
    water: 0.85, waterColor: "#7DA9BE", ice: 0.7, plants: [["bare", 0.3], ["pine", 0.2], ["bush", 0.3]],
  }),
  dome: scene(2, "Vue du wagon panoramique", "The view from the panoramic car", "clear", "boreal", {
    farHeight: 36, water: 0.5, waterColor: "#5FA6CB", plants: [["pine", 0.4], ["birch", 0.25]],
  }),
  dusk: scene(2, "À l’heure du dîner", "Dinner time", "sunset", "boreal", {
    farHeight: 12, midPlants: [["pine", 0.3], ["leafy", 0.2]], plants: [["bush", 0.2], ["birch", 0.15]], ground: "#B2AC6B",
  }),
  winnipeg: scene(2, "Winnipeg et son pont fluorescent, 22 h", "Winnipeg and its fluorescent bridge, 10 PM", "night", "city", {
    midPlants: [["tower", 0.55]], water: 0.8, waterColor: "#5C78B8", plants: [],
    landmarks: [{ kind: "neonBridge", at: 0.45 }, { kind: "people", at: 0.25 }],
  }),
  night2: scene(2, "Deuxième nuit à bord", "Second night on board", "night", "prairie", {
    plants: [["bush", 0.2], ["leafy", 0.08]],
  }),
  // Day 3
  prairie: scene(3, "Les prairies canadiennes", "The Canadian prairies", "clear", "prairie", {
    landmarks: [{ kind: "deer", at: 0.35 }, { kind: "coyote", at: 0.8 }],
  }),
  silos: scene(3, "Fermes et silos à grains", "Farms and grain silos", "clear", "prairie", {
    landmarks: [{ kind: "silos", at: 0.3 }, { kind: "barn", at: 0.75 }],
  }),
  containers: scene(3, "La ville de containers", "The container city", "pale", "prairie", {
    ground: "#B5B3A6", front: "#97968A", plants: [], flowers: 0.05,
    landmarks: [
      { kind: "containers", at: 0.1 }, { kind: "containers", at: 0.26 }, { kind: "containers", at: 0.42 },
      { kind: "people", at: 0.5 }, { kind: "containers", at: 0.58 }, { kind: "containers", at: 0.74 },
    ],
  }),
  safari: scene(3, "Safari depuis le dôme", "Safari from the dome", "day", "prairie", {
    water: 0.3, plants: [["bush", 0.35]],
    landmarks: [{ kind: "deer", at: 0.2 }, { kind: "deer", at: 0.27 }, { kind: "coyote", at: 0.65 }, { kind: "deer", at: 0.9 }],
  }),
  lonely: scene(3, "Gares esseulées", "Lonely stations", "sunset", "prairie", {
    landmarks: [{ kind: "cabin", at: 0.3 }, { kind: "silos", at: 0.75 }],
  }),
  night3: scene(3, "Troisième nuit à bord", "Third night on board", "night", "prairie", {
    farHeight: 24, farSharp: 0.5,
  }),
  // Day 4
  jasper: scene(4, "Jasper, entre les monts enneigés", "Jasper, among snow-capped mountains", "day", "rockies", {
    plants: [["house", 0.28], ["pine", 0.3]], landmarks: [{ kind: "station", at: 0.45 }, { kind: "people", at: 0.5 }],
  }),
  engines: scene(4, "Trois locomotives pour grimper", "Three locomotives for the climb", "day", "rockies", {
    landmarks: [{ kind: "people", at: 0.2 }],
  }),
  rockies: scene(4, "Les Rocheuses", "The Rockies", "clear", "rockies", { farHeight: 92 }),
  emerald: scene(4, "Lac émeraude, conifères et bouleaux", "Emerald lake, conifers and birches", "clear", "rockies", {
    water: 0.95, plants: [["birch", 0.45], ["pine", 0.2]],
  }),
  fauna: scene(4, "Un ours et une biche", "A bear and a deer", "clear", "rockies", {
    water: 0.4, plants: [["birch", 0.35], ["pine", 0.3]], flowers: 0.7,
    landmarks: [{ kind: "bear", at: 0.35 }, { kind: "deer", at: 0.62 }],
  }),
  bigLakes: scene(4, "Lacs immenses au pied des falaises", "Immense lakes below the cliffs", "day", "rockies", {
    farHeight: 66, farSnow: 0.5, water: 1, waterColor: "#3E86B8", midHeight: 6, midPlants: [["pine", 0.3]], plants: [],
  }),
  falls: scene(4, "Cascades", "Waterfalls", "day", "rockies", {
    farHeight: 70, farSnow: 0.6, midHeight: 40, mid: "#5B6F70", water: 0.6, waterColor: "#5CA6C4", plants: [["pine", 0.12]],
    midPlants: [["pine", 0.4]], landmarks: [{ kind: "waterfall", at: 0.35 }, { kind: "waterfall", at: 0.75 }],
  }),
  burnt: scene(4, "Forêts brûlées", "Burnt forests", "pale", "rockies", {
    farHeight: 52, farSharp: 0.6, farSnow: 0.2, mid: "#7D746B", ground: "#8F8272", front: "#75695C",
    midPlants: [["burnt", 0.8]], plants: [["burnt", 0.7]], flowers: 0.05,
  }),
  freight: scene(4, "Trains de plusieurs kilomètres", "Trains several kilometres long", "day", "rockies", {
    farHeight: 48, farSharp: 0.6, farSnow: 0.3, plants: [],
    landmarks: [{ kind: "freight", at: 0.5 }],
  }),
  highlands: scene(4, "Comme un paysage écossais", "Like a Scottish landscape", "pale", "boreal", {
    farHeight: 44, far: "#8FA678", midHeight: 26, mid: "#83A05C", ground: "#93AE60", front: "#7A974B",
    midPlants: [], plants: [["bush", 0.12]], flowers: 0.9,
  }),
  lastEvening: scene(4, "Le dernier soir", "The last evening", "dusk", "boreal", {
    farHeight: 46, farSharp: 0.4, midHeight: 20, midPlants: [["pine", 0.3]], plants: [["pine", 0.15]],
  }),
  night4: scene(4, "Dernière nuit à bord", "Last night on board", "night", "boreal", {
    farHeight: 54, farSharp: 0.6, plants: [["pine", 0.35]],
  }),
  ambulance: scene(4, "Arrêt hors gare, 22 h 30", "Unscheduled stop, 10:30 PM", "night", "boreal", {
    farHeight: 50, farSharp: 0.6, plants: [["pine", 0.25]], landmarks: [{ kind: "ambulance", at: 0.4 }],
  }),
  // Epilogue
  coast: scene(5, "Arrivée à Vancouver", "Arriving in Vancouver", "dawn", "coast", {
    landmarks: [{ kind: "station", at: 0.6 }],
  }),
  vancouver: scene(5, "Arbres verts, roses et tulipes", "Green trees, roses and tulips", "clear", "coast", {
    water: 0.2, plants: [["leafy", 0.6]],
  }),
  marathon: scene(5, "Marathon de Vancouver", "Vancouver marathon", "clear", "coast", {
    water: 0.2, midPlants: [["tower", 0.8]],
    landmarks: [{ kind: "runners", at: 0.2 }, { kind: "runners", at: 0.5 }, { kind: "runners", at: 0.8 }],
  }),
  ocean: scene(null, "D’un océan à l’autre", "Coast to coast", "sunset", "coast", {
    water: 1, waterColor: "#B9A0CE", midPlants: [], midHeight: 3, plants: [["leafy", 0.08]],
    landmarks: [{ kind: "plane", at: 0.3 }],
  }),
};

export type SceneId = keyof typeof SCENES_DATA;

export const SCENES: Record<SceneId, Scene> = SCENES_DATA;

export const isSceneId = (value: unknown): value is SceneId =>
  typeof value === "string" && value in SCENES;

/** From this landscape on, two more locomotives pull the train. */
export const EXTRA_ENGINES_SCENE: SceneId = "engines";
