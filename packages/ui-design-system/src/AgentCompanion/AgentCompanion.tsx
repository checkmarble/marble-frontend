import { useEffect, useId, useRef } from 'react';

import { cn } from '../utils';
import { type CompanionSettings, createCompanionController } from './controller';
import { projectCube, VIEW_SIZE } from './geometry';

const INK = '#1A1650';
const BLUSH = '#FF8FB8';
/** The zigzag of the Marble logo (`ui-icons/svgs/logos/logo-favicon.svg`). */
const MARBLE_MARK =
  'm64.693 31.434-5.026 13.174V30.16l-8.743-2.184-6.558 20.564V26.334l-8.748-2.185-6.558 26.765V22.512l-8.742-2.19-6.522 19.675 1.653.01 4.868-14.82v34.49l8.743-2.19 6.558-26.785v25.149l8.748-2.19 6.558-20.57v18.933l8.743-2.184 6.537-18.027-1.51-.38z';
const EYES = [
  { x: 25.5, y: 42 },
  { x: 54.5, y: 42 },
];
const PUPIL_RADIUS = 6.6;
/** Moves overflow the viewBox, so the mask and the blur need room around it. */
const PAINT_AREA = { x: -VIEW_SIZE / 2, y: -VIEW_SIZE / 2, width: VIEW_SIZE * 2, height: VIEW_SIZE * 2 };

export interface AgentCompanionProps {
  working?: boolean;
  size?: number;
  /** How round it is: 0 is a sharp cube, 1 a ball. */
  softness?: number;
  /** Degrees it is turned sideways at rest. Positive faces the viewer's right. */
  restTurn?: number;
  /** Degrees it is tilted at rest. Negative shows its top, positive looks up. */
  restTilt?: number;
  trackingDistance?: number;
  className?: string;
}

/** Experimental. Hidden from assistive tech: say what the agent is doing in text next to it. */
export function AgentCompanion({
  working = false,
  size = 28,
  softness = 0.82,
  restTurn = 12,
  restTilt = -12,
  trackingDistance = 100,
  className,
}: AgentCompanionProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const controllerRef = useRef<ReturnType<typeof createCompanionController>>(null);
  const settingsRef = useRef<CompanionSettings>({ softness, restTurn, restTilt, trackingDistance });
  const id = useId().replace(/[^\w-]/g, '');
  const maskId = `agent-companion-mask-${id}`;
  const blurId = `agent-companion-blur-${id}`;

  useEffect(() => {
    if (!svgRef.current) return;
    const controller = createCompanionController(svgRef.current, () => settingsRef.current);
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    settingsRef.current = { softness, restTurn, restTilt, trackingDistance };
    controllerRef.current?.refresh();
  }, [softness, restTurn, restTilt, trackingDistance]);

  useEffect(() => {
    controllerRef.current?.setWorking(working);
  }, [working]);

  // The resting pose, so the server render is already right. From there the controller draws every frame.
  const cube = projectCube(restTurn, restTilt, softness);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
      aria-hidden="true"
      className={cn('shrink-0 overflow-visible', className)}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" {...PAINT_AREA}>
          <polygon
            data-part="outline"
            points={cube.outline}
            fill="#fff"
            stroke="#fff"
            strokeWidth={cube.radius * 2}
            strokeLinejoin="round"
          />
        </mask>
        <filter id={blurId} filterUnits="userSpaceOnUse" {...PAINT_AREA}>
          <feGaussianBlur stdDeviation={cube.blur} />
        </filter>
      </defs>
      <g data-part="body" style={{ transformBox: 'view-box', transformOrigin: '50% 50%' }}>
        <polygon
          data-part="outline"
          points={cube.outline}
          fill={cube.rim}
          stroke={cube.rim}
          strokeWidth={cube.radius * 2}
          strokeLinejoin="round"
        />
        <g mask={`url(#${maskId})`}>
          <g filter={`url(#${blurId})`}>
            {cube.faces.map((face) => (
              <polygon
                key={face.side}
                data-part="face"
                points={face.points}
                fill={face.fill}
                display={face.visible ? 'inline' : 'none'}
              />
            ))}
          </g>
          <g data-part="back" transform={cube.back ?? undefined} display={cube.back ? 'inline' : 'none'}>
            <path d={MARBLE_MARK} fill="#fff" />
          </g>
          <g data-part="front" transform={cube.front ?? undefined} display={cube.front ? 'inline' : 'none'}>
            <path d={MARBLE_MARK} fill="#fff" opacity={0.2} />
            <ellipse cx={13.5} cy={57} rx={5.5} ry={3.3} fill={BLUSH} opacity={0.75} />
            <ellipse cx={66.5} cy={57} rx={5.5} ry={3.3} fill={BLUSH} opacity={0.75} />
            <path d="M35.5 57.5 Q40 62 44.5 57.5" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />
            <g data-part="open-eyes">
              {EYES.map(({ x, y }) => (
                <g key={x} data-part="eye" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                  <ellipse cx={x} cy={y} rx={10} ry={11.5} fill="#fff" />
                  <g data-part="gaze">
                    <g data-part="pupil">
                      <circle cx={x} cy={y} r={PUPIL_RADIUS} fill={INK} />
                      <circle
                        cx={x - PUPIL_RADIUS * 0.36}
                        cy={y - PUPIL_RADIUS * 0.4}
                        r={PUPIL_RADIUS * 0.38}
                        fill="#fff"
                      />
                      <circle
                        cx={x + PUPIL_RADIUS * 0.42}
                        cy={y + PUPIL_RADIUS * 0.44}
                        r={PUPIL_RADIUS * 0.17}
                        fill="#fff"
                        opacity={0.85}
                      />
                    </g>
                  </g>
                </g>
              ))}
            </g>
            <g data-part="happy-eyes" opacity={0}>
              {EYES.map(({ x, y }) => (
                <path
                  key={x}
                  d={`M${x - 7} ${y + 3} Q${x} ${y - 8.75} ${x + 7} ${y + 3}`}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={4.2}
                  strokeLinecap="round"
                />
              ))}
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
