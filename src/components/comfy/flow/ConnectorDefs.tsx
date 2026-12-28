import { outsideOf } from '@/components/comfy/flow/connector-cover';
import type { Connector } from '@/components/comfy/flow/connector-geometry';
import { hasArrow, markerId, strokeOf } from '@/components/comfy/flow/connector-stroke';

export function ConnectorDefs({
  connectors,
  clipId,
}: {
  readonly connectors: readonly Connector[];
  readonly clipId: string;
}): React.ReactElement {
  const arrowTypes = [...new Set(connectors.filter((c) => hasArrow(c.kind)).map((c) => c.type))];
  return (
    <defs>
      {connectors.map((connector, index) =>
        connector.clip ? (
          <clipPath key={connector.id} id={`${clipId}-${String(index)}`}>
            <rect
              x={-1e5}
              y={connector.clip.top}
              width={2e5}
              height={Math.max(0, connector.clip.bottom - connector.clip.top)}
            />
          </clipPath>
        ) : null,
      )}
      {connectors.map((connector, index) =>
        connector.under ? (
          <clipPath key={connector.id} id={`${clipId}-under-${String(index)}`}>
            <path clipRule="evenodd" d={outsideOf(connector.under)} />
          </clipPath>
        ) : null,
      )}
      {arrowTypes.map((type) => (
        <marker
          key={type}
          id={markerId(type)}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={strokeOf(type)} />
        </marker>
      ))}
    </defs>
  );
}
