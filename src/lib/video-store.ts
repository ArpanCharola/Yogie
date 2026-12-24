/** Only one video plays at a time; this holds its id. */
class VideoStore {
  private id: string | null = null;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = () => this.id;
  getServer = () => null;
  play(id: string) {
    this.set(id);
  }
  stop() {
    if (this.id) this.set(null);
  }
  private set(id: string | null) {
    this.id = id;
    this.listeners.forEach((fn) => fn());
  }
}

export const videoStore = new VideoStore();
