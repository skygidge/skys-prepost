const code = 'OUT_OF_CREDITS'
// Call only at the provider boundary: uploaded text and other pipeline errors
// must not be able to trigger a billing screen.
export function providerError(err) {
  const body = err?.error?.error ?? err?.error
  const type = body?.type ?? err?.type
  if ((err?.status == null || err.status === 400) && (!type || type === 'invalid_request_error') &&
      [body?.message, err?.message].some(m => typeof m === 'string' && /credit balance is too low/i.test(m))) {
    return Object.assign(new Error('PrePost is out of analysis credits.'), {code})
  }
  return err
}

export function creditPayload(err) {
  return err?.code === code ? {code, error:'PrePost is out of analysis credits.'} : null
}
