export interface Contestant {
  id: number;
  code: string;
  name: string;
  votes: number;
}

export interface VoteState {
  title: string;
  votingOpen: boolean;
  contestants: Contestant[];
  totalVotes: number;
  updatedAt: number;
}

export const DEFAULT_VOTE_TITLE = 'Gen-i Intention · Live Popular Vote';

export const INITIAL_CONTESTANTS: Contestant[] = [
  { id: 1, code: '01', name: 'ผู้เข้าประกวด 01', votes: 0 },
  { id: 2, code: '02', name: 'ผู้เข้าประกวด 02', votes: 0 },
  { id: 3, code: '03', name: 'ผู้เข้าประกวด 03', votes: 0 },
  { id: 4, code: '04', name: 'ผู้เข้าประกวด 04', votes: 0 },
  { id: 5, code: '05', name: 'ผู้เข้าประกวด 05', votes: 0 },
  { id: 6, code: '06', name: 'ผู้เข้าประกวด 06', votes: 0 },
  { id: 7, code: '07', name: 'ผู้เข้าประกวด 07', votes: 0 },
  { id: 8, code: '08', name: 'ผู้เข้าประกวด 08', votes: 0 },
  { id: 9, code: '09', name: 'ผู้เข้าประกวด 09', votes: 0 },
  { id: 10, code: '10', name: 'ผู้เข้าประกวด 10', votes: 0 },
  { id: 11, code: '11', name: 'ผู้เข้าประกวด 11', votes: 0 },
  { id: 12, code: '12', name: 'ผู้เข้าประกวด 12', votes: 0 },
];
