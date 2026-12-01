import type { SceneId } from "./scenes";

/**
 * Invisible anchor placed inside the story. When it reaches the reading line,
 * the train at the bottom of the screen enters the matching landscape.
 */
const SceneMark = ({ scene }: { scene: SceneId }) => (
  <span data-scene={scene} aria-hidden="true" />
);

export default SceneMark;
