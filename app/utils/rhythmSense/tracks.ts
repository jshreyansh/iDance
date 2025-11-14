import { RhythmTrack } from "./types"

/**
 * Remote sample tracks (royalty-free) cached locally by expo-av.
 */
export const RHYTHM_TRACKS: RhythmTrack[] = [
  {
    id: "hiphop-96",
    title: "Pocket Bounce",
    bpm: 96,
    genre: "Hip-hop",
    durationSeconds: 22,
    artwork: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=600&q=80",
    blurb: "Laid-back boom-bap with crisp snares.",
  },
  {
    id: "house-124",
    title: "Night Pulse",
    bpm: 124,
    genre: "House",
    durationSeconds: 21,
    artwork: "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=600&q=80",
    blurb: "Four-on-the-floor groove with silky pads.",
  },
  {
    id: "lofi-80",
    title: "Soft Focus",
    bpm: 80,
    genre: "Lo-fi",
    durationSeconds: 20,
    artwork: "https://images.unsplash.com/photo-1485579149621-3123dd979885?auto=format&fit=crop&w=600&q=80",
    blurb: "Cozy vinyl crackle with gentle keys.",
  },
  {
    id: "trance-138",
    title: "Starlight Run",
    bpm: 138,
    genre: "Trance",
    durationSeconds: 20,
    artwork: "https://images.unsplash.com/photo-1526481280695-3c469fcaad77?auto=format&fit=crop&w=600&q=80",
    blurb: "High-energy synth arps for precision drills.",
  },
]

export function getTrackById(id: string) {
  return RHYTHM_TRACKS.find((track) => track.id === id)
}

