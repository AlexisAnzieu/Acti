import { Box } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";

import type { Locale } from "../NavbarComponent";
import { type Stop, drawFrame, EXTRA_LENGTH, VIEW_HEIGHT } from "./draw";
import { type SceneId, EXTRA_ENGINES_SCENE, isSceneId, SCENES } from "./scenes";
import { createThrottle } from "./throttle";

/** Height of the screen at which the text is considered as being read. */
const READING_LINE = 0.45;

/** Shortest landscape, in units of track. */
const MIN_LENGTH = 150;

type Ride = {
  ids: SceneId[];
  stops: Stop[];
  /** Units of track per pixel scrolled. */
  speed: number;
  maxScroll: number;
};

const dayLabel = (id: SceneId, lang: Locale) => {
  const { day } = SCENES[id];
  if (day === null) return null;
  if (day === 5) return lang === "fr" ? "Épilogue" : "Epilogue";
  return `${lang === "fr" ? "Jour" : "Day"} ${day}`;
};

/**
 * Descriptions may follow each other on the same line: leave each landscape the
 * time to be seen, while staying as close as possible to its place in the text
 * (least squares, by merging the groups that are too close).
 */
const spread = (wanted: number[]): number[] => {
  const groups: { sum: number; count: number }[] = [];
  wanted.forEach((value, i) => {
    groups.push({ sum: value - i * MIN_LENGTH, count: 1 });
    while (groups.length > 1) {
      const last = groups[groups.length - 1];
      const before = groups[groups.length - 2];
      if (before.sum / before.count <= last.sum / last.count) break;
      groups.pop();
      before.sum += last.sum;
      before.count += last.count;
    }
  });
  const starts: number[] = [];
  groups.forEach(({ sum, count }) => {
    for (let k = 0; k < count; k++) starts.push(sum / count + starts.length * MIN_LENGTH);
  });
  // The ride begins at the very top of the page.
  starts[0] = Math.min(0, starts[0]);
  return starts;
};

/**
 * Strip stuck at the bottom of the screen: the train moves forward as the
 * reader scrolls, through the landscapes announced by the <SceneMark>s.
 * The train can also be held and pulled sideways to scroll the page.
 * Hidden from assistive technologies: it only doubles the page's own scroll.
 */
