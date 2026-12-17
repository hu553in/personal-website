"use client";

import type { ComponentProps, RefObject } from "react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type { AsciiMediaController } from "@/lib/ascii-media-controller";
import { createAsciiMediaController } from "@/lib/ascii-media-controller";
import type {
  AsciiFullBackground,
  AsciiMode,
} from "@/lib/ascii-media-renderer";
import { supportsAsciiCanvas } from "@/lib/ascii-media-renderer";
import { cn } from "@/lib/utils";

type AsciiVideoSource = Readonly<{
  src: string;
  type?: string;
}>;

type DataAttributes = Readonly<Record<`data-${string}`, string | undefined>>;

type AsciiButtonProps = Omit<
  ComponentProps<"button">,
  | "aria-label"
  | "aria-pressed"
  | "children"
  | "onClick"
  | "ref"
  | "title"
  | "type"
> &
  DataAttributes;

type AsciiMediaProps = Omit<ComponentProps<"div">, "children" | "ref"> & {
  alt: string;
  asciiButtonProps?: AsciiButtonProps;
  asciiLabel?: string;
  autoPlay?: boolean;
  defaultPinned?: boolean;
  fullBackground?: AsciiFullBackground;
  height: number;
  hideAsciiTitle?: string;
  loop?: boolean;
  mode?: AsciiMode;
  onPinnedChange?: (pinned: boolean) => void;
  pauseLabel?: string;
  pinned?: boolean;
  playLabel?: string;
  showAsciiTitle?: string;
  src: string;
  video?: string | readonly AsciiVideoSource[];
  width: number;
};

const emptySubscribe = () => () => {
  // Hydration state never changes after mount.
};

const useHydrated = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

const normalizeVideoSources = (
  video?: string | readonly AsciiVideoSource[]
): readonly AsciiVideoSource[] => {
  if (!video) {
    return [];
  }
  if (typeof video === "string") {
    return [{ src: video }];
  }
  return video.filter((source) => source.src.length > 0);
};

const toggleVideoPlayback = (video: HTMLVideoElement | null) => {
  if (!video) {
    return;
  }
  if (video.paused || video.ended) {
    void video.play().catch(() => {
      // Autoplay or playback rejection leaves the video paused.
    });
  } else {
    video.pause();
  }
};

const PauseIcon = () => (
  <svg
    aria-hidden="true"
    className="size-[12px]"
    fill="currentColor"
    viewBox="0 0 16 16"
  >
    <rect height="12" rx="1.5" width="4" x="3" y="2" />
    <rect height="12" rx="1.5" width="4" x="9" y="2" />
  </svg>
);

const PlayIcon = () => (
  <svg
    aria-hidden="true"
    className="size-[12px]"
    fill="currentColor"
    viewBox="0 0 16 16"
  >
    <path d="M4.2 2.4a1 1 0 0 1 1.52-.85l8.1 5.6a1 1 0 0 1 0 1.7l-8.1 5.6A1 1 0 0 1 4.2 13.6V2.4Z" />
  </svg>
);

const AsciiVideo = ({
  autoPlay,
  height,
  loop,
  onError,
  onPlayingChange,
  onVideoChange,
  poster,
  sources,
  videoRef,
  width,
}: Readonly<{
  autoPlay: boolean;
  height: number;
  loop: boolean;
  onError: () => void;
  onPlayingChange: (playing: boolean) => void;
  onVideoChange: () => void;
  poster: string;
  sources: readonly AsciiVideoSource[];
  videoRef: RefObject<HTMLVideoElement | null>;
  width: number;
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
      autoPlay={autoPlay}
      className="absolute inset-0 h-full w-full object-fill"
      disablePictureInPicture
      disableRemotePlayback
      height={height}
      loop={loop}
      muted
      onClick={() => toggleVideoPlayback(videoRef.current)}
      onEnded={() => {
        onPlayingChange(false);
        onVideoChange();
      }}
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
      onSeeked={onVideoChange}
      playsInline
      poster={poster}
      preload="metadata"
      style={{ opacity: frameReady ? 1 : 0 }}
      tabIndex={-1}
      width={width}
    >
      {sources.map((source, index) => (
        <source
          key={`${source.src}|${source.type ?? ""}`}
          onError={index === sources.length - 1 ? onError : undefined}
          src={source.src}
          type={source.type}
        />
      ))}
    </video>
  );
};

