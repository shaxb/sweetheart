import { useState, useEffect, useRef, useCallback } from 'react';
import { VideoState, KEYWORD_MAPPINGS } from '../types';

interface UseSpeechRecognitionOptions {
  onResult: (transcript: string, matchedState: VideoState) => void;
  onError: (error: string) => void;
  onSilence: () => void;  // Called when user is quiet for too long
  silenceTimeout?: number;  // How long to wait before calling onSilence (ms)
}

interface UseSpeechRecognitionReturn {
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
  transcript: string;
  isSupported: boolean;
}

export const useSpeechRecognition = ({
  onResult,
  onError,
  onSilence,
  silenceTimeout = 10000
}: UseSpeechRecognitionOptions): UseSpeechRecognitionReturn => {
  
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const isStartingRef = useRef(false);
  const isListeningRef = useRef(false);
  
  // Use refs for callbacks to avoid re-initializing speech recognition on every prop change
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const onSilenceRef = useRef(onSilence);
  const silenceTimeoutRef = useRef(silenceTimeout);
  
  useEffect(() => {
    onResultRef.current = onResult;
    onErrorRef.current = onError;
    onSilenceRef.current = onSilence;
    silenceTimeoutRef.current = silenceTimeout;
  }, [onResult, onError, onSilence, silenceTimeout]);

  // Detect matching video state based on keywords in user's speech
  const detectKeyword = useCallback((text: string): VideoState => {
    const lowerText = text.toLowerCase();
    
    for (const mapping of KEYWORD_MAPPINGS) {
      const hasKeyword = mapping.keywords.some(keyword => 
        lowerText.includes(keyword.toLowerCase())
      );
      
      if (hasKeyword) {
        return mapping.response;
      }
    }
    
    return VideoState.GENERAL_RESPONSE;
  }, []);

  // Reset silence detection timer - called when user speaks or mic activates
  const resetSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
    }
    
    silenceTimerRef.current = setTimeout(() => {
      if (isListeningRef.current) {
        onSilenceRef.current();
      }
    }, silenceTimeoutRef.current);
  }, []);

  // Initialize speech recognition (runs once on mount)
  useEffect(() => {
    const SpeechRecognitionAPI = 
      window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognitionAPI) {
      setIsSupported(false);
      onErrorRef.current('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    setIsSupported(true);
    const recognition = new SpeechRecognitionAPI();
    
    // Configure recognition: single utterance mode for turn-based conversation
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;

    // Handle successful speech recognition result
    recognition.onresult = (event) => {
      const lastResultIndex = event.results.length - 1;
      const result = event.results[lastResultIndex][0];
      
      if (!event.results[lastResultIndex].isFinal) {
        return;
      }
      
      const transcriptText = result.transcript;
      setTranscript(transcriptText);
      
      const matchedState = detectKeyword(transcriptText);
      resetSilenceTimer();
      
      onResultRef.current(transcriptText, matchedState);
    };

    const ERROR_MESSAGES: Record<string, string> = {
      'not-allowed': 'Microphone permission denied. Please allow microphone access.',
      'audio-capture': 'No microphone found. Please connect a microphone.',
      'network': 'Network error. Speech recognition requires internet connection.'
    };

    // Handle speech recognition errors
    recognition.onerror = (event) => {
      // Browser fires 'no-speech' after ~5 seconds of silence - treat as silence detection
      if (event.error === 'no-speech') {
        onSilenceRef.current();
        return;
      }
      
      const errorMessage = ERROR_MESSAGES[event.error] || `Speech recognition error: ${event.error}`;
      setIsListening(false);
      isListeningRef.current = false;
      onErrorRef.current(errorMessage);
    };

    recognition.onend = () => {
      setIsListening(false);
      isListeningRef.current = false;
    };

    recognition.onstart = () => {
      setIsListening(true);
      isListeningRef.current = true;
      isStartingRef.current = false;
      resetSilenceTimer();
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
    };
  }, []);

  // Activate microphone and start listening
  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListeningRef.current || isStartingRef.current) {
      return;
    }
    
    isStartingRef.current = true;
    
    try {
      recognitionRef.current.start();
      setIsListening(true);
      isListeningRef.current = true;
    } catch (error) {
      console.error('Error starting recognition:', error);
      isStartingRef.current = false;
      onErrorRef.current('Failed to start microphone. Please try again.');
    }
  }, []);

  // Stop microphone and cancel listening
  const stopListening = useCallback(() => {
    if (!recognitionRef.current || !isListeningRef.current) {
      return;
    }
    
    try {
      recognitionRef.current.stop();
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
    } catch (error) {
      console.error('Error stopping recognition:', error);
    }
  }, []);

  return {
    isListening,
    startListening,
    stopListening,
    transcript,
    isSupported
  };
};