const TrainRide = ({ lang }: { lang: Locale }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const [sceneId, setSceneId] = useState<SceneId | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const handle = handleRef.current;
    if (!canvas || !ctx || !handle) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let ride: Ride | null = null;
    let width = 0;
    let readingHeight = 0;
    let readingWidth = 0;
    let current: number | null = null;
    let engines = 0;
    let pull = 0;
    let request = 0;
    let lastTime = 0;
    let shown: SceneId | null = null;

    const measure = () => {
      const { clientWidth, clientHeight } = canvas;
      if (!clientWidth || !clientHeight) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(clientWidth * ratio);
      const pixelHeight = Math.round(clientHeight * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const scale = clientHeight / VIEW_HEIGHT;
      width = clientWidth / scale;

      // Mobile browsers show and hide their toolbar while scrolling: ignore it,
      // otherwise the whole ride would jump.
      if (readingWidth !== clientWidth || Math.abs(window.innerHeight - readingHeight) > 160) {
        readingWidth = clientWidth;
        readingHeight = window.innerHeight;
      }

      const marks = Array.from(document.querySelectorAll<HTMLElement>("[data-scene]")).filter((mark) =>
        isSceneId(mark.dataset.scene),
      );
      if (!marks.length) {
        ride = null;
        return;
      }
      const tops = marks.map(
        (mark) => mark.getBoundingClientRect().top + window.scrollY - readingHeight * READING_LINE,
      );
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      // Same average landscape length on every screen; long texts (mobile)
      // would otherwise make it endless, short ones make it frantic.
      const average = (tops[tops.length - 1] - tops[0]) / Math.max(1, tops.length - 1);
      const wanted = Math.max(520, width * 0.45);
      const speed = Math.min(2.6, Math.max(0.7, wanted / Math.max(1, average)));

      const starts = spread(tops.map((top) => top * speed));
      const ids = marks.map((mark) => mark.dataset.scene as SceneId);
      ride = {
        ids,
        stops: ids.map((id, i) => ({ scene: SCENES[id], start: starts[i] })),
        speed,
        maxScroll,
      };
    };

    const indexAt = (distance: number) => {
      if (!ride) return 0;
      let i = 0;
      while (i < ride.stops.length - 1 && ride.stops[i + 1].start <= distance) i++;
      return i;
    };

    const tick = (time: number) => {
      request = 0;
      if (!ride) return;
      const { ids, stops, speed, maxScroll } = ride;
      const elapsed = lastTime ? Math.min(64, time - lastTime) : 16;
      lastTime = time;

      const advance = throttle.advance(elapsed);
      if (advance) window.scrollBy(0, advance);

      const end = maxScroll * speed;
      const scroll = Math.min(maxScroll, Math.max(0, window.scrollY));
      let target = scroll * speed;
      const still = reducedMotion.matches;
      if (still) {
        // No travelling: one fixed picture per landscape.
        const i = indexAt(target);
        target = (stops[i].start + (stops[i + 1]?.start ?? Math.max(end, stops[i].start))) / 2;
      }

      const first = current === null;
      if (current === null || still) current = target;
      else {
        current += (target - current) * (1 - Math.exp(-elapsed / 110));
        if (Math.abs(target - current) < 0.3) current = target;
      }

      const index = indexAt(current);
      const extraFrom = ids.indexOf(EXTRA_ENGINES_SCENE);
      const extraTarget = extraFrom >= 0 && index >= extraFrom ? 1 : 0;
      // The first picture may already be past Jasper (reload, back button).
      if (still || first) engines = extraTarget;
      else {
        engines += (extraTarget - engines) * (1 - Math.exp(-elapsed / 260));
        if (Math.abs(extraTarget - engines) < 0.004) engines = extraTarget;
      }

      const progress = end > 0 ? current / end : 0;
      const head = width * (0.44 + 0.22 * progress) - engines * Math.min(60, width * 0.08);

      const scale = canvas.clientHeight / VIEW_HEIGHT;
      // The train follows the hand, then goes back to its place.
      const room = width - 8 - head - (engines > 0 ? EXTRA_LENGTH : 0);
      const pullTarget = Math.min(room, Math.max(40 - head, throttle.pull / scale));
      pull += (pullTarget - pull) * (1 - Math.exp(-elapsed / (throttle.held ? 35 : 120)));
      if (still || Math.abs(pullTarget - pull) < 0.3) pull = pullTarget;
      handle.style.width = `${Math.round((head + pull + engines * EXTRA_LENGTH) * scale)}px`;

      ctx.setTransform(canvas.height / VIEW_HEIGHT, 0, 0, canvas.height / VIEW_HEIGHT, 0, 0);
      drawFrame(ctx, { width, distance: current, head, pull, end, stops, extraEngines: engines });

      if (ids[index] !== shown) {
        shown = ids[index];
        setSceneId(shown);
      }
      const moving = current !== target || engines !== extraTarget || pull !== pullTarget;
      if (moving || throttle.pull) schedule();
      else lastTime = 0;
    };

    const schedule = () => {
      if (!request) request = requestAnimationFrame(tick);
    };
    const throttle = createThrottle(handle, schedule);
    const refresh = () => {
      measure();
      schedule();
    };

    refresh();
    const observer = new ResizeObserver(refresh);
    observer.observe(canvas);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    reducedMotion.addEventListener?.("change", schedule);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      throttle.dispose();
      window.removeEventListener("scroll", schedule);
      reducedMotion.removeEventListener?.("change", schedule);
    };
  }, []);

  const day = sceneId && dayLabel(sceneId, lang);

  return (
    <Box
      className="train-ride"
      aria-hidden="true"
      data-ready={sceneId ? "" : undefined}
      position="sticky"
      bottom={0}
      zIndex={20}
      mt={{ base: 10, md: 16 }}
      pointerEvents="none"
      userSelect="none"
    >
      <canvas ref={canvasRef} className="train-ride__canvas" />
      <div ref={handleRef} className="train-ride__handle">
        <div className="train-ride__grip">
          <svg viewBox="0 0 44 20" width="44" height="20">
            <path className="train-ride__up" d="M14 5 L8 10 L14 15" />
            <path className="train-ride__down" d="M30 5 L36 10 L30 15" />
            <path d="M22 6 V14" />
          </svg>
        </div>
      </div>
      {sceneId && (
        <Box className="train-ride__label">
          {day && <strong>{day}</strong>}
          <span>{SCENES[sceneId].label[lang]}</span>
        </Box>
      )}
    </Box>
  );
};

export default TrainRide;
