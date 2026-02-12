import { useState, useCallback } from 'react';
import { VideoPlayer } from './components/VideoPlayer';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { VideoState, SILENCE_CONFIG } from './types';

const LISTENING_START_DELAY = 300;

function App() {
  const [currentState, setCurrentState] = useState<VideoState>(VideoState.IDLE);
  const [conversationActive, setConversationActive] = useState(false);
  const [videosReady, setVideosReady] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [silencePromptCount, setSilencePromptCount] = useState(0);

  // Handle successful speech recognition - transition to appropriate response video
  const handleSpeechResult = useCallback((transcript: string, matchedState: VideoState) => {
    setLastTranscript(transcript);
    setSilencePromptCount(0);
    setCurrentState(matchedState);
  }, []);

  // Handle speech recognition errors - show fallback video or error message
  const handleSpeechError = useCallback((errorMessage: string) => {
    if (errorMessage.includes('No speech detected')) {
      setCurrentState(VideoState.FALLBACK);
    } else {
      setError(errorMessage);
    }
  }, []);

  // Handle silence detection - prompt user after first silence, end conversation after second
  const handleSilence = useCallback(() => {
    if (silencePromptCount === 0) {
      setSilencePromptCount(1);
      setCurrentState(VideoState.PROMPT);
    } else {
      setCurrentState(VideoState.GOODBYE);
      setSilencePromptCount(0);
    }
  }, [silencePromptCount]);

  // Initialize speech recognition with callbacks
  const { isListening, startListening, isSupported } = useSpeechRecognition({
    onResult: handleSpeechResult,
    onError: handleSpeechError,
    onSilence: handleSilence,
    silenceTimeout: SILENCE_CONFIG.FIRST_PROMPT_DELAY
  });

  // Handle non-looping video completion - transition to next state
  const handleVideoEnded = useCallback(() => {
    switch (currentState) {
      // After any response video, return to listening state
      case VideoState.GREETING:
      case VideoState.GENERAL_RESPONSE:
      case VideoState.WEATHER:
      case VideoState.EASTER_EGG:
      case VideoState.FALLBACK:
      case VideoState.PROMPT:
        setCurrentState(VideoState.LISTENING);
        // Small delay before activating mic to prevent audio overlap
        setTimeout(() => {
          startListening();
        }, LISTENING_START_DELAY);
        break;
        
      // After goodbye, end conversation and return to idle
      case VideoState.GOODBYE:
        setConversationActive(false);
        setCurrentState(VideoState.IDLE);
        setSilencePromptCount(0);
        setLastTranscript('');
        break;
    }
  }, [currentState, startListening]);

  const handleAllVideosReady = useCallback(() => {
    setVideosReady(true);
  }, []);

  // Start conversation when user clicks "Start Chat" button
  const handleStartChat = useCallback(() => {
    if (!isSupported) {
      setError('Speech recognition not supported. Please use Chrome or Edge.');
      return;
    }
    
    setConversationActive(true);
    setError(null);
    setCurrentState(VideoState.GREETING);
  }, [isSupported]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black">
      <div className="absolute inset-0" style={{ width: '100vw', height: '100vh' }}>
        <VideoPlayer
          currentState={currentState}
          onVideoEnded={handleVideoEnded}
          onAllVideosReady={handleAllVideosReady}
        />
      </div>
      
      <div className="relative z-20 min-h-screen flex flex-col">
        {(isListening || currentState === VideoState.LISTENING) && conversationActive && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 z-30">
            <div className="flex items-center gap-1 h-10">
              {[0, 0.1, 0.2, 0.3, 0.4].map((delay, i) => (
                <div
                  key={i}
                  className="w-1 rounded-sm"
                  style={{
                    background: 'linear-gradient(to top, #ec4899, #a855f7)',
                    animation: `wave 1s ease-in-out infinite`,
                    animationDelay: `${delay}s`,
                    boxShadow: '0 0 8px rgba(236, 72, 153, 0.5)'
                  }}
                />
              ))}
            </div>
            <div className="bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full">
              <span className="text-white text-sm font-semibold">🎤 Listening...</span>
            </div>
          </div>
        )}
        {!videosReady && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-30">
            <div className="text-center text-white">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-white mx-auto mb-4"></div>
              <p className="text-lg font-semibold">Loading video assets...</p>
              <p className="text-sm text-gray-300 mt-2">Preloading all videos for seamless playback</p>
            </div>
          </div>
        )}
        <div className="mt-auto">
          <div className="bg-gradient-to-t from-black/80 via-black/50 to-transparent backdrop-blur-sm p-6">
            {videosReady && !conversationActive && !error && (
              <div className="text-center">
                <button
                  onClick={handleStartChat}
                  className="group relative bg-gradient-to-r from-purple-600 via-pink-600 to-red-500 hover:from-purple-500 hover:via-pink-500 hover:to-red-400 text-white font-bold py-5 px-12 rounded-full text-xl shadow-2xl transition-all duration-300 ease-out hover:scale-110 active:scale-95 animate-pulse hover:animate-none flex items-center justify-center gap-3 mx-auto"
                  style={{
                    boxShadow: '0 20px 60px rgba(147, 51, 234, 0.5), 0 10px 30px rgba(236, 72, 153, 0.4)'
                  }}
                >
                  <span className="text-2xl">🎤</span>
                  <span className="tracking-wide">Start Chat</span>
                </button>
                <p className="text-white text-base mt-4 font-medium">
                  Click to begin your conversation
                </p>
              </div>
            )}
            
            {lastTranscript && conversationActive && (
              <div className="mb-4">
                <p className="text-white/70 text-sm mb-1">You said:</p>
                <p className="text-white font-medium bg-white/10 rounded-lg px-4 py-2">
                  "{lastTranscript}"
                </p>
              </div>
            )}
            
            {error && (
              <div className="bg-red-500/20 border border-red-500/50 rounded-lg px-4 py-3">
                <p className="text-red-200 text-sm">{error}</p>
              </div>
            )}
            
            {conversationActive && (
              <div className="mt-4 text-white/50 text-xs space-y-1">
                <p>Current State: {currentState}</p>
                <p>Mic Status: {isListening ? 'Active' : 'Inactive'}</p>
                <p>Speech Support: {isSupported ? 'Yes' : 'No'}</p>
              </div>
            )}
            
            {conversationActive && (
              <div className="mt-4 text-white/60 text-sm text-center">
                <p>💡 Try saying: "Hello", "What's the weather?", "Goodbye", "surprise"</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
