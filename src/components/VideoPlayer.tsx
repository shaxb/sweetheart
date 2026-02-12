import React, { useRef, useState, useEffect, useCallback } from 'react';
import { VideoState, VIDEO_CONFIGS } from '../types';

const CROSSFADE_DURATION_MS = 300;

interface VideoPlayerProps {
  currentState: VideoState;
  onVideoEnded: () => void;  // Callback when non-looping video finishes
  onAllVideosReady: () => void;  // Callback when all 9 videos are preloaded
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  currentState,
  onVideoEnded,
  onAllVideosReady
}) => {
  // Store refs to all video DOM elements for direct manipulation
  const videoRefs = useRef<Record<VideoState, HTMLVideoElement | null>>({
    [VideoState.IDLE]: null,
    [VideoState.GREETING]: null,
    [VideoState.LISTENING]: null,
    [VideoState.GENERAL_RESPONSE]: null,
    [VideoState.WEATHER]: null,
    [VideoState.FALLBACK]: null,
    [VideoState.PROMPT]: null,
    [VideoState.GOODBYE]: null,
    [VideoState.EASTER_EGG]: null,
  });

  const [readyVideos, setReadyVideos] = useState<Set<VideoState>>(new Set());
  const [previousState, setPreviousState] = useState<VideoState>(VideoState.IDLE);

  // Keep reference stable across re-renders to avoid stale closures in event listeners
  const onVideoEndedRef = useRef(onVideoEnded);
  useEffect(() => {
    onVideoEndedRef.current = onVideoEnded;
  }, [onVideoEnded]);

  // Seamless video transition using opacity crossfade
  // All videos are preloaded and stacked - we just toggle visibility
  const transitionToVideo = useCallback((targetState: VideoState) => {
    const currentVideo = videoRefs.current[previousState];
    const nextVideo = videoRefs.current[targetState];

    if (!nextVideo) return;

    // Make next video visible and bring to front
    nextVideo.style.opacity = '1';
    nextVideo.style.zIndex = '10';
    
    // Unmute when transitioning from idle (user has interacted)
    if (previousState === VideoState.IDLE && targetState !== VideoState.IDLE) {
      nextVideo.muted = false;
    }
    
    // Start playing the next video
    if (!VIDEO_CONFIGS[targetState].loop) {
      nextVideo.currentTime = 0;
    }
    nextVideo.play().catch((err) => {
      console.error('Error playing video:', err);
    });

    // Brief crossfade overlap prevents black frames between transitions
    setTimeout(() => {
      if (currentVideo && currentVideo !== nextVideo) {
        currentVideo.style.opacity = '0';
        currentVideo.style.zIndex = '0';
        currentVideo.pause();
        
        // Re-mute idle video when returning to idle state
        if (targetState === VideoState.IDLE) {
          const idleVideo = videoRefs.current[VideoState.IDLE];
          if (idleVideo) {
            idleVideo.muted = true;
          }
        }
      }
    }, CROSSFADE_DURATION_MS);

    setPreviousState(targetState);
  }, [previousState]);

  // Trigger transition when parent changes the current state
  useEffect(() => {
    if (currentState !== previousState) {
      transitionToVideo(currentState);
    }
  }, [currentState, previousState, transitionToVideo]);

  // Notify parent when all videos are preloaded and ready
  useEffect(() => {
    const allStates = Object.values(VideoState);
    if (readyVideos.size === allStates.length) {
      onAllVideosReady();
    }
  }, [readyVideos, onAllVideosReady]);

  // Handle video 'ended' event for non-looping videos
  const handleVideoEnded = (state: VideoState) => {
    if (!VIDEO_CONFIGS[state].loop) {
      onVideoEndedRef.current();
    }
  };

  // Track video preload progress
  const handleCanPlayThrough = (state: VideoState) => {
    setReadyVideos(prev => new Set(prev).add(state));
  };

  // Set up event listeners for all video elements
  useEffect(() => {
    const allStates = Object.values(VideoState);
    const cleanupFunctions: (() => void)[] = [];
    
    allStates.forEach((state) => {
      const video = videoRefs.current[state];
      if (!video) return;

      const onEnded = () => handleVideoEnded(state);
      const onCanPlay = () => handleCanPlayThrough(state);

      video.addEventListener('ended', onEnded);
      video.addEventListener('canplaythrough', onCanPlay);

      cleanupFunctions.push(() => {
        video.removeEventListener('ended', onEnded);
        video.removeEventListener('canplaythrough', onCanPlay);
      });
    });

    return () => {
      cleanupFunctions.forEach(cleanup => cleanup());
    };
  }, []);

  // Auto-play idle video on mount (muted to comply with browser autoplay policy)
  useEffect(() => {
    const idleVideo = videoRefs.current[VideoState.IDLE];
    if (idleVideo) {
      idleVideo.style.opacity = '1';
      idleVideo.style.zIndex = '10';
      idleVideo.muted = true;
      idleVideo.play().catch(err => {
        console.error('Error auto-playing idle video:', err);
      });
    }
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black" style={{ minHeight: '100vh' }}>
      {Object.entries(VIDEO_CONFIGS).map(([state, config]) => {
        const videoState = state as VideoState;
        const isIdle = videoState === VideoState.IDLE;
        
        return (
          <video
            key={state}
            ref={(el) => {
              videoRefs.current[videoState] = el;
            }}
            src={config.path}
            loop={config.loop}
            muted={isIdle}
            playsInline
            preload="auto"
            className="absolute top-0 left-0 w-full h-full object-cover transition-opacity duration-300 ease-in-out"
            style={{
              opacity: isIdle ? 1 : 0,
              zIndex: isIdle ? 10 : 0,
            }}
          />
        );
      })}
    </div>
  );
};
