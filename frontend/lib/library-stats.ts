/** How big the library is, for the landing page. Update these when the backend data grows
 *  (the lessons in `lessons.json` and the chord progressions in `progressions.json`). They are
 *  shown rounded down, as "220+", so they stay true between updates. */
export const LESSON_COUNT = 220;
export const PROGRESSION_COUNT = 246;

const floorTo = (n: number, step: number) => Math.floor(n / step) * step;
export const lessonsPlus = () => `${floorTo(LESSON_COUNT, 10)}+`;
export const progressionsPlus = () => `${floorTo(PROGRESSION_COUNT, 10)}+`;
export const togetherPlus = () => `${floorTo(LESSON_COUNT + PROGRESSION_COUNT, 50)}+`;
