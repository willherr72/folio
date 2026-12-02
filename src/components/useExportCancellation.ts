import {useRef, useState, type RefObject} from 'react';

type Task = {cancel(): Promise<boolean>};

export function useExportCancellation(task: RefObject<Task>, alive: RefObject<boolean>, showError: (message: string | null) => void) {
 const [phase, setPhase] = useState<'cancelling' | 'finishing' | null>(null);
 const requested = useRef<Task>();
 const reset = () => {
  requested.current = undefined;
  setPhase(null);
 };
 const request = async () => {
  const work = task.current;
  if (!work || requested.current === work) return;
  requested.current = work;
  showError(null);
  setPhase('cancelling');
  try {
   const accepted = await work.cancel();
   if (alive.current && task.current === work && !accepted) setPhase('finishing');
  } catch (error) {
   if (alive.current && task.current === work) {
    reset();
    showError(`Couldn’t request cancellation: ${error instanceof Error ? error.message : String(error)}`);
   }
  }
 };
 return {phase, request, reset};
}
