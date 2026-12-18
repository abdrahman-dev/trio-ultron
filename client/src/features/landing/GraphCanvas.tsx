import { Play, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface GraphNode {
  x: number;
  y: number;
  z: number;
  color: number;
}

type GraphEdge = [number, number];

interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface GraphController {
  run: () => void;
}

interface GraphCanvasProps {
  seed: number;
  runId?: number;
  onStatus?: (status: string) => void;
}

const COLORS = ["#4f8bff", "#3fd0e6", "#a9c1ff"];

function distanceSquared(a: GraphNode, b: GraphNode) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
}

function makeGraph(seed: number, count: number): Graph {
  let randomState = (seed * 2654435761) % 2147483647 || 1;
  const random = () => {
    randomState = (randomState * 16807) % 2147483647;
    return randomState / 2147483647;
  };

  const nodes = Array.from({ length: count }, (_, index) => {
    const vertical = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - vertical * vertical);
    const distance = 0.65 + random() * 0.35;

    return {
      x: radius * Math.cos(angle) * distance,
      y: vertical * distance,
      z: radius * Math.sin(angle) * distance,
      color: index % 3,
    };
  });

  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const addEdge = (a: number, b: number) => {
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
    if (a === b || seen.has(key)) return;
    seen.add(key);
    edges.push([a, b]);
  };

  nodes.forEach((node, index) => {
    nodes
      .map((other, otherIndex) => ({ otherIndex, distance: distanceSquared(node, other) }))
      .filter(({ otherIndex }) => otherIndex !== index)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 2)
      .forEach(({ otherIndex }) => addEdge(index, otherIndex));
  });

  for (;;) {
    const components = nodes.map((_, index) => index);
    const find = (index: number): number => {
      const parent = components[index] ?? index;
      if (parent === index) return index;
      const root = find(parent);
      components[index] = root;
      return root;
    };

    edges.forEach(([a, b]) => {
      components[find(a)] = find(b);
    });

    let closest: { a: number; b: number; distance: number } | null = null;
    nodes.forEach((a, aIndex) => {
      nodes.forEach((b, bIndex) => {
        if (find(aIndex) === find(bIndex)) return;
        const distance = distanceSquared(a, b);
        if (!closest || distance < closest.distance) {
          closest = { a: aIndex, b: bIndex, distance };
        }
      });
    });

    if (!closest) break;
    const connection: { a: number; b: number; distance: number } = closest;
    addEdge(connection.a, connection.b);
  }

  return { nodes, edges };
}

