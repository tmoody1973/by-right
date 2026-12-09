// Runs once when the server starts: open the store and read every lot's position in the background,
// so the first visitor does not wait for it. Not awaited, because the server must not start late.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ store, oncePerStore }, { lotPoints }] = await Promise.all([import("@/lib/db"), import("@/lib/queries")]);
  try {
    const handle = store();
    oncePerStore(handle, "points:current", () => lotPoints(handle.run, "current")).catch((e) => console.error("warm-up read failed", e));
  } catch (e) {
    console.error("store could not be opened at start-up", e);
  }
}
