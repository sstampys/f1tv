/**
 * Sample sources for the demo pages: three public test videos behind the same
 * three source labels the real list uses, so the dropdown behaves identically
 * without touching the network.
 */
export const DEMO_LABELS = ["Sky Sports", "Apple TV", "F1 TV Pro"] as const;

export const DEMO_SAMPLE_SRCS = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
];

export type DemoSource = { label: string; src: string; language: null };

export const demoSources: DemoSource[] = DEMO_SAMPLE_SRCS.map((src, index) => ({
  label: DEMO_LABELS[index] ?? `Source ${index + 1}`,
  src,
  language: null,
}));
