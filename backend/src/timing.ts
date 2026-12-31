/** Logs how long a step took, also when it fails. Labels only: never what was said. */
export async function timed<T>(label: string, step: () => PromiseLike<T>): Promise<T> {
  const started = performance.now();
  let outcome = 'failed';
  try {
    const result = await step();
    outcome = 'ok';
    return result;
  } finally {
    console.log(`timing ${label} ${Math.round(performance.now() - started)}ms ${outcome}`);
  }
}