const AsciiControlButton = ({
  buttonRef,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"button"> & {
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) => (
  <button
    ref={buttonRef}
    {...props}
    className={cn(
      "flex h-[32px] cursor-pointer touch-manipulation items-center justify-center rounded-sm bg-black/70 text-white hover:bg-black/90 focus-visible:ring-2 focus-visible:ring-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors forced-colors:border",
      className
    )}
    type="button"
  />
);

const PlaybackButton = ({
  pauseLabel,
  playLabel,
  playing,
  videoRef,
}: Readonly<{
  pauseLabel: string;
  playLabel: string;
  playing: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
}>) => {
  const label = playing ? pauseLabel : playLabel;

  return (
    <AsciiControlButton
      aria-label={label}
      className="w-[32px]"
      onClick={() => toggleVideoPlayback(videoRef.current)}
      title={label}
    >
      {playing ? <PauseIcon /> : <PlayIcon />}
    </AsciiControlButton>
  );
};

const AsciiMediaStage = ({
  alt,
  asciiButtonProps,
  asciiLabel,
  asciiPinned,
  autoPlay,
  className,
  fullBackground,
  height,
  hideAsciiTitle,
  loop,
  mode,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  onPointerMove,
  pauseLabel,
  playLabel,
  showAsciiTitle,
  src,
  updatePinned,
  videoSources,
  width,
  ...props
}: Omit<
  AsciiMediaProps,
  "defaultPinned" | "onPinnedChange" | "pinned" | "video"
> & {
  asciiLabel: string;
  asciiPinned: boolean;
  autoPlay: boolean;
  fullBackground: AsciiFullBackground;
  hideAsciiTitle: string;
  loop: boolean;
  mode: AsciiMode;
  pauseLabel: string;
  playLabel: string;
  showAsciiTitle: string;
  updatePinned: (next: boolean) => void;
  videoSources: readonly AsciiVideoSource[];
}) => {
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

  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const asciiToggleRef = useRef<HTMLButtonElement>(null);
  const controllerRef = useRef<AsciiMediaController | null>(null);
  const notifiedUnavailableRef = useRef(false);

  const hasVideo = videoSources.length > 0;
  const showVideo = hydrated && hasVideo && !reducedMotion && !failed;
  const canRenderAscii =
    hydrated &&
    !asciiUnavailable &&
    canvasAsciiSupported &&
    (showVideo || !posterFailed);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const poster = posterRef.current;
    if (!poster) {
      return;
    }
    const handlePosterError = () => {
      setPosterFailed(true);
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
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || canRenderAscii || !asciiPinned) {
      notifiedUnavailableRef.current = false;
      return;
    }
    if (notifiedUnavailableRef.current) {
      return;
    }
    notifiedUnavailableRef.current = true;
    updatePinned(false);
  }, [asciiPinned, canRenderAscii, hydrated, updatePinned]);

  useEffect(() => {
    if (!canRenderAscii) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    const controller = createAsciiMediaController({
      asciiToggleRef,
      canvas,
      container,
      controlsRef,
      onUnavailable: () => {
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
      fullBackground,
      mode,
      pinned: asciiPinned,
      reducedMotion,
      showVideo,
    });
  }, [
    asciiPinned,
    canRenderAscii,
    fullBackground,
    mode,
    reducedMotion,
    showVideo,
  ]);

  const showControls = hydrated && (canRenderAscii || showVideo);
  const { className: asciiButtonClassName, ...restAsciiButtonProps } =
    asciiButtonProps ?? {};

  return (
    <div
      {...props}
      ref={containerRef}
      className={cn("relative isolate font-mono", className)}
      data-slot="ascii-media"
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        controllerRef.current?.onPointerCancel(event);
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        controllerRef.current?.onPointerEnter(event);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        controllerRef.current?.onPointerLeave(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        controllerRef.current?.onPointerMove(event);
      }}
    >
      {/* oxlint-disable-next-line nextjs/no-img-element -- Framework-agnostic registry component; canvas pixel sampling requires a plain same-origin image. */}
      <img
        ref={posterRef}
        alt={alt}
        className="block h-auto w-full"
        decoding="async"
        height={height}
        loading="eager"
        src={src}
        style={{ aspectRatio: `${String(width)} / ${String(height)}` }}
        width={width}
      />
      {showVideo && (
        <AsciiVideo
          autoPlay={autoPlay}
          height={height}
          loop={loop}
          onError={() => setFailed(true)}
          onPlayingChange={setPlaying}
          onVideoChange={() => controllerRef.current?.onVideoChange()}
          poster={src}
          sources={videoSources}
          videoRef={videoRef}
          width={width}
        />
      )}
      {canRenderAscii && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full text-(--ascii-media-background,#060608) forced-color-adjust-none"
          data-ascii-state="hidden"
          style={{ opacity: 0, visibility: "hidden" }}
        />
      )}
      {showControls && (
        <div
          ref={controlsRef}
          className="absolute right-[8px] bottom-[8px] z-20 flex items-center gap-[4px]"
          data-slot="ascii-media-controls"
        >
          {canRenderAscii && (
            <AsciiControlButton
              buttonRef={asciiToggleRef}
              {...restAsciiButtonProps}
              aria-label={asciiLabel}
              aria-pressed={asciiPinned}
              className={cn(
                "px-[8px] font-mono text-[11px] leading-none font-medium aria-pressed:bg-white/90 aria-pressed:text-black aria-pressed:hover:bg-white forced-colors:aria-pressed:underline",
                asciiButtonClassName
              )}
              onClick={() => updatePinned(!asciiPinned)}
              title={asciiPinned ? hideAsciiTitle : showAsciiTitle}
            >
              {/* oxlint-disable-next-line unicorn/text-encoding-identifier-case -- Visible UI acronym, not a text-encoding argument. */}
              <span aria-hidden="true">ASCII</span>
            </AsciiControlButton>
          )}
          {showVideo && (
            <PlaybackButton
              pauseLabel={pauseLabel}
              playLabel={playLabel}
              playing={playing}
              videoRef={videoRef}
            />
          )}
        </div>
      )}
    </div>
  );
};

