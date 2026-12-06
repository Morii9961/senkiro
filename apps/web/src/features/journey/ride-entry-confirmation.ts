import type { ConfirmJourneyRidesInput, JourneyRideInput } from '@senkiro/contracts';
import { useRef } from 'react';
import {
  allocateConfirmationSession,
  computeConfirmationContentFingerprint,
  stampConfirmationInput,
} from './manual-segment-builder.ts';

export function useRideEntryConfirmation(
  onConfirm: (input: ConfirmJourneyRidesInput) => Promise<boolean>,
) {
  const pending = useRef<{ fingerprint: string; input: ConfirmJourneyRidesInput } | null>(null);
  const submitting = useRef(false);

  return async (travelDate: string, legs: readonly JourneyRideInput[]) => {
    if (submitting.current || legs.length === 0) {
      return;
    }
    const fingerprint = computeConfirmationContentFingerprint(travelDate, legs);
    if (pending.current?.fingerprint !== fingerprint) {
      pending.current = {
        fingerprint,
        input: stampConfirmationInput(
          allocateConfirmationSession(legs.length),
          travelDate,
          legs,
          new Date().toISOString(),
        ),
      };
    }
    submitting.current = true;
    try {
      if (await onConfirm(pending.current.input)) {
        pending.current = null;
      }
    } finally {
      submitting.current = false;
    }
  };
}
