'use client';

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {styled} from '../../styled-system/jsx';
import {stack} from '../../styled-system/patterns';

const Container = styled('div', {
  base: {
    position: 'relative',
    height: '100vh',
    aspectRatio: '1/1',
    userSelect: 'none',
  },
});

const FrameStage = styled('div', {
  base: {
    position: 'relative',
    overflow: 'hidden',
    bg: 'gray.2',
    _dark: {bg: 'gray.12/10%'},
  },
});

const FrameImg = styled('img', {
  base: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
    pointerEvents: 'none',
  },
});

const ScrubOverlay = styled('div', {
  base: {
    position: 'absolute',
    inset: 0,
    cursor: 'ew-resize',
  },
});

const Controller = styled('div', {
  base: {
    position: 'absolute',
    width: '100%',
    maxWidth: '360px',
    left: '50%',
    transform: 'translate(-50%, 0%)',
    bottom: '48px',
  },
});

const Track = styled('div', {
  base: {
    position: 'relative',
    height: '3px',
    rounded: 'full',
    transition: '0.3s ease',
    bg: 'rgba(255, 255, 255, 0.3)',
    _hover: {
      bg: 'rgba(255, 255, 255, 0.7)',
    },
  },
});

const Thumb = styled('div', {
  base: {
    position: 'absolute',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    width: '48px',
    height: '3px',
    bg: 'black',
    _dark: {bg: 'gray.1'},
    boxShadow: 'md',
    border: '1px solid token(colors.gray.6)',
    cursor: 'grab',
    _active: {cursor: 'grabbing'},
  },
});

const Labels = styled(
  'div',
  stack.raw({
    direction: 'row',
    justify: 'space-between',
    align: 'center',
    mt: 2,
    color: 'gray.10',
    fontSize: 'sm',
  })
);

