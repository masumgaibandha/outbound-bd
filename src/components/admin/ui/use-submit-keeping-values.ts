import { useTransition, type FormEvent } from "react";

/**
 * Submits a form through a `useActionState` dispatch without React's
 * automatic form reset, so a save the server refuses keeps everything that
 * was typed (an uncontrolled form passed to `action={...}` is cleared after
 * every submit, success or not). The browser's own checks (required, min,
 * type) still run first: the submit event only fires for a valid form.
 * Returns the `onSubmit` handler and whether the action is running.
 */
export function useSubmitKeepingValues(dispatch: (formData: FormData) => void) {
  const [isPending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }
  return { onSubmit, isPending };
}
