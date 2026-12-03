import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import clsx from 'clsx';
import { hexToRgb, isValidHex } from '@/utils/color';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './stippleShader';
import styles from './StippleGradient.module.css';

const INTRO_SECONDS = 1.6;
const TIDE_SECONDS = 2.4;
const TIDE_STEP = Math.PI / 3; // each click moves the palette 60 degrees round the wheel
const DEG = Math.PI / 180;

const toVec3 = (hex, fallback) => {
  const { r, g, b } = hexToRgb(isValidHex(hex) ? hex : fallback);
  return [r / 255, g / 255, b / 255];
};

const supportsWebGL = () =>
  typeof window !== 'undefined' && typeof window.WebGLRenderingContext !== 'undefined';

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`StippleGradient shader: ${log}`);
  }
  return shader;
};

const createProgram = (gl) => {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`StippleGradient link: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
};

const UNIFORMS = [
  'uResolution',
  'uTime',
  'uColorA',
  'uColorB',
  'uBackground',
  'uDrift',
  'uWarp',
  'uScale',
  'uLayers',
  'uSpread',
  'uAngle',
  'uLevels',
  'uDot',
  'uSeed',
  'uIntro',
  'uPointer',
  'uStir',
  'uTide',
  'uHueBase',
];

/**
 * Animated gradient dithered into fine stipple dots (WebGL). Two colours sit at the top-left
 * and bottom-right, the top-right is a derived highlight and the bottom-left melts into the
 * background. A stack of folds slowly bends the field; the pointer stirs it and a click sends
 * a tide of the next hues outward. Falls back to a static CSS gradient without WebGL, and
 * holds still for prefers-reduced-motion. Children render above the gradient.
 *
 * Ref: `{ replay(), tide(x?, y?) }` (x, y in 0-1).
 */
const StippleGradient = forwardRef(
  (
    {
      colors = ['#5227FF', '#FF6B4A'],
      backgroundColor = '#0A0A0A',
      drift = 32,
      speed = 1,
      warp = 1,
      scale = 1,
      layers = 10,
      spread = 1,
      angle = 0,
      levels = 4,
      pixelSize = 1,
      seed = 0,
      interactive = true,
      stir = 1,
      tide = 1,
      intro = true,
      paused = false,
      quality = 1,
      className,
      style,
      children,
    },
    ref,
  ) => {
    const rootRef = useRef(null);
    const canvasRef = useRef(null);
    // Latest props, read by the render loop without restarting it.
    const propsRef = useRef({});
    propsRef.current = {
      colors,
      backgroundColor,
      drift,
      speed,
      warp,
      scale,
      layers,
      spread,
      angle,
      levels,
      pixelSize,
      seed,
      interactive,
      stir,
      tide,
      paused,
      quality,
    };
    const controlsRef = useRef({ replay: () => {}, tide: () => {} });

    useImperativeHandle(
      ref,
      () => ({
        replay: () => controlsRef.current.replay(),
        tide: (x, y) => controlsRef.current.tide(x, y),
      }),
      [],
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      const root = rootRef.current;
      if (!canvas || !root || !supportsWebGL()) return undefined;

      const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
      if (!gl) return undefined;

      let program;
      try {
        program = createProgram(gl);
      } catch (error) {
        if (import.meta.env.DEV) console.warn(error);
        return undefined;
      }
      root.dataset.webgl = 'true';

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.useProgram(program);
      const position = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const u = Object.fromEntries(
        UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
      );

      const reducedMotion = prefersReducedMotion();
      const state = {
        time: 0,
        introStart: intro && !reducedMotion ? null : -Infinity,
        pointer: { x: 0.5, y: 0.5, strength: 0, targetX: 0.5, targetY: 0.5, targetStrength: 0 },
        tide: null, // { x, y, start }
        hueBase: 0,
        frame: 0,
        last: 0,
        visible: true,
        qualityScale: 1,
        slowFrames: 0,
      };

      const resize = () => {
        const { width, height } = root.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const q = Math.min(Math.max(propsRef.current.quality, 0.25), 1) * state.qualityScale;
        canvas.width = Math.max(1, Math.round(width * ratio * q));
        canvas.height = Math.max(1, Math.round(height * ratio * q));
        state.dot = Math.max(1, propsRef.current.pixelSize * ratio * q);
        gl.viewport(0, 0, canvas.width, canvas.height);
      };

      const draw = (now) => {
        const p = propsRef.current;
        const seconds = now / 1000;
        const delta = state.last ? Math.min(seconds - state.last, 0.1) : 0;
        state.last = seconds;
        if (!p.paused && !reducedMotion) state.time += delta * p.speed;
        if (state.introStart === null) state.introStart = seconds;

        // Adaptive quality: drop resolution once if frames stay slow.
        if (delta > 1 / 30) state.slowFrames += 1;
        else state.slowFrames = Math.max(0, state.slowFrames - 1);
        if (state.slowFrames > 45 && state.qualityScale > 0.5) {
          state.qualityScale = 0.5;
          state.slowFrames = 0;
          resize();
        }

        const pointer = state.pointer;
        const ease = 1 - Math.exp(-delta * 6);
        pointer.x += (pointer.targetX - pointer.x) * ease;
        pointer.y += (pointer.targetY - pointer.y) * ease;
        pointer.strength += (pointer.targetStrength - pointer.strength) * ease;

        let tideUniform = [0.5, 0.5, -1, 0];
        if (state.tide) {
          const progress = (seconds - state.tide.start) / TIDE_SECONDS;
          if (progress >= 1) {
            state.hueBase += TIDE_STEP * p.tide;
            state.tide = null;
          } else {
            tideUniform = [state.tide.x, state.tide.y, progress * 1.9, TIDE_STEP * p.tide];
          }
        }

        const introProgress = Math.min(1, (seconds - state.introStart) / INTRO_SECONDS);

        gl.uniform2f(u.uResolution, canvas.width, canvas.height);
        gl.uniform1f(u.uTime, state.time);
        gl.uniform3fv(u.uColorA, toVec3(p.colors[0], '#5227FF'));
        gl.uniform3fv(u.uColorB, toVec3(p.colors[1], '#FF6B4A'));
        gl.uniform3fv(u.uBackground, toVec3(p.backgroundColor, '#0A0A0A'));
        gl.uniform1f(u.uDrift, p.drift * DEG * 0.5);
        gl.uniform1f(u.uWarp, p.warp);
        gl.uniform1f(u.uScale, Math.max(p.scale, 0.05));
        gl.uniform1f(u.uLayers, Math.min(Math.max(Math.round(p.layers), 0), 16));
        gl.uniform1f(u.uSpread, p.spread);
        gl.uniform1f(u.uAngle, p.angle * DEG);
        gl.uniform1f(u.uLevels, Math.max(2, Math.round(p.levels)));
        gl.uniform1f(u.uDot, state.dot);
        gl.uniform1f(u.uSeed, p.seed);
        gl.uniform1f(u.uIntro, introProgress);
        gl.uniform3f(u.uPointer, pointer.x, pointer.y, p.interactive ? pointer.strength : 0);
        gl.uniform1f(u.uStir, p.stir);
        gl.uniform4f(u.uTide, ...tideUniform);
        gl.uniform1f(u.uHueBase, state.hueBase);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const loop = (now) => {
        state.frame = 0;
        if (!state.visible || document.hidden) return;
        draw(now);
        const p = propsRef.current;
        const settled =
          (p.paused || reducedMotion) &&
          !state.tide &&
          now / 1000 - state.introStart > INTRO_SECONDS &&
          Math.abs(state.pointer.strength - state.pointer.targetStrength) < 0.01;
        if (!settled) state.frame = requestAnimationFrame(loop);
      };

      const start = () => {
        if (!state.frame) state.frame = requestAnimationFrame(loop);
      };

      resize();
      start();

      const resizeObserver = new ResizeObserver(() => {
        resize();
        start();
      });
      resizeObserver.observe(root);

      const intersection = new IntersectionObserver(([entry]) => {
        state.visible = entry.isIntersecting;
        state.last = 0;
        if (state.visible) start();
      });
      intersection.observe(root);

      const handleVisibility = () => {
        state.last = 0;
        if (!document.hidden) start();
      };
      document.addEventListener('visibilitychange', handleVisibility);

      const toLocal = (event) => {
        const rect = root.getBoundingClientRect();
        return {
          x: (event.clientX - rect.left) / Math.max(rect.width, 1),
          y: (event.clientY - rect.top) / Math.max(rect.height, 1),
        };
      };
      const handleMove = (event) => {
        if (!propsRef.current.interactive) return;
        const { x, y } = toLocal(event);
        Object.assign(state.pointer, { targetX: x, targetY: y, targetStrength: 1 });
        start();
      };
      const handleLeave = () => {
        state.pointer.targetStrength = 0;
        start();
      };
      const sendTide = (x = 0.5, y = 0.5) => {
        if (state.tide) state.hueBase += TIDE_STEP * propsRef.current.tide;
        state.tide = { x, y, start: performance.now() / 1000 };
        start();
      };
      const handleClick = (event) => {
        if (!propsRef.current.interactive || propsRef.current.tide <= 0) return;
        const { x, y } = toLocal(event);
        sendTide(x, y);
      };
      root.addEventListener('pointermove', handleMove);
      root.addEventListener('pointerleave', handleLeave);
      root.addEventListener('click', handleClick);

      controlsRef.current = {
        replay: () => {
          state.introStart = null;
          start();
        },
        tide: sendTide,
        redraw: start,
      };

      return () => {
        cancelAnimationFrame(state.frame);
        resizeObserver.disconnect();
        intersection.disconnect();
        document.removeEventListener('visibilitychange', handleVisibility);
        root.removeEventListener('pointermove', handleMove);
        root.removeEventListener('pointerleave', handleLeave);
        root.removeEventListener('click', handleClick);
        controlsRef.current = { replay: () => {}, tide: () => {} };
        delete root.dataset.webgl;
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      };
      // The loop reads live props through propsRef; only remount on `intro`.
    }, [intro]);

    // Prop changes while the loop is settled (paused / reduced motion) still need one frame.
    useEffect(() => {
      controlsRef.current.redraw?.();
    });

    return (
      <div
        ref={rootRef}
        className={clsx(styles.root, className)}
        style={{
          '--stipple-a': colors[0],
          '--stipple-b': colors[1],
          '--stipple-bg': backgroundColor,
          ...style,
        }}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {children && <div className={styles.content}>{children}</div>}
      </div>
    );
  },
);

StippleGradient.displayName = 'StippleGradient';

export default StippleGradient;
