export interface Scene {
  id: string;
  number: string;
  description: string;
  time: string; // "HH:MM" 24h
}

export interface CastMember {
  id: string;
  name: string;
  character: string;
  callTime: string; // "HH:MM" 24h
}

export interface CallSheet {
  title: string;
  date: string; // "YYYY-MM-DD"
  location: string;
  generalCall: string; // "HH:MM" 24h
  notes: string;
  scenes: Scene[];
  cast: CastMember[];
}

export function emptySheet(): CallSheet {
  return {
    title: "Untitled Shoot",
    date: "",
    location: "",
    generalCall: "",
    notes: "",
    scenes: [],
    cast: [],
  };
}
