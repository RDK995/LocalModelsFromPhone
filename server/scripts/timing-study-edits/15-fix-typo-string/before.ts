export function check(status: number): void {
  if (status >= 500) {
    throw new Error("server error: bad response recieved");
  }
  if (status === 404) {
    throw new Error("not found");
  }
}
