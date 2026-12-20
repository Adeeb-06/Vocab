export async function readApiResponse<T>(response: Response, operation: string): Promise<T> {
  const body = await response.text();
  let result: unknown;

  try {
    result = body ? JSON.parse(body) : null;
  } catch {
    result = null;
  }

  if (!response.ok) {
    const message =
      typeof result === "object" && result !== null && "error" in result &&
      typeof result.error === "string"
        ? result.error
        : `${operation} failed with HTTP ${response.status}. Check the deployment function logs.`;
    throw new Error(message);
  }

  if (result === null) {
    throw new Error(`${operation} returned an empty or invalid response. Check the deployment function logs.`);
  }

  return result as T;
}
