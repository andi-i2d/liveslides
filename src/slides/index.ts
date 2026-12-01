import type { Slide, SlideType } from '../lib/types';
import { contentSlide, listSlide, qrSlide, titleSlide } from './static';
import { openEnded, poll, scale, wordcloud } from './interactive';
import { quiz } from './quiz';
import { leaderboard } from './leaderboard';
import { chart, comparison, diagram, image, quote, swot, video } from './visual';
import { qa } from './qa';
import {
  bubbleRush, calm, duckRace, escapeRoom, groupMaker, halloweenRace, lookBack, mindmap, pairMaker, personality, pickABoo,
  pumpkin, retro, spinner, timer, tournament, treasureHunt,
} from './games';
import { annotate, drawAnswer, guessImage, hotspots, mapQuiz, photoShare, pinImage, pinQuiz } from './media';
import { categorise, correctOrder, crossword, fillBlanks, guessNumber, matchPairs, missingLetters, shortAnswer, trueFalseQuiz, youtubeQuiz } from './quiz2';
import { brainstorm, emoji, ideaBoard, matching, matrix, radar, ranking, split, survey, trueFalse } from './poll2';
import { clusterSlide } from './cluster';

/** Registry: neuer Folientyp = hier eintragen. */
const list: SlideType[] = [
  titleSlide, contentSlide, listSlide, quote, image, video, diagram, comparison, swot, chart, qrSlide,
  poll, emoji, trueFalse, wordcloud, openEnded, scale, ranking, matching, matrix, radar, split, ideaBoard, brainstorm, survey, qa, clusterSlide,
  pinImage, hotspots, annotate, drawAnswer, photoShare,
  spinner, timer, calm, groupMaker, pairMaker, duckRace, halloweenRace, tournament, retro, mindmap, personality, lookBack, escapeRoom, pumpkin,
  pickABoo, bubbleRush, treasureHunt,
  quiz, pinQuiz, mapQuiz, guessImage, shortAnswer, trueFalseQuiz, guessNumber, correctOrder, categorise, matchPairs, fillBlanks, missingLetters, crossword, youtubeQuiz, leaderboard,
];
export const types: Record<string, SlideType> = Object.fromEntries(list.map((t) => [t.id, t]));
export const typeList = list;
// Frühere Folien vom Typ photodrop (Foto-Drop) sind jetzt Foto teilen; der alte Name funktioniert weiter, steht aber nicht mehr in der Auswahl.
types.photodrop = types.photoshare;

export function createSlide(type: string): Slide {
  return { id: Math.random().toString(36).slice(2, 10), type, data: types[type].defaults() };
}
