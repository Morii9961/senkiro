/**
 * Slot override for the V3 world. Only this small wrapper is in the entry chunk; the cockpit,
 * three.js and the runtime load when a corridor is opened.
 */
import { lazy, type ReactNode, useMemo } from 'react';
import { DEFAULT_SHELL_SLOTS } from '../../slots/registry.ts';
import { ShellSlotsProvider, useShellSlots } from '../../slots/slots.tsx';

const WorldCockpit = lazy(() =>
  import('./WorldCockpit.tsx').then((m) => ({ default: m.WorldCockpit })),
);
const StationExplorerBridgeSlot = lazy(() =>
  import('./StationExplorerBridgeSlot.tsx').then((m) => ({ default: m.StationExplorerBridgeSlot })),
);

/** Replaces the default 3D and station-explorer slots. Slots injected by a test or preview are left alone. */
export function World3dSlotProvider({ children }: { children: ReactNode }) {
  const slots = useShellSlots();
  const next = useMemo(() => {
    const overrideRail3d = slots.rail3d === DEFAULT_SHELL_SLOTS.rail3d;
    const overrideStation = slots.stationExplorer === DEFAULT_SHELL_SLOTS.stationExplorer;
    if (!overrideRail3d && !overrideStation) {
      return slots;
    }
    return {
      ...slots,
      ...(overrideRail3d ? { rail3d: WorldCockpit } : {}),
      ...(overrideStation ? { stationExplorer: StationExplorerBridgeSlot } : {}),
    };
  }, [slots]);
  return <ShellSlotsProvider slots={next}>{children}</ShellSlotsProvider>;
}
