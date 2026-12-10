const code = 'OUT_OF_CREDITS'
// Call only at the provider boundary: uploaded text and other pipeline errors
// must not be able to trigger a billing screen.
export function providerError(err) {
  const body = err?.error?.error ?? err?.error
  const type = body?.type ?? err?.type
  const status = err?.status
  if (status === 429 || status === 529) return err
  const messages = [body?.message, err?.message].filter(m => typeof m === 'string')
  const lowBalance = (status == null || status === 400) && (!type || type === 'invalid_request_error') &&
    messages.some(m => /credit balance is too low/i.test(m))
  const spendLimit = status === 400 && type === 'invalid_request_error' &&
    messages.some(m => /reached your specified API usage limits/i.test(m))
  if (status === 402 || type === 'billing_error' || lowBalance || spendLimit) {
    return Object.assign(new Error('PrePost is out of analysis credits.'), {code})
  }
  return err
}

export function creditPayload(err) {
  return err?.code === code ? {code, error:'PrePost is out of analysis credits.'} : null
}
