import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_VOTE_TITLE,
  INITIAL_CONTESTANTS,
  type Contestant,
  type VoteState,
} from '../src/data/mockContestants.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const VOTE_STORE_PATH = path.join(DATA_DIR, 'voteStore.json');

export type HostVoteAction =
  | 'toggle_open'
  | 'reset_votes'
  | 'update_contestant'
  | 'add_contestant'
  | 'set_title';

function computeTotalVotes(contestants: Contestant[]): number {
  return contestants.reduce((sum, c) => sum + (Number.isFinite(c.votes) ? c.votes : 0), 0);
}

function createInitialVoteState(): VoteState {
  const contestants = INITIAL_CONTESTANTS.map((c) => ({ ...c }));
  return {
    title: DEFAULT_VOTE_TITLE,
    votingOpen: true,
    contestants,
    totalVotes: computeTotalVotes(contestants),
    updatedAt: Date.now(),
  };
}

function saveVoteState(state: VoteState): VoteState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const normalized: VoteState = {
    ...state,
    totalVotes: computeTotalVotes(state.contestants),
    updatedAt: Date.now(),
  };
  fs.writeFileSync(VOTE_STORE_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

function loadVoteState(): VoteState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(VOTE_STORE_PATH)) {
    return saveVoteState(createInitialVoteState());
  }
  try {
    const raw = fs.readFileSync(VOTE_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VoteState>;
    const contestants = Array.isArray(parsed.contestants)
      ? parsed.contestants
      : INITIAL_CONTESTANTS.map((c) => ({ ...c }));
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : DEFAULT_VOTE_TITLE,
      votingOpen: typeof parsed.votingOpen === 'boolean' ? parsed.votingOpen : true,
      contestants,
      totalVotes: computeTotalVotes(contestants),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return saveVoteState(createInitialVoteState());
  }
}

export function getVoteState(): VoteState {
  return loadVoteState();
}

export function castVote(contestantId: number): VoteState {
  const state = loadVoteState();
  if (!state.votingOpen) {
    throw new Error('ระบบปิดรับโหวตชั่วคราว');
  }
  const target = state.contestants.find((c) => c.id === contestantId);
  if (!target) {
    throw new Error('ไม่พบหมายเลขผู้เข้าประกวดที่เลือก');
  }
  target.votes += 1;
  return saveVoteState(state);
}

export function applyHostVoteAction(
  action: HostVoteAction | string,
  payload: Record<string, unknown> = {}
): VoteState {
  const state = loadVoteState();

  switch (action) {
    case 'toggle_open': {
      state.votingOpen =
        typeof payload.votingOpen === 'boolean' ? payload.votingOpen : !state.votingOpen;
      return saveVoteState(state);
    }
    case 'reset_votes': {
      state.contestants = state.contestants.map((c) => ({ ...c, votes: 0 }));
      return saveVoteState(state);
    }
    case 'update_contestant': {
      const id = Number(payload.id);
      const target = state.contestants.find((c) => c.id === id);
      if (!target) {
        throw new Error('ไม่พบผู้เข้าประกวดที่ต้องการแก้ไข');
      }
      if (typeof payload.name === 'string' && payload.name.trim()) {
        target.name = payload.name.trim().slice(0, 80);
      }
      if (typeof payload.code === 'string' && payload.code.trim()) {
        target.code = payload.code.trim().slice(0, 12);
      }
      return saveVoteState(state);
    }
    case 'add_contestant': {
      const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 80) : '';
      if (!name) {
        throw new Error('กรุณาระบุชื่อผู้เข้าประกวด');
      }
      const nextId =
        state.contestants.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const code =
        typeof payload.code === 'string' && payload.code.trim()
          ? payload.code.trim().slice(0, 12)
          : String(nextId).padStart(2, '0');
      state.contestants.push({
        id: nextId,
        code,
        name,
        votes: 0,
      });
      return saveVoteState(state);
    }
    case 'set_title': {
      const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 120) : '';
      if (!title) {
        throw new Error('กรุณาระบุหัวข้อการโหวต');
      }
      state.title = title;
      return saveVoteState(state);
    }
    default:
      throw new Error('คำสั่งจัดการโหวตไม่ถูกต้อง');
  }
}