function createGraphScene(
  canvas: HTMLCanvasElement,
  {
    seed,
    onStatus,
  }: Required<Pick<GraphCanvasProps, "seed">> & Pick<GraphCanvasProps, "onStatus">,
): { controller: GraphController; destroy: () => void } {
  const context = canvas.getContext("2d");
  if (!context) return { controller: { run: () => undefined }, destroy: () => undefined };

  const graph = makeGraph(seed, 26);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timers: number[] = [];
  const visited = new Set<number>();
  const parents = graph.nodes.map(() => -1);

  let width = 0;
  let height = 0;
  let rotationY = 0.7;
  let rotationX = 0.35;
  let visible = true;
  let frame = 0;
  let drag: { x: number; y: number; pointerId: number } | null = null;

  const size = () => {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  };

  const resizeObserver = new ResizeObserver(size);
  resizeObserver.observe(canvas);
  size();

  const intersectionObserver = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
  });
  intersectionObserver.observe(canvas);

  const draw = () => {
    frame = window.requestAnimationFrame(draw);
    if (!visible || !width || !height) return;
    if (!drag && !reducedMotion) rotationY += 0.0035;

    context.clearRect(0, 0, width, height);
    const cosY = Math.cos(rotationY);
    const sinY = Math.sin(rotationY);
    const cosX = Math.cos(rotationX);
    const sinX = Math.sin(rotationX);
    const scale = Math.min(width, height) * 0.33;

    const points = graph.nodes.map((node) => {
      const x = node.x * cosY + node.z * sinY;
      const rotatedZ = -node.x * sinY + node.z * cosY;
      const y = node.y * cosX - rotatedZ * sinX;
      const z = node.y * sinX + rotatedZ * cosX;
      const perspective = 2.6 / (2.6 + z);
      return {
        x: width / 2 + x * scale * perspective,
        y: height / 2 + y * scale * perspective,
        z,
        perspective,
      };
    });

    graph.edges.forEach(([a, b]) => {
      const pointA = points[a];
      const pointB = points[b];
      if (!pointA || !pointB) return;
      const onTree = visited.has(a) && visited.has(b) && (parents[a] === b || parents[b] === a);
      context.beginPath();
      context.moveTo(pointA.x, pointA.y);
      context.lineTo(pointB.x, pointB.y);
      context.strokeStyle = onTree ? "#63d8e8" : "#8fb2ff";
      context.shadowColor = "#63d8e8";
      context.shadowBlur = onTree ? 12 : 0;
      context.globalAlpha = onTree
        ? 1
        : Math.max(0.2, Math.min(0.6, (pointA.perspective + pointB.perspective) / 2 - 0.4));
      context.lineWidth = onTree ? 2.6 : 1.2;
      context.stroke();
    });

    points
      .map((point, index) => ({ point, index }))
      .sort((a, b) => b.point.z - a.point.z)
      .forEach(({ point, index }) => {
        const radius = 9 * point.perspective;
        context.globalAlpha = Math.max(0.35, Math.min(1, point.perspective - 0.2));
        if (visited.has(index)) {
          context.beginPath();
          context.arc(point.x, point.y, radius * 2.3, 0, Math.PI * 2);
          context.fillStyle = "rgba(99,216,232,.22)";
          context.fill();
        }

        context.beginPath();
        context.arc(point.x, point.y, radius, 0, Math.PI * 2);
        context.fillStyle = COLORS[graph.nodes[index]?.color ?? 0] ?? COLORS[0] ?? "#4f8bff";
        context.shadowColor = context.fillStyle;
        context.shadowBlur = 16 * point.perspective;
        context.fill();
        context.shadowBlur = 0;
        context.lineWidth = 2;
        context.strokeStyle = "#ffffff";
        context.stroke();
      });

    context.globalAlpha = 1;
  };
  draw();

  const pointerDown = (event: PointerEvent) => {
    drag = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  };
  const pointerMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    rotationY += (event.clientX - drag.x) * 0.008;
    rotationX = Math.max(-1.2, Math.min(1.2, rotationX + (event.clientY - drag.y) * 0.008));
    drag = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };
  const pointerEnd = () => {
    drag = null;
  };
  const keyDown = (event: KeyboardEvent) => {
    const rotations: Record<string, [number, number]> = {
      ArrowLeft: [-0.12, 0],
      ArrowRight: [0.12, 0],
      ArrowUp: [0, -0.12],
      ArrowDown: [0, 0.12],
    };
    const rotation = rotations[event.key];
    if (!rotation) return;
    event.preventDefault();
    rotationY += rotation[0];
    rotationX = Math.max(-1.2, Math.min(1.2, rotationX + rotation[1]));
  };

  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerEnd);
  canvas.addEventListener("pointercancel", pointerEnd);
  canvas.addEventListener("keydown", keyDown);

  return {
    controller: {
      run() {
        timers.forEach((timer) => window.clearTimeout(timer));
        timers.length = 0;
        visited.clear();
        parents.fill(-1);

        const adjacency = graph.nodes.map<number[]>(() => []);
        graph.edges.forEach(([a, b]) => {
          adjacency[a]?.push(b);
          adjacency[b]?.push(a);
        });

        const order = [0];
        const seen = new Set([0]);
        for (let index = 0; index < order.length; index += 1) {
          const current = order[index];
          if (current === undefined) continue;
          (adjacency[current] ?? []).forEach((neighbor) => {
            if (seen.has(neighbor)) return;
            seen.add(neighbor);
            parents[neighbor] = current;
            order.push(neighbor);
          });
        }

        order.forEach((node, index) => {
          timers.push(
            window.setTimeout(
              () => {
                visited.add(node);
                onStatus?.(`Visited ${index + 1} / ${order.length}`);
              },
              reducedMotion ? 0 : index * 180,
            ),
          );
        });
      },
    },
    destroy() {
      window.cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerEnd);
      canvas.removeEventListener("pointercancel", pointerEnd);
      canvas.removeEventListener("keydown", keyDown);
    },
  };
}

function GraphCanvas({ seed, runId = 0, onStatus }: GraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<GraphController | null>(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = createGraphScene(canvas, {
      seed,
      onStatus: (status) => onStatusRef.current?.(status),
    });
    controllerRef.current = scene.controller;
    return () => {
      controllerRef.current = null;
      scene.destroy();
    };
  }, [seed]);

  useEffect(() => {
    if (runId > 0) controllerRef.current?.run();
  }, [runId]);

  return (
    <canvas
      ref={canvasRef}
      className="lab-canvas"
      role="img"
      aria-label="Interactive 3D graph of problems. Drag or use the arrow keys to rotate."
      tabIndex={0}
    />
  );
}

export function ProblemGraphLab() {
  const [seed, setSeed] = useState(7);
  const [runId, setRunId] = useState(0);
  const [status, setStatus] = useState("");

  return (
    <div className="lab-layout">
      <div className="lab-copy" data-reveal>
        <h2 id="lab-title">
          Every topic is a shape.
          <br />
          <span className="lab-accent">Drag one to see it.</span>
        </h2>
        <p>
          Each node is a problem, colored by topic. Run a breadth-first search and watch a solve
          path spread across the graph.
        </p>
        <ul className="lab-legend">
          <li>
            <i style={{ background: "#4f8bff" }} />
            Graphs
          </li>
          <li>
            <i style={{ background: "#3fd0e6" }} />
            Dynamic programming
          </li>
          <li>
            <i style={{ background: "#a9c1ff" }} />
            Greedy
          </li>
        </ul>
        <div className="hero-actions">
          <button
            className="button button-primary"
            type="button"
            onClick={() => setRunId((value) => value + 1)}
          >
            <Play aria-hidden="true" size={17} />
            Run BFS
          </button>
          <button
            className="button button-ghost"
            type="button"
            onClick={() => {
              setSeed((value) => ((value * 3) % 97) + 5);
              setRunId(0);
              setStatus("New graph ready");
            }}
          >
            <Shuffle aria-hidden="true" size={17} />
            New graph
          </button>
        </div>
      </div>
      <div className="lab-stage" data-reveal>
        <GraphCanvas seed={seed} runId={runId} onStatus={setStatus} />
        <span className="lab-hint mono">Drag or use arrow keys</span>
        <span className="lab-status mono" role="status" aria-live="polite">
          {status}
        </span>
      </div>
    </div>
  );
}
