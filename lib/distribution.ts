export interface DistributionAdapter {
  createArtist(input: unknown): Promise<{ id: string }>;
  createRelease(input: unknown): Promise<{ id: string }>;
  uploadAudio(releaseId: string, path: string): Promise<void>;
  uploadArtwork(releaseId: string, path: string): Promise<void>;
  validateRelease(releaseId: string): Promise<string[]>;
  submitRelease(releaseId: string, idempotencyKey: string): Promise<void>;
  getReleaseStatus(releaseId: string): Promise<string>;
  getRoyaltyStatements(since: Date): Promise<unknown[]>;
}
/** Return the real adapter here once a partner supplies documentation and credentials. */
export const partner = (): DistributionAdapter | null => null;
