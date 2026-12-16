"use client";

import Image from "next/image";
import type { RefObject } from "react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { FaPause, FaPlay } from "react-icons/fa6";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { supportsAsciiCanvas } from "./hero-ascii";
import type { HeroAsciiController } from "./hero-ascii-controller";
import { createHeroAsciiController } from "./hero-ascii-controller";
import heroPoster from "./hero.webp";

const controlBaseClassName =
  "flex h-[32px] touch-manipulation items-center justify-center bg-black/70 text-white hover:bg-black/90 focus-visible:outline-white";

const emptySubscribe = () => () => {
  // Hydration state never changes after mount.
};

const useHydrated = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

const toggleVideoPlayback = (video: HTMLVideoElement | null) => {
  if (!video) {
    return;
  }
  if (video.paused) {
    void video.play().catch(() => {
      // Autoplay or playback rejection leaves the video paused.
    });
  } else {
    video.pause();
  }
};

const HeroVideo = ({
  onError,
  onPlayingChange,
  onVideoChange,
  videoRef,
}: Readonly<{
  onError: () => void;
  onPlayingChange: (playing: boolean) => void;
  onVideoChange: () => void;
  videoRef: RefObject<HTMLVideoElement | null>;
}>) => {
  const [frameReady, setFrameReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (video.readyState >= 2) {
      setFrameReady(true);
    }
    onPlayingChange(!video.paused && !video.ended);
    return () => {
      onPlayingChange(false);
    };
  }, [onPlayingChange, videoRef]);

  return (
    <video
      ref={videoRef}
      aria-hidden="true"
      autoPlay
      className="absolute inset-0 h-full w-full"
      style={{ opacity: frameReady ? 1 : 0 }}
      disablePictureInPicture
      disableRemotePlayback
      height={464}
      loop
      muted
      onClick={() => toggleVideoPlayback(videoRef.current)}
      onError={(event) => {
        if (event.target === event.currentTarget) {
          onError();
        }
      }}
      onLoadedData={() => {
        setFrameReady(true);
        onVideoChange();
      }}
      onLoadStart={() => {
        setFrameReady(false);
        onVideoChange();
      }}
      onPause={() => {
        onPlayingChange(false);
        onVideoChange();
      }}
      onPlay={() => {
        onPlayingChange(true);
        onVideoChange();
      }}
      onPlaying={onVideoChange}
      playsInline
      poster={heroPoster.src}
      preload="metadata"
      tabIndex={-1}
      width={832}
    >
      <source src="/hero.webm" type="video/webm" />
      <source onError={onError} src="/hero.mp4" type="video/mp4" />
    </video>
  );
};

const HeroPlaybackButton = ({
  playing,
  videoRef,
}: Readonly<{
  playing: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
}>) => {
  const Icon = playing ? FaPause : FaPlay;
  const label = playing ? "pause animation" : "play animation";

  return (
    <Button
      aria-label={label}
      className={`${controlBaseClassName} w-[32px]`}
      onClick={() => toggleVideoPlayback(videoRef.current)}
      title={label}
    >
      <Icon aria-hidden="true" className="size-[12px]" />
    </Button>
  );
};

const HeroMedia = () => {
  const reducedMotion = useReducedMotion();
  const hydrated = useHydrated();
  const canvasAsciiSupported = useMemo(
    () => (hydrated ? supportsAsciiCanvas() : false),
    [hydrated]
  );
  const [asciiUnavailable, setAsciiUnavailable] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [asciiPinned, setAsciiPinned] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const asciiToggleRef = useRef<HTMLButtonElement>(null);
  const controllerRef = useRef<HeroAsciiController | null>(null);

  const showVideo = !reducedMotion && !failed;
  const canRenderAscii =
    hydrated &&
    !asciiUnavailable &&
    canvasAsciiSupported &&
    (showVideo || !posterFailed);

  useEffect(() => {
    const poster = posterRef.current;
    if (!poster) {
      return;
    }
    const handlePosterError = () => {
      setPosterFailed(true);
      if (!showVideo) {
        setAsciiPinned(false);
      }
    };
    const handlePosterLoad = () => {
      setPosterFailed(false);
    };
    if (poster.complete && poster.naturalWidth === 0) {
      handlePosterError();
    }
    poster.addEventListener("error", handlePosterError);
    poster.addEventListener("load", handlePosterLoad);
    return () => {
      poster.removeEventListener("error", handlePosterError);
      poster.removeEventListener("load", handlePosterLoad);
    };
  }, [showVideo]);

  useEffect(() => {
    if (!canRenderAscii) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    const controller = createHeroAsciiController({
      asciiToggleRef,
      canvas,
      container,
      controlsRef,
      onUnavailable: () => {
        setAsciiPinned(false);
        setAsciiUnavailable(true);
      },
      posterRef,
      videoRef,
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [canRenderAscii]);

  useEffect(() => {
    if (!canRenderAscii) {
      return;
    }
    controllerRef.current?.update({
      pinned: asciiPinned,
      reducedMotion,
      showVideo,
    });
  }, [asciiPinned, canRenderAscii, reducedMotion, showVideo]);

  const showControls = hydrated && (canRenderAscii || showVideo);

  return (
    <div
      ref={containerRef}
      className="relative mb-8"
      onPointerCancel={(event) => controllerRef.current?.onPointerCancel(event)}
      onPointerEnter={(event) => controllerRef.current?.onPointerEnter(event)}
      onPointerLeave={(event) => controllerRef.current?.onPointerLeave(event)}
      onPointerMove={(event) => controllerRef.current?.onPointerMove(event)}
      style={{ viewTransitionName: "hero-media" }}
    >
      <Image
        ref={posterRef}
        alt=""
        className="h-auto w-full"
        height={464}
        loading="eager"
        src={heroPoster}
        unoptimized
        width={832}
      />
      {showVideo && (
        <HeroVideo
          onError={() => {
            setFailed(true);
            if (posterFailed) {
              setAsciiPinned(false);
            }
          }}
          onPlayingChange={setPlaying}
          onVideoChange={() => controllerRef.current?.onVideoChange()}
          videoRef={videoRef}
        />
      )}
      {canRenderAscii && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full"
          data-ascii-state="hidden"
          style={{ opacity: 0, visibility: "hidden" }}
        />
      )}
      {showControls && (
        <div
          ref={controlsRef}
          className="absolute right-[8px] bottom-[8px] z-20 flex items-center gap-[4px]"
        >
          {canRenderAscii && (
            <Toggle
              ref={asciiToggleRef}
              aria-label="ASCII mode"
              className={`${controlBaseClassName} px-[8px] font-mono text-[11px] leading-none font-medium aria-pressed:bg-white/90 aria-pressed:text-black aria-pressed:hover:bg-white forced-colors:border forced-colors:aria-pressed:underline`}
              data-cuelume-toggle="toggle"
              onPressedChange={setAsciiPinned}
              pressed={asciiPinned}
              title={asciiPinned ? "hide ASCII mode" : "show ASCII mode"}
            >
              {/* oxlint-disable-next-line unicorn/text-encoding-identifier-case -- Visible UI acronym, not a text-encoding argument. */}
              <span aria-hidden="true">ASCII</span>
            </Toggle>
          )}
          {showVideo && (
            <HeroPlaybackButton playing={playing} videoRef={videoRef} />
          )}
        </div>
      )}
    </div>
  );
};

export { HeroMedia };
