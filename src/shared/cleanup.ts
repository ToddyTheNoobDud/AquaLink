export function throwCleanupErrors(
  results: PromiseSettledResult<unknown>[],
  message: string
) {
  const errors = results
    .filter((result) => result.status === 'rejected')
    .map((result) => result.reason)
  if (errors.length) {
    throw new AggregateError(errors, message)
  }
}
