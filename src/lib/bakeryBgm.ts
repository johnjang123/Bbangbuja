// HTML5 Audio Engine for streaming user's uploaded Level_Up MP3 audio asset
class BakeryBgmEngine {
  private audio: HTMLAudioElement | null = null;
  private isPlaying: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.audio = new Audio('/assets/aistudio/Level_Up__6d512d98.mp3');
        this.audio.loop = true;
        this.audio.volume = 0.5;
        this.audio.preload = 'auto';
      } catch (e) {
        console.error('Failed to create Audio element:', e);
      }
    }
  }

  public async start() {
    if (this.isPlaying || !this.audio) return;
    try {
      this.audio.currentTime = 0;
      await this.audio.play();
      this.isPlaying = true;
    } catch (e) {
      console.warn('Audio play blocked or failed:', e);
    }
  }

  public stop() {
    if (!this.audio) return;
    try {
      this.audio.pause();
      this.audio.currentTime = 0;
    } catch (e) {}
    this.isPlaying = false;
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      void this.start();
      return true;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

export const bakeryBgm = new BakeryBgmEngine();
