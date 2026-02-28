export interface TikTokUrlParts {
  username: string;
  videoId: string;
}

export interface VideoResponse {
  streamUrl: string;
}

export interface ErrorResponse {
  error: string;
  statusCode?: number;
}

export type ApiResult = VideoResponse | ErrorResponse;