const AsciiMedia = ({
  asciiLabel = "ASCII mode",
  autoPlay = true,
  defaultPinned = false,
  fullBackground = "same",
  hideAsciiTitle = "hide ASCII mode",
  loop = true,
  mode = "adaptive",
  onPinnedChange,
  pauseLabel = "pause animation",
  pinned,
  playLabel = "play animation",
  showAsciiTitle = "show ASCII mode",
  src,
  video,
  ...props
}: AsciiMediaProps) => {
  const isControlled = pinned !== undefined;
  const [uncontrolledPinned, setUncontrolledPinned] = useState(defaultPinned);
  const asciiPinned = isControlled ? pinned : uncontrolledPinned;
  const uncontrolledPinnedRef = useRef(defaultPinned);

  const updatePinned = (next: boolean) => {
    if (isControlled) {
      if (pinned === next) {
        return;
      }
      onPinnedChange?.(next);
      return;
    }
    if (uncontrolledPinnedRef.current === next) {
      return;
    }
    uncontrolledPinnedRef.current = next;
    setUncontrolledPinned(next);
    onPinnedChange?.(next);
  };

  const videoSources = normalizeVideoSources(video);
  const mediaKey = [
    src,
    ...videoSources.map((source) => `${source.src}|${source.type ?? ""}`),
  ].join("\0");

  return (
    <AsciiMediaStage
      key={mediaKey}
      {...props}
      asciiLabel={asciiLabel}
      asciiPinned={asciiPinned}
      autoPlay={autoPlay}
      fullBackground={fullBackground}
      hideAsciiTitle={hideAsciiTitle}
      loop={loop}
      mode={mode}
      pauseLabel={pauseLabel}
      playLabel={playLabel}
      showAsciiTitle={showAsciiTitle}
      src={src}
      updatePinned={updatePinned}
      videoSources={videoSources}
    />
  );
};

export { AsciiMedia };
export type { AsciiMediaProps, AsciiVideoSource };
export type {
  AsciiFullBackground,
  AsciiMode,
} from "@/lib/ascii-media-renderer";
