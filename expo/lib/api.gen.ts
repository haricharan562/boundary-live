// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface CreateMatchInput {
  tournament: string;
  title: string;
  teams: {
    a: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
    b: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
  };
  config: {
    overs: number;
    playersPerTeam: number;
    wideRuns: number;
    wideEvery?: number;
    wideCountPerOver?: boolean;
    noBallRuns: number;
    freeHit: boolean;
    byes: boolean;
    legByes: boolean;
    lbw: boolean;
    lastManStands: boolean;
    powerplayOvers: number;
  };
}
export interface CreateMatchOutput {
  id: string;
  code: string;
  tournament: string;
  title: string;
  status: string;
  summary: {
    a: {
      name: string;
      color: string;
    };
    b: {
      name: string;
      color: string;
    };
    /**
     * @maxItems 4
     */
    innings: {
      team: string;
      runs: number;
      wickets: number;
      overs: string;
    }[];
    result: string;
    line: string;
  };
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  config: {
    overs: number;
    playersPerTeam: number;
    wideRuns: number;
    wideEvery: number;
    wideCountPerOver: boolean;
    noBallRuns: number;
    freeHit: boolean;
    byes: boolean;
    legByes: boolean;
    lbw: boolean;
    lastManStands: boolean;
    powerplayOvers: number;
  };
  teams: {
    a: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
    b: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
  };
  events: {
    [k: string]: unknown | undefined;
  }[];
  version: number;
}
export function createMatch(input: CreateMatchInput): Promise<CreateMatchOutput> {
  return api.post<CreateMatchOutput>(`/api/public/matches`, input);
}

export interface GetMatchInput {
  id: string;
}
export interface GetMatchOutput {
  id: string;
  code: string;
  tournament: string;
  title: string;
  status: string;
  summary: {
    a: {
      name: string;
      color: string;
    };
    b: {
      name: string;
      color: string;
    };
    /**
     * @maxItems 4
     */
    innings: {
      team: string;
      runs: number;
      wickets: number;
      overs: string;
    }[];
    result: string;
    line: string;
  };
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  config: {
    overs: number;
    playersPerTeam: number;
    wideRuns: number;
    wideEvery: number;
    wideCountPerOver: boolean;
    noBallRuns: number;
    freeHit: boolean;
    byes: boolean;
    legByes: boolean;
    lbw: boolean;
    lastManStands: boolean;
    powerplayOvers: number;
  };
  teams: {
    a: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
    b: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
  };
  events: {
    [k: string]: unknown | undefined;
  }[];
  version: number;
}
export function getMatch(input: GetMatchInput): Promise<GetMatchOutput> {
  const { id, ...rest } = input;
  return api.get<GetMatchOutput>(`/api/public/matches/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetMeOutput {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface JoinMatchInput {
  code: string;
}
export interface JoinMatchOutput {
  id: string;
}
/** Follow a match by its room code. Followers can watch, never score. */
export function joinMatch(input: JoinMatchInput): Promise<JoinMatchOutput> {
  return api.post<JoinMatchOutput>(`/api/public/join`, input);
}

export interface ListMatchesOutput {
  matches: {
    id: string;
    code: string;
    tournament: string;
    title: string;
    status: string;
    summary: {
      a: {
        name: string;
        color: string;
      };
      b: {
        name: string;
        color: string;
      };
      /**
       * @maxItems 4
       */
      innings: {
        team: string;
        runs: number;
        wickets: number;
        overs: string;
      }[];
      result: string;
      line: string;
    };
    isOwner: boolean;
    createdAt: string;
    updatedAt: string;
  }[];
}
/** Matches the caller created or joined with a room code, newest first. */
export function listMatches(): Promise<ListMatchesOutput> {
  return api.get<ListMatchesOutput>(`/api/public/matches`);
}

export interface RemoveMatchInput {
  id: string;
}
export interface RemoveMatchOutput {
  removed: boolean;
}
/** The owner deletes the match; a follower stops following it. */
export function removeMatch(input: RemoveMatchInput): Promise<RemoveMatchOutput> {
  const { id, ...rest } = input;
  return api.delete<RemoveMatchOutput>(`/api/public/matches/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface SaveScoreInput {
  id: string;
  baseVersion: number;
  /**
   * @maxItems 2000
   */
  events: (
    | {
        t: "innings";
        batting: "a" | "b";
        striker: string;
        nonStriker: string | null;
        bowler: string;
        toss?: {
          winner: "a" | "b";
          choice: "bat" | "bowl";
        };
      }
    | {
        t: "ball";
        runs: number;
        extra?: "wd" | "nb" | "b" | "lb";
        wicket?: {
          kind: "bowled" | "caught" | "lbw" | "runout" | "stumped" | "hitwicket";
          out: string;
        };
      }
    | {
        t: "batter";
        id: string;
      }
    | {
        t: "bowler";
        id: string;
      }
    | {
        t: "swap";
      }
    | {
        t: "replace";
        from: string;
        to: string;
      }
    | {
        t: "end";
      }
  )[];
  summary: {
    a: {
      name: string;
      color: string;
    };
    b: {
      name: string;
      color: string;
    };
    /**
     * @maxItems 4
     */
    innings: {
      team: string;
      runs: number;
      wickets: number;
      overs: string;
    }[];
    result: string;
    line: string;
  };
  status: "upcoming" | "live" | "completed";
}
export interface SaveScoreOutput {
  version: number;
}
/** The owner saves the ball-by-ball record. Refused when another save got there first. */
export function saveScore(input: SaveScoreInput): Promise<SaveScoreOutput> {
  const { id, ...rest } = input;
  return api.put<SaveScoreOutput>(`/api/public/matches/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateMatchSetupInput {
  id: string;
  tournament?: string;
  title?: string;
  teams?: {
    a: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
    b: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
  };
  config?: {
    overs: number;
    playersPerTeam: number;
    wideRuns: number;
    wideEvery?: number;
    wideCountPerOver?: boolean;
    noBallRuns: number;
    freeHit: boolean;
    byes: boolean;
    legByes: boolean;
    lbw: boolean;
    lastManStands: boolean;
    powerplayOvers: number;
  };
}
export interface UpdateMatchSetupOutput {
  id: string;
  code: string;
  tournament: string;
  title: string;
  status: string;
  summary: {
    a: {
      name: string;
      color: string;
    };
    b: {
      name: string;
      color: string;
    };
    /**
     * @maxItems 4
     */
    innings: {
      team: string;
      runs: number;
      wickets: number;
      overs: string;
    }[];
    result: string;
    line: string;
  };
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  config: {
    overs: number;
    playersPerTeam: number;
    wideRuns: number;
    wideEvery: number;
    wideCountPerOver: boolean;
    noBallRuns: number;
    freeHit: boolean;
    byes: boolean;
    legByes: boolean;
    lbw: boolean;
    lastManStands: boolean;
    powerplayOvers: number;
  };
  teams: {
    a: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
    b: {
      name: string;
      color: string;
      /**
       * @maxItems 30
       */
      players: {
        id: string;
        name: string;
        sub: boolean;
      }[];
    };
  };
  events: {
    [k: string]: unknown | undefined;
  }[];
  version: number;
}
/** The owner edits names, teams and rules before the first ball. */
export function updateMatchSetup(input: UpdateMatchSetupInput): Promise<UpdateMatchSetupOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateMatchSetupOutput>(`/api/public/matches/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateMeInput {
  displayName: string;
}
export interface UpdateMeOutput {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}
export function updateMe(input: UpdateMeInput): Promise<UpdateMeOutput> {
  return api.patch<UpdateMeOutput>(`/api/public/me`, input);
}
