const VIDEO_EXTENSION = /\.(mp4|webm|mov|mkv|m4v)$/iu;

export function isVideoFile(filename: string): boolean {
  return VIDEO_EXTENSION.test(filename);
}
