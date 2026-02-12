export enum VideoState {
  IDLE = 'idle',
  GREETING = 'greeting',
  LISTENING = 'listening',
  GENERAL_RESPONSE = 'general_response',
  WEATHER = 'weather',
  FALLBACK = 'fallback',
  PROMPT = 'prompt',
  GOODBYE = 'goodbye',
  EASTER_EGG = 'easter_egg'
}

export interface VideoConfig {
  path: string;
  loop: boolean;
}

export const VIDEO_CONFIGS: Record<VideoState, VideoConfig> = {
  [VideoState.IDLE]: { path: '/videos/idle.mp4', loop: true },
  [VideoState.GREETING]: { path: '/videos/greeting.mp4', loop: false },
  [VideoState.LISTENING]: { path: '/videos/listening.mp4', loop: true },
  [VideoState.GENERAL_RESPONSE]: { path: '/videos/general_response.mp4', loop: false },
  [VideoState.WEATHER]: { path: '/videos/weather.mp4', loop: false },
  [VideoState.FALLBACK]: { path: '/videos/fallback.mp4', loop: false },
  [VideoState.PROMPT]: { path: '/videos/prompt.mp4', loop: false },
  [VideoState.GOODBYE]: { path: '/videos/goodbye.mp4', loop: false },
  [VideoState.EASTER_EGG]: { path: '/videos/easter_egg.mp4', loop: false }
};

export interface KeywordMapping {
  keywords: string[];
  response: VideoState;
}

export const KEYWORD_MAPPINGS: KeywordMapping[] = [
  { keywords: ['goodbye', 'bye', 'see you', 'later'], response: VideoState.GOODBYE },
  { keywords: ['weather', 'forecast', 'temperature', 'rain', 'sunny', 'today'], response: VideoState.WEATHER },
  { keywords: ['hello', 'hi', 'hey', 'greetings'], response: VideoState.GENERAL_RESPONSE },
  { keywords: ['secret', 'easter', 'surprise'], response: VideoState.EASTER_EGG }
];

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onerror: ((this: SpeechRecognition, event: any) => any) | null;
  onresult: ((this: SpeechRecognition, event: any) => any) | null;
  onend: ((this: SpeechRecognition, event: Event) => any) | null;
  onstart: ((this: SpeechRecognition, event: Event) => any) | null;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
}

declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionConstructor;
    webkitSpeechRecognition: SpeechRecognitionConstructor;
  }
}

export const SILENCE_CONFIG = {
  FIRST_PROMPT_DELAY: 10000,
  AUTO_GOODBYE_DELAY: 15000,
};
