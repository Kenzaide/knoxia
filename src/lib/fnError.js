/**
 * Turns a supabase.functions.invoke() error into a message a person can act on.
 * - FunctionsHttpError: the function answered with an error; show its { error } text.
 * - FunctionsFetchError: the browser never got an answer (function not deployed, offline, or blocked by CORS
 *   because this site's address is not in the ALLOWED_ORIGINS secret on Supabase).
 */
export async function fnErrorMessage(error) {
  try {
    if (error?.context?.json) {
      const body = await error.context.json();
      if (body?.error) return body.error;
    }
  } catch { /* no JSON body */ }
  if (error?.name === 'FunctionsFetchError') {
    return 'Could not reach the AI service. If you are on the deployed site, make sure the Supabase Edge Function is deployed and this site\u2019s address is listed in the ALLOWED_ORIGINS secret.';
  }
  return error?.message || 'The AI request failed. Please try again.';
}