export default function Image360Controller({
  frames,
  buildSrc,
  total = 36,
  initialIndex = 0,
  reverse = false,
  pxPerStep = 12,
  wheel = true,
  inertia = true,
  className,
  alt = '360 product frame',
  controllerLabel = 'Rotate controller',
}) {
  const clampTotal = Math.max(1, total | 0);

  const frameUrls = useMemo(() => {
    if (frames && frames.length) return frames.slice(0, clampTotal);
    if (buildSrc) return Array.from({length: clampTotal}, (_, i) => buildSrc(i));
    return Array.from({length: clampTotal}, (_, i) => {
      const n = (i + 1).toString();
      return `/img/${n}.png`;
    });
  }, [frames, buildSrc, clampTotal]);

  const [index, setIndex] = useState(() => Math.max(0, Math.min(clampTotal - 1, initialIndex)));

  const dragging = useRef(false);
  const lastX = useRef(0);
  const accum = useRef(0);
  const velocity = useRef(0);
  const rafId = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);

  const stepBy = useCallback(
    (delta) => {
      setIndex((prev) => {
        const dir = reverse ? -1 : 1;
        let next = (prev + dir * delta) % clampTotal;
        if (next < 0) next += clampTotal;
        return next;
      });
    },
    [clampTotal, reverse]
  );

  const onPointerDown = useCallback((clientX) => {
    dragging.current = true;
    lastX.current = clientX;
    accum.current = 0;
    velocity.current = 0;
  }, []);

  const onPointerMove = useCallback(
    (clientX) => {
      if (!dragging.current) return;
      const dx = clientX - lastX.current;
      lastX.current = clientX;
      accum.current += dx;
      velocity.current = dx;
      const steps = Math.trunc(Math.abs(accum.current) / pxPerStep);
      if (steps > 0) {
        stepBy(accum.current > 0 ? steps : -steps);
        accum.current = accum.current % pxPerStep;
      }
    },
    [pxPerStep, stepBy]
  );

  const endDrag = useCallback(() => {
    if (!dragging.current) return;
    dragging.current = false;
    if (!inertia) return;
    const decay = 0.9;
    const loop = () => {
      velocity.current *= decay;
      const dx = velocity.current;
      accum.current += dx;
      const steps = Math.trunc(Math.abs(accum.current) / pxPerStep);
      if (steps > 0) {
        stepBy(accum.current > 0 ? steps : -steps);
        accum.current = accum.current % pxPerStep;
      }
      if (Math.abs(velocity.current) > 0.2) {
        rafId.current = requestAnimationFrame(loop);
      } else {
        if (rafId.current) cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
    };
    rafId.current = requestAnimationFrame(loop);
  }, [inertia, pxPerStep, stepBy]);

  useEffect(() => {
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onMouseDown = (e) => onPointerDown(e.clientX);
    const onMouseMove = (e) => onPointerMove(e.clientX);
    const onMouseUp = () => endDrag();
    const onLeave = () => endDrag();

    const onTouchStart = (e) => onPointerDown(e.touches[0].clientX);
    const onTouchMove = (e) => onPointerMove(e.touches[0].clientX);
    const onTouchEnd = () => endDrag();

    stage.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    stage.addEventListener('mouseleave', onLeave);

    stage.addEventListener('touchstart', onTouchStart, {passive: true});
    window.addEventListener('touchmove', onTouchMove, {passive: true});
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      stage.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      stage.removeEventListener('mouseleave', onLeave);
      stage.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [endDrag, onPointerDown, onPointerMove]);

  const onWheel = useCallback(
    (e) => {
      if (!wheel) return;
      e.preventDefault();
      const delta = Math.sign(e.deltaY);
      stepBy(delta);
    },
    [wheel, stepBy]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') stepBy(1);
      if (e.key === 'ArrowLeft') stepBy(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepBy]);

  useEffect(() => {
    const order = [];
    for (let d = 0; d < clampTotal; d++) {
      if (d === 0) order.push(index);
      else {
        const p = (index + d) % clampTotal;
        const n = (index - d + clampTotal) % clampTotal;
        order.push(p, n);
      }
    }
    order.forEach((i) => {
      const img = new Image();
      img.src = frameUrls[i];
    });
  }, [index, frameUrls, clampTotal]);

  const thumbLeft = useMemo(() => (index / (clampTotal - 1)) * 100, [index, clampTotal]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let active = false;

    const pickIndexByX = (clientX) => {
      const rect = track.getBoundingClientRect();
      const x = Math.min(Math.max(clientX - rect.left, 0), rect.width);
      const ratio = rect.width === 0 ? 0 : x / rect.width;
      const idx = Math.round(ratio * (clampTotal - 1));
      setIndex(idx);
    };

    const down = (clientX) => {
      active = true;
      pickIndexByX(clientX);
    };

    const move = (clientX) => {
      if (!active) return;
      pickIndexByX(clientX);
    };

    const up = () => {
      active = false;
    };

    const onMouseDown = (e) => down(e.clientX);
    const onMouseMove = (e) => move(e.clientX);
    const onMouseUp = () => up();

    const onTouchStart = (e) => down(e.touches[0].clientX);
    const onTouchMove = (e) => move(e.touches[0].clientX);
    const onTouchEnd = () => up();

    track.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    track.addEventListener('touchstart', onTouchStart, {passive: true});
    window.addEventListener('touchmove', onTouchMove, {passive: true});
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      track.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      track.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [clampTotal]);

  return (
    <Container className={className}>
      <FrameStage ref={stageRef} onWheel={onWheel} aria-label="360 product image viewer">
        <FrameImg src={frameUrls[index]} alt={alt} draggable={false} />
        <ScrubOverlay aria-hidden="true" />
      </FrameStage>

      <Controller aria-label={controllerLabel}>
        <Track ref={trackRef}>
          <Thumb style={{left: `${thumbLeft}%`}} aria-hidden="true" />
        </Track>
        {/* <Labels>
          <span>0°</span>
          <span>{Math.round((index / clampTotal) * 360)}°</span>
          <span>360°</span>
        </Labels> */}
      </Controller>
    </Container>
  );
}
