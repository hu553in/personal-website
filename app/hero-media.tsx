"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { FaPause, FaPlay } from "react-icons/fa6";

import { Button } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

import heroPoster from "./hero.webp";

const HeroVideo = ({ onError }: { onError: () => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const Icon = playing ? FaPause : FaPlay;
  const label = playing ? "pause animation" : "play animation";

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  };

  return (
    <>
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
        onClick={togglePlayback}
        onError={(event) => {
          if (event.target === event.currentTarget) {
            onError();
          }
        }}
        onLoadedData={() => setFrameReady(true)}
        onLoadStart={() => setFrameReady(false)}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        playsInline
        poster={heroPoster.src}
        preload="metadata"
        tabIndex={-1}
        width={832}
      >
        <source src="/hero.webm" type="video/webm" />
        <source onError={() => onError()} src="/hero.mp4" type="video/mp4" />
      </video>
      <Button
        aria-label={label}
        className="absolute right-2 bottom-2 flex size-8 items-center justify-center bg-black/70 text-white hover:bg-black/90 focus-visible:outline-white"
        onClick={togglePlayback}
        title={label}
      >
        <Icon aria-hidden="true" className="size-3" />
      </Button>
    </>
  );
};

const HeroMedia = () => {
  const reducedMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative mb-8" style={{ viewTransitionName: "hero-media" }}>
      <Image
        alt=""
        className="h-auto w-full"
        height={464}
        loading="eager"
        placeholder="blur"
        src={heroPoster}
        unoptimized
        width={832}
      />
      {!reducedMotion && !failed && (
        <HeroVideo onError={() => setFailed(true)} />
      )}
    </div>
  );
};
export { HeroMedia };
