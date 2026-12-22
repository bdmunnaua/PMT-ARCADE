/**
 * What each game's GameModule.viewFor() sends to a player (type-only; used by the web clients).
 * Secret information (other hands, a hidden trump) is never part of a view.
 */
import type { Card, Suit } from './common/cards';
import type { LudoState } from './ludo/rules';
import type { CarromShot, CarromColor } from './carrom/rules';
import type { Piece } from './carrom/physics';

export type LudoView = LudoState & { you: number; deadline: number | null };

export interface TrickPlayView {
  player: number;
  card: Card;
}

export interface CallBridgeView {
  you: number;
  round: number;
  rounds: number;
  /** allowed calls */
  minCall: number;
  maxCall: number;
  dealer: number;
  phase: 'BIDDING' | 'PLAYING' | 'ROUND_END' | 'OVER';
  turn: number;
  deadline: number | null;
  hand: Card[];
  handCounts: number[];
  legal: Card[];
  bids: (number | null)[];
  tricksWon: number[];
  trick: TrickPlayView[];
  lastTrick: { plays: TrickPlayView[]; winner: number } | null;
  scores: number[];
  history: { bids: number[]; tricks: number[]; delta: number[] }[];
  forfeited: boolean[];
  /** seats on auto-play after missed turns */
  autoPlay?: boolean[];
  winner: number | null;
  draw: boolean;
}

export interface TwentyNineView {
  you: number;
  yourTeam: number | null;
  hand: Card[];
  handCounts: number[];
  handNumber: number;
  dealer: number;
  phase: 'BIDDING' | 'TRUMP' | 'DOUBLE' | 'PLAYING' | 'HAND_END' | 'OVER';
  turn: number;
  deadline: number | null;
  bid: number | null;
  bidder: number | null;
  passed: boolean[];
  bidLog: { player: number; bid: number | null }[];
  trump: Suit | null;
  trumpChosen: boolean;
  /** the 7th card set aside face down (bidder only) and whether it is still set aside */
  trumpCard: Card | null;
  trumpFaceDown: boolean;
  /** the trump was chosen as the 7th card */
  seventh: boolean;
  trumpRevealed: boolean;
  /** 1, or 2 doubled, 4 redoubled */
  multiplier: number;
  /** during DOUBLE: the opponents may double, then the bidder may redouble */
  doubleStage: 'DOUBLE' | 'REDOUBLE' | null;
  /** the last hand was thrown in without a score */
  voidReason: 'ALL_PASS' | 'NOT_ASKED' | 'NO_OPPONENT_TRUMP' | 'SEVENTH_WEAK' | null;
  /** the player playing a single hand this deal, and whether you may still call one */
  single: number | null;
  canSingle: boolean;
  /** who asked to see the trump */
  revealedBy: number | null;
  /** seats on auto-play after missed turns */
  autoPlay: boolean[];
  maxHands: number;
  target: number;
  pairShown: { player: number; team: number } | null;
  trick: TrickPlayView[];
  lastTrick: { plays: TrickPlayView[]; winner: number; points: number } | null;
  legal: Card[];
  canReveal: boolean;
  canShowPair: boolean;
  teamPoints: [number, number];
  gameScore: [number, number];
  history: { bidder: number; bid: number; target: number; trump: Suit; points: [number, number]; made: boolean; multiplier?: number; single?: boolean }[];
  winnerTeam: number | null;
  draw: boolean;
}

export interface ChessView {
  you: 'w' | 'b' | null;
  fen: string;
  moves: string[];
  turn: 'w' | 'b';
  inCheck: boolean;
  clock: { w: number; b: number };
  turnStartedAt: number | null;
  drawOfferBy: 'w' | 'b' | null;
  result: { type: 'WIN'; winner: 'w' | 'b'; reason: string } | { type: 'DRAW'; reason: string } | null;
}

export interface CarromView {
  you: number;
  colors: CarromColor[];
  coins: Piece[];
  pocketedBy: Record<CarromColor, string[]>;
  queen: { status: 'BOARD' | 'PENDING' | 'COVERED'; by: number | null };
  turn: number;
  phase: 'AIM' | 'OVER';
  deadline: number | null;
  lastShot: CarromShot | null;
  shots: number;
  winner: number | null;
  draw: boolean;
  baseline: { min: number; max: number; y: [number, number] };
}

export interface HazariView {
  you: number;
  deal: number;
  maxDeals: number;
  target: number;
  dealer: number;
  leader: number;
  phase: 'ARRANGING' | 'REVEAL' | 'DEAL_END' | 'OVER';
  /** end of the arranging time, or of the current player's turn to put a set down (server ms) */
  deadline: number | null;
  /** whose turn it is to put a set on the table */
  turn: number | null;
  /** the round being played: showing order and the sets already put down */
  current: { order: number[]; groups: { player: number; cards: Card[] }[] } | null;
  hand: Card[];
  /** your locked groups after Up: three 3-card groups strongest first, then the 4-card group */
  arranged: Card[][] | null;
  /** when each player said Up (null = still arranging) */
  upAt: (number | null)[];
  /** rounds shown so far this deal */
  rounds: { order: number[]; groups: Card[][]; winner: number; points: number }[];
  dealPoints: number[];
  scores: number[];
  roundsWon: number[];
  history: { dealer: number; winners: number[]; points: number[] }[];
  forfeited: boolean[];
  autoPlay: boolean[];
  winner: number | null;
  draw: boolean;
}
